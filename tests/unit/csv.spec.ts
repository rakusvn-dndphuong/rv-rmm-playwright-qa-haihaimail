import { expect, test } from '@playwright/test';

import { parseCsv, writeCsvFile } from '@utils/csv';
import { readCsvFile } from '@utils/csv';

test.describe('parseCsv', () => {
  test('splits plain rows and cells', () => {
    expect(parseCsv('a,b\r\n1,2\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  test('keeps commas that live inside quotes', () => {
    // Address fields do this, and a naive split(',') corrupts them without any error.
    // Sample address copied from the manual suite's mail-address sheet [Sheet:1bQx7Cb_…, tab "Ý nghĩa của các mail address"].
    expect(parseCsv('email,address\r\nx@example.com,"大阪府大阪市北区鶴野町1-9, 1階"\r\n')).toEqual([
      ['email', 'address'],
      ['x@example.com', '大阪府大阪市北区鶴野町1-9, 1階'],
    ]);
  });

  test('unescapes doubled quotes', () => {
    expect(parseCsv('name\r\n"He said ""hi"""\r\n')).toEqual([['name'], ['He said "hi"']]);
  });

  test('keeps newlines inside a quoted cell', () => {
    expect(parseCsv('note\r\n"line one\nline two"\r\n')).toEqual([['note'], ['line one\nline two']]);
  });

  test('tolerates a missing trailing newline', () => {
    expect(parseCsv('a,b\r\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  test('preserves empty cells', () => {
    expect(parseCsv('a,b,c\r\n1,,3\r\n')).toEqual([
      ['a', 'b', 'c'],
      ['1', '', '3'],
    ]);
  });
});

test.describe('writeCsvFile', () => {
  test('round-trips values that need escaping', ({}, testInfo) => {
    // Header names are real database fields of this tenant, read from the import mapping
    // dropdown [LiveDOM:action=SelectImportCustCsvField, select[name="csvcol_0"] options].
    const path = writeCsvFile(
      testInfo.outputPath('round-trip.csv'),
      ['メールアドレス', '住所'],
      [['x@example.com', 'Osaka, "Umeda" 1-9']],
    );

    expect(readCsvFile(path)).toEqual([
      ['メールアドレス', '住所'],
      ['x@example.com', 'Osaka, "Umeda" 1-9'],
    ]);
  });
});
