import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

/**
 * Parses a CSV into rows of cells, handling quoted fields and embedded newlines.
 *
 * Small on purpose. Exports from this app are flat customer tables, so there is no reason to
 * take on a CSV library — but quoted commas do show up in address fields, and splitting on ','
 * would corrupt them silently.
 */
export function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i += 1) {
    const char = content[i];

    if (inQuotes) {
      if (char === '"') {
        if (content[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') {
      cell += char;
    }
  }

  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

export function readCsvFile(filePath: string): string[][] {
  // The app can emit Shift_JIS, but every export this suite triggers asks for UTF-8 explicitly.
  return parseCsv(readFileSync(filePath, 'utf8'));
}
