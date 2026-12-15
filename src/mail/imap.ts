import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

export interface ReceivedMail {
  subject: string;
  from: string;
  to: string;
  text: string;
  html: string;
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not set. Add MAIL_IMAP_HOST, MAIL_IMAP_USER and MAIL_IMAP_PASSWORD to the product's .env file.`);
  }
  return value;
}

/**
 * Reads the test mailbox over IMAP (Dovecot, port 143, plain login — an internal test server).
 * Read-only by design: it never flags, moves or deletes a message, because the mailbox is shared
 * with a person's mail client. Messages are matched by a unique subject, never by "latest".
 */
export async function waitForMail(subjectContains: string, timeoutMs = 90_000): Promise<ReceivedMail> {
  const client = new ImapFlow({
    host: required('MAIL_IMAP_HOST'),
    port: Number(process.env.MAIL_IMAP_PORT ?? 143),
    secure: false,
    doSTARTTLS: false,
    auth: { user: required('MAIL_IMAP_USER'), pass: required('MAIL_IMAP_PASSWORD') },
    logger: false,
  });
  await client.connect();
  try {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const lock = await client.getMailboxLock('INBOX', { readOnly: true });
      try {
        const uids = await client.search({ subject: subjectContains }, { uid: true });
        if (uids && uids.length > 0) {
          const message = await client.fetchOne(String(uids[uids.length - 1]), { source: true }, { uid: true });
          if (message && message.source) {
            const parsed = await simpleParser(message.source);
            return {
              subject: parsed.subject ?? '',
              from: parsed.from?.text ?? '',
              to: parsed.to && !Array.isArray(parsed.to) ? parsed.to.text : '',
              text: parsed.text ?? '',
              html: typeof parsed.html === 'string' ? parsed.html : '',
            };
          }
        }
      } finally {
        lock.release();
      }
      await new Promise((resolve) => setTimeout(resolve, 2_000));
    }
    throw new Error(`No mail with a subject containing "${subjectContains}" arrived within ${timeoutMs} ms.`);
  } finally {
    await client.logout();
  }
}

/** The address that delivers into the mailbox above: MAIL_TEST_ADDRESS, else `<user>@<host>`. */
export function testMailboxAddress(): string {
  const explicit = process.env.MAIL_TEST_ADDRESS?.trim();
  if (explicit) {
    return explicit;
  }
  const user = required('MAIL_IMAP_USER');
  return user.includes('@') ? user : `${user}@${required('MAIL_IMAP_HOST')}`;
}

/**
 * An address that IS a reader record of the test tenant (so 差し込みコード are replaced for it) and
 * that delivers into the same mailbox: MAIL_REGISTERED_ADDRESS, else reader01@user01.<host>.
 */
export function registeredReaderAddress(): string {
  const explicit = process.env.MAIL_REGISTERED_ADDRESS?.trim();
  return explicit || `reader01@user01.${required('MAIL_IMAP_HOST')}`;
}

export interface ReceivedMailSource extends ReceivedMail {
  /** The raw RFC 822 message, headers included — for what the parsed fields hide (charset, boundaries). */
  source: string;
}

/**
 * Waits until at least `count` messages whose subject contains `subjectContains` are in the mailbox and
 * returns all of them. Read-only like {@link waitForMail}. Use it for a send to many readers, where the
 * test must see every copy.
 */
export async function waitForMails(subjectContains: string, count: number, timeoutMs = 90_000): Promise<ReceivedMailSource[]> {
  const client = new ImapFlow({
    host: required('MAIL_IMAP_HOST'),
    port: Number(process.env.MAIL_IMAP_PORT ?? 143),
    secure: false,
    doSTARTTLS: false,
    auth: { user: required('MAIL_IMAP_USER'), pass: required('MAIL_IMAP_PASSWORD') },
    logger: false,
  });
  await client.connect();
  try {
    const deadline = Date.now() + timeoutMs;
    let seen = 0;
    while (Date.now() < deadline) {
      const lock = await client.getMailboxLock('INBOX', { readOnly: true });
      try {
        const uids = (await client.search({ subject: subjectContains }, { uid: true })) || [];
        seen = uids.length;
        if (seen >= count) {
          const out: ReceivedMailSource[] = [];
          for (const uid of uids) {
            const message = await client.fetchOne(String(uid), { source: true }, { uid: true });
            if (message && message.source) {
              const parsed = await simpleParser(message.source);
              out.push({
                subject: parsed.subject ?? '',
                from: parsed.from?.text ?? '',
                to: parsed.to && !Array.isArray(parsed.to) ? parsed.to.text : '',
                text: parsed.text ?? '',
                html: typeof parsed.html === 'string' ? parsed.html : '',
                source: message.source.toString('latin1'),
              });
            }
          }
          return out;
        }
      } finally {
        lock.release();
      }
      await new Promise((resolve) => setTimeout(resolve, 2_000));
    }
    throw new Error(`Only ${seen} of ${count} mails with a subject containing "${subjectContains}" arrived within ${timeoutMs} ms.`);
  } finally {
    await client.logout();
  }
}

/** Every `charset=` declared in a raw message's headers and part headers, lower-cased, in order. */
export function charsetsOf(source: string): string[] {
  return [...source.matchAll(/charset="?([A-Za-z0-9_-]+)"?/gi)].map((match) => (match[1] ?? '').toLowerCase());
}
