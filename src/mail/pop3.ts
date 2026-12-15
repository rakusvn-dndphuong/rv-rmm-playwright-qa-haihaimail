import { createConnection, type Socket } from 'node:net';

import { env } from '@config/env';

export type MailMessage = {
  index: number;
  from: string;
  to: string;
  subject: string;
  body: string;
};

const CRLF = '\r\n';
const TIMEOUT_MS = 20_000;

class Pop3Session {
  private buffer = '';
  private pending?: { multiline: boolean; resolve: (reply: string) => void; reject: (error: Error) => void };

  constructor(private readonly socket: Socket) {
    socket.setEncoding('binary');
    socket.setTimeout(TIMEOUT_MS);
    socket.on('data', (chunk: string) => this.onData(chunk));
    socket.on('timeout', () => this.fail(new Error(`POP3 timed out after ${TIMEOUT_MS}ms`)));
    socket.on('error', (error: Error) => this.fail(error));
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    if (!this.pending) {
      return;
    }
    const done = this.pending.multiline
      ? this.buffer.startsWith('-ERR') || /\r\n\.\r\n$/.test(this.buffer)
      : this.buffer.includes(CRLF);
    if (!done) {
      return;
    }
    const reply = this.buffer;
    this.buffer = '';
    this.pending.resolve(reply);
    this.pending = undefined;
  }

  private fail(error: Error): void {
    this.pending?.reject(error);
    this.pending = undefined;
    this.socket.destroy();
  }

  async command(line: string, multiline = false): Promise<string> {
    const reply = await new Promise<string>((resolve, reject) => {
      this.pending = { multiline, resolve, reject };
      this.socket.write(line + CRLF);
    });
    if (reply.startsWith('-ERR')) {
      throw new Error(`POP3 ${line.split(' ')[0]} failed: ${reply.trim()}`);
    }
    return reply;
  }

  async greeting(): Promise<void> {
    const reply = await new Promise<string>((resolve, reject) => {
      this.pending = { multiline: false, resolve, reject };
    });
    if (!reply.startsWith('+OK')) {
      throw new Error(`POP3 refused the connection: ${reply.trim()}`);
    }
  }

  end(): void {
    this.socket.end();
  }
}

function decodeBytes(bytes: Buffer, charset: string): string {
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return bytes.toString('utf8');
  }
}

/** RFC 2047 encoded-words — every Japanese subject this app sends arrives as one. */
function decodeHeader(value: string): string {
  return value.replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_, charset: string, encoding: string, text: string) => {
    const bytes =
      encoding.toUpperCase() === 'B'
        ? Buffer.from(text, 'base64')
        : Buffer.from(text.replace(/_/g, ' ').replace(/=([0-9A-Fa-f]{2})/g, (__, hex: string) => String.fromCharCode(parseInt(hex, 16))), 'binary');
    return decodeBytes(bytes, charset);
  });
}

function decodeBody(raw: string, encoding: string, charset: string): string {
  if (encoding === 'base64') {
    return decodeBytes(Buffer.from(raw.replace(/\s+/g, ''), 'base64'), charset);
  }
  if (encoding === 'quoted-printable') {
    const unfolded = raw.replace(/=\r?\n/g, '');
    const bytes = Buffer.from(
      unfolded.replace(/=([0-9A-Fa-f]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))),
      'binary',
    );
    return decodeBytes(bytes, charset);
  }
  return decodeBytes(Buffer.from(raw, 'binary'), charset);
}

function parseMessage(index: number, raw: string): MailMessage {
  const withoutTerminator = raw.replace(/^\+OK[^\r\n]*\r\n/, '').replace(/\r\n\.\r\n$/, '');
  const split = withoutTerminator.indexOf('\r\n\r\n');
  const headerBlock = (split === -1 ? withoutTerminator : withoutTerminator.slice(0, split)).replace(/\r\n[ \t]+/g, ' ');
  const bodyBlock = split === -1 ? '' : withoutTerminator.slice(split + 4);

  const headers = new Map<string, string>();
  for (const line of headerBlock.split(CRLF)) {
    const at = line.indexOf(':');
    if (at > 0) {
      headers.set(line.slice(0, at).toLowerCase(), line.slice(at + 1).trim());
    }
  }

  const contentType = headers.get('content-type') ?? '';
  const charset = contentType.match(/charset="?([\w-]+)"?/i)?.[1] ?? 'utf-8';
  const encoding = (headers.get('content-transfer-encoding') ?? '').toLowerCase();

  return {
    index,
    from: decodeHeader(headers.get('from') ?? ''),
    to: decodeHeader(headers.get('to') ?? ''),
    subject: decodeHeader(headers.get('subject') ?? ''),
    body: decodeBody(bodyBlock, encoding, charset),
  };
}

/**
 * Read-only POP3 reader for the shared test mailboxes on `wbmail01.tk.domain`.
 *
 * It never sends DELE. Those boxes hold other people's evidence, and this suite's own mail is the
 * cheaper thing to leave behind.
 */
export class Mailbox {
  private async connect<T>(use: (session: Pop3Session) => Promise<T>): Promise<T> {
    const socket = createConnection({ host: env.pop3Host, port: 110 });
    const session = new Pop3Session(socket);
    try {
      await session.greeting();
      await session.command(`USER ${env.pop3User}`);
      await session.command(`PASS ${env.pop3Password}`);
      return await use(session);
    } finally {
      session.end();
    }
  }

  async count(): Promise<number> {
    return this.connect(async (session) => {
      const reply = await session.command('STAT');
      return Number(reply.trim().split(/\s+/)[1] ?? 0);
    });
  }

  async read(index: number): Promise<MailMessage> {
    return this.connect(async (session) => parseMessage(index, await session.command(`RETR ${index}`, true)));
  }

  /**
   * Waits for a message that arrived after `baseline` and satisfies `matches`.
   *
   * Anchored on the message count rather than on the Date header: the delivered mail's timestamp
   * runs hours off this machine's clock, so filtering by time would drop the very message it is
   * waiting for.
   */
  async waitForNew(
    baseline: number,
    matches: (message: MailMessage) => boolean,
    options: { timeout?: number; interval?: number } = {},
  ): Promise<MailMessage> {
    const timeout = options.timeout ?? 180_000;
    const interval = options.interval ?? 5_000;
    const deadline = Date.now() + timeout;

    while (Date.now() < deadline) {
      const total = await this.count();
      for (let index = total; index > baseline; index -= 1) {
        const message = await this.read(index);
        if (matches(message)) {
          return message;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, interval));
    }

    throw new Error(`No message matching the predicate arrived in ${env.pop3User} within ${timeout}ms`);
  }
}
