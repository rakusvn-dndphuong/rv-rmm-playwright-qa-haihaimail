import { createConnection, type Socket } from 'node:net';

import { env } from '@config/env';

export type SmtpMessage = {
  from: string;
  to: string;
  subject?: string;
  text?: string;
};

const CRLF = '\r\n';
const TIMEOUT_MS = 15_000;

class SmtpSession {
  private buffer = '';
  private pending?: { resolve: (reply: string) => void; reject: (error: Error) => void };

  constructor(private readonly socket: Socket) {
    socket.setEncoding('utf8');
    socket.setTimeout(TIMEOUT_MS);
    socket.on('data', (chunk: string) => this.onData(chunk));
    socket.on('timeout', () => this.fail(new Error(`SMTP timed out after ${TIMEOUT_MS}ms`)));
    socket.on('error', (error: Error) => this.fail(error));
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r?\n/);
    if (lines.pop() !== '') {
      return;
    }
    // A multiline reply keeps a hyphen after the code until its final line.
    if (!/^\d{3} /.test(lines.at(-1) ?? '')) {
      return;
    }
    const reply = lines.join('\n');
    this.buffer = '';
    this.pending?.resolve(reply);
    this.pending = undefined;
  }

  private fail(error: Error): void {
    this.pending?.reject(error);
    this.pending = undefined;
    this.socket.destroy();
  }

  private reply(): Promise<string> {
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
    });
  }

  async expect(code: number, step: string): Promise<string> {
    const reply = await this.reply();
    if (!reply.startsWith(String(code))) {
      throw new Error(`SMTP ${step} expected ${code}, got: ${reply}`);
    }
    return reply;
  }

  async command(line: string, code: number): Promise<string> {
    this.socket.write(line + CRLF);
    return this.expect(code, line.split(':')[0] ?? line);
  }

  write(raw: string): void {
    this.socket.write(raw);
  }

  end(): void {
    this.socket.end();
  }
}

function encodeHeader(value: string): string {
  // eslint-disable-next-line no-control-regex
  return /^[\x00-\x7F]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

function buildMessage(message: SmtpMessage): string {
  const body = (message.text ?? '')
    .split(/\r?\n/)
    .map((line) => (line.startsWith('.') ? `.${line}` : line))
    .join(CRLF);

  return [
    `From: ${message.from}`,
    `To: ${message.to}`,
    `Subject: ${encodeHeader(message.subject ?? '')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    body,
  ].join(CRLF);
}

/**
 * Delivers straight to the tenant host's Postfix on port 25, which accepts any sender and needs no
 * credentials. Only addresses inside the host's own domains are reachable this way.
 */
export async function sendMail(message: SmtpMessage, host = env.hostname, port = 25): Promise<void> {
  const socket = createConnection({ host, port });
  const session = new SmtpSession(socket);

  try {
    await session.expect(220, 'banner');
    await session.command('EHLO rv-rmm-playwright-qa', 250);
    await session.command(`MAIL FROM:<${message.from}>`, 250);
    await session.command(`RCPT TO:<${message.to}>`, 250);
    await session.command('DATA', 354);

    session.write(buildMessage(message) + CRLF + '.' + CRLF);
    await session.expect(250, 'DATA body');

    await session.command('QUIT', 221);
  } finally {
    session.end();
  }
}
