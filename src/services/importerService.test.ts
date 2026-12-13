import test from 'node:test';
import assert from 'node:assert/strict';
import writeXlsxFile from 'write-excel-file/node';
import {readSheet} from 'read-excel-file/node';
import type {Transaction} from '../types/finance';
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
  type SpreadsheetRawCell,
  buildTransactionsXlsxRows,
  exportTransactionsToCsv,
  getSampleCsvForRegion,
  parseEphemeralCsv,
  parseNumericAmount,
  parseTabularRows,
  partitionImportDuplicates,
  sanitizeSpreadsheetText,
  validateSpreadsheetFile,
} from './importerService';

test('parseEphemeralCsv strips account numbers, parses semicolon CSV, and separates housing & commute', () => {
  const sample = getSampleCsvForRegion('es-PA');
  const result = parseEphemeralCsv(sample, 'USD');

  assert.equal(result.rawDiscarded, true);
  assert.ok(result.piiRedactedCount >= 2);
  assert.ok(result.transactions.length >= 10);

  const housing = result.transactions.filter((t) => t.category === 'housing_utilities');
  assert.equal(housing.length, 2);

  const essentialCommute = result.transactions.filter((t) => t.category === 'commute_essential');
  assert.equal(essentialCommute.length, 2);

  const onDemand = result.transactions.filter((t) => t.category === 'commute_ondemand');
  assert.equal(onDemand.length, 1);

  assert.ok(result.detectedSubscriptions.length >= 4);
  assert.ok(result.microLeakCount >= 1);
  assert.ok(result.microLeakTotal > 0);
});

test('parseEphemeralCsv parses comma US CSV with European/US numbers', () => {
  const sample = getSampleCsvForRegion('en-US');
  const result = parseEphemeralCsv(sample, 'USD');

  assert.ok(result.transactions.some((t) => t.type === 'income' && t.amount === 1650));
  assert.ok(result.transactions.some((t) => t.category === 'housing_utilities' && t.amount === 980));
  assert.ok(result.transactions.some((t) => t.category === 'essentials_grocery'));
  assert.ok(result.transactions.some((t) => t.category === 'commute_essential'));
  assert.ok(result.transactions.some((t) => t.category === 'commute_ondemand'));
});

test('parseEphemeralCsv applies selected regional amount and date formats before saving rows', () => {
  const result = parseEphemeralCsv(
    'Date;Description;Amount\n13/12/2026;Riba Smith;-1.234,56',
    'USD',
    {amountFormat: 'comma_decimal', dateOrder: 'dmy'},
  );
  assert.equal(result.transactions.length, 1);
  assert.equal(result.transactions[0].date, '2026-12-13');
  assert.equal(result.transactions[0].amount, 1234.56);
});

test('parseNumericAmount rejects malformed or conflicting signs', () => {
  assert.ok(Number.isNaN(parseNumericAmount('')));
  assert.ok(Number.isNaN(parseNumericAmount('--45.50')));
  assert.ok(Number.isNaN(parseNumericAmount('(-45.50)')));
  assert.ok(Number.isNaN(parseNumericAmount('1.234,56', 'dot_decimal')));
});

test('validateSpreadsheetFile accepts .xlsx/.csv and rejects .xls, unknown extensions, empty, and oversized files', () => {
  assert.deepEqual(validateSpreadsheetFile('extracto.xlsx', 2048), {ok: true, format: 'xlsx'});
  assert.deepEqual(validateSpreadsheetFile('EXTRACT.CSV', 1024), {ok: true, format: 'csv'});
  assert.deepEqual(validateSpreadsheetFile('viejo.xls', 2048), {
    ok: false,
    errorCode: 'LEGACY_XLS_UNSUPPORTED',
  });
  assert.deepEqual(validateSpreadsheetFile('documento.pdf', 2048), {
    ok: false,
    errorCode: 'UNSUPPORTED_FORMAT',
  });
  assert.deepEqual(validateSpreadsheetFile('vacio.csv', 0), {
    ok: false,
    errorCode: 'EMPTY_FILE',
  });
  assert.deepEqual(validateSpreadsheetFile('grande.xlsx', MAX_IMPORT_FILE_BYTES + 1), {
    ok: false,
    errorCode: 'FILE_TOO_LARGE',
  });
});

test('parseEphemeralCsv and parseTabularRows enforce MAX_IMPORT_ROWS cap', () => {
  const rows: SpreadsheetRawCell[][] = [['Fecha', 'Concepto', 'Monto']];
  for (let i = 0; i < MAX_IMPORT_ROWS + 1; i += 1) {
    rows.push(['2026-11-01', `Cafe ${i}`, -3.5]);
  }
  const tabularRes = parseTabularRows(rows, 'USD', 'xlsx');
  assert.equal(tabularRes.errorCode, 'TOO_MANY_ROWS');
  assert.equal(tabularRes.transactions.length, 0);

  const csvLines = ['Fecha,Concepto,Monto'];
  for (let i = 0; i < MAX_IMPORT_ROWS + 1; i += 1) {
    csvLines.push(`2026-11-01,Cafe ${i},-3.50`);
  }
  const csvRes = parseEphemeralCsv(csvLines.join('\n'), 'USD');
  assert.equal(csvRes.errorCode, 'TOO_MANY_ROWS');
  assert.equal(csvRes.transactions.length, 0);
});

test('sanitizeSpreadsheetText escapes formula triggers (=, +, -, @, tab, CR) without altering regular text', () => {
  assert.equal(sanitizeSpreadsheetText('=SUM(A1:A10)'), "'=SUM(A1:A10)");
  assert.equal(sanitizeSpreadsheetText('+cmd|calc'), "'+cmd|calc");
  assert.equal(sanitizeSpreadsheetText('-2+3'), "'-2+3");
  assert.equal(sanitizeSpreadsheetText('@SUM(1,2)'), "'@SUM(1,2)");
  assert.equal(sanitizeSpreadsheetText('\t=1+1'), "'\t=1+1");
  assert.equal(sanitizeSpreadsheetText('\r=1+1'), "'\r=1+1");
  assert.equal(sanitizeSpreadsheetText('Supermercado Riba Smith'), 'Supermercado Riba Smith');
  assert.equal(sanitizeSpreadsheetText(''), '');
});

test('exportTransactionsToCsv neutralizes formula text while keeping negative numeric amounts unescaped', () => {
  const sampleTxs: Transaction[] = [
    {
      id: 't1',
      date: '2026-11-18',
      description: '=HYPERLINK("http://evil.example","Click")',
      amount: 42.5,
      type: 'expense',
      category: 'fun_fund',
      wallet: 'personal',
    },
    {
      id: 't2',
      date: '2026-11-15',
      description: 'Planilla quincenal',
      amount: 750,
      type: 'income',
      category: 'savings',
      wallet: 'personal',
    },
  ];
  const csv = exportTransactionsToCsv(sampleTxs, 'es');
  assert.ok(csv.startsWith('\uFEFFFecha,Concepto,Categoría,Tipo,Billetera,Monto'));
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /,-42\.50(?:\r\n|$)/);
  assert.doesNotMatch(csv, /,'-42\.50/);
  assert.match(csv, /,750\.00(?:\r\n|$)/);
});

test('write-excel-file + read-excel-file round-trip escapes formula text, keeps negative numbers numeric, and redacts PII', async () => {
  const sampleTxs: Transaction[] = [
    {
      id: 'x1',
      date: '2026-11-18',
      description: '=CMD("calc")',
      amount: 19.75,
      type: 'expense',
      category: 'fun_fund',
      wallet: 'personal',
    },
    {
      id: 'x2',
      date: '2026-11-19',
      description: 'Cargo tarjeta 4532110099887766',
      amount: 55.2,
      type: 'expense',
      category: 'essentials_grocery',
      wallet: 'personal',
    },
  ];

  const xlsxRows = buildTransactionsXlsxRows(sampleTxs, 'es');
  const buffer = await writeXlsxFile(xlsxRows, {sheet: 'Movimientos'}).toBuffer();
  const parsedSheet = await readSheet(buffer);

  // Header + 2 body rows
  assert.equal(parsedSheet.length, 3);
  assert.equal(parsedSheet[1][1], '\'=CMD("calc")');
  assert.equal(typeof parsedSheet[1][5], 'number');
  assert.equal(parsedSheet[1][5], -19.75);

  // Re-import through shared parser confirms card number redaction and signed amounts
  const imported = parseTabularRows(parsedSheet as SpreadsheetRawCell[][], 'USD', 'xlsx');
  assert.equal(imported.transactions.length, 2);
  assert.ok(imported.piiRedactedCount >= 1);
  assert.doesNotMatch(imported.transactions[1].description, /4532110099887766/);
  assert.equal(imported.transactions[0].amount, 19.75);
  assert.equal(imported.transactions[0].type, 'expense');
});

test('partitionImportDuplicates uses occurrence counts against saved rows without false positives inside the same file', () => {
  const makeCoffee = (id: string): Transaction => ({
    id,
    date: '2026-11-20',
    description: 'Café Kotowa',
    amount: 3.5,
    type: 'expense',
    category: 'micro_leak',
    wallet: 'personal',
  });

  const twoIncoming = [makeCoffee('in_1'), makeCoffee('in_2')];

  // 0 saved -> both legitimate same-day coffees are imported
  const noneSaved = partitionImportDuplicates(twoIncoming, []);
  assert.equal(noneSaved.uniqueToImport.length, 2);
  assert.equal(noneSaved.duplicates.length, 0);

  // 1 saved -> 1 new coffee imported, 1 flagged as possible duplicate
  const oneSaved = partitionImportDuplicates(twoIncoming, [makeCoffee('saved_1')]);
  assert.equal(oneSaved.uniqueToImport.length, 1);
  assert.equal(oneSaved.duplicates.length, 1);

  // 2 saved -> 0 new, both flagged as possible duplicates
  const twoSaved = partitionImportDuplicates(twoIncoming, [
    makeCoffee('saved_1'),
    makeCoffee('saved_2'),
  ]);
  assert.equal(twoSaved.uniqueToImport.length, 0);
  assert.equal(twoSaved.duplicates.length, 2);
});
