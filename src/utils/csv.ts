import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Writes a CSV the customer import screen accepts.
 *
 * The importer sniffs the encoding — it tries SJIS-win, EUC-JP, then UTF-8 — so several
 * encodings work. We always write UTF-8 because that path skips the guessing entirely, and a
 * wrong guess on ASCII-only data is a class of failure nobody wants to debug from a test.
 */
export function writeCsvFile(filePath: string, header: string[], rows: string[][]): string {
  const lines = [header, ...rows].map((row) => row.map(escapeCell).join(','));
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${lines.join('\r\n')}\r\n`, 'utf8');
  return filePath;
}
