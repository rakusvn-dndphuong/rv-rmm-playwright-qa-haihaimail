import { env } from '@config/env';

export type GmailMessage = {
  to: string;
  subject?: string;
  text?: string;
};

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

async function accessToken(): Promise<string> {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.gmailClientId,
      client_secret: env.gmailClientSecret,
      refresh_token: env.gmailRefreshToken,
      grant_type: 'refresh_token',
    }).toString(),
  });

  if (!response.ok) {
    throw new Error(`OAuth token refresh failed (${response.status}): ${await response.text()}`);
  }
  const { access_token: token } = (await response.json()) as { access_token: string };
  return token;
}

function encodeHeader(value: string): string {
  // eslint-disable-next-line no-control-regex
  return /^[\x00-\x7F]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

function buildMime(message: GmailMessage): string {
  const body = Buffer.from(message.text ?? '', 'utf8').toString('base64');
  return [
    `From: ${env.gmailUser}`,
    `To: ${message.to}`,
    `Subject: ${encodeHeader(message.subject ?? '')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    body,
  ].join('\r\n');
}

export async function sendMail(message: GmailMessage): Promise<string> {
  const token = await accessToken();

  const response = await fetch(SEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: Buffer.from(buildMime(message), 'utf8').toString('base64url') }),
  });

  if (!response.ok) {
    throw new Error(`Gmail API send failed (${response.status}): ${await response.text()}`);
  }
  const sent = (await response.json()) as { id: string };
  return sent.id;
}
