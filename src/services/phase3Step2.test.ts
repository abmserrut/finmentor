import test from 'node:test';
import assert from 'node:assert/strict';
import writeXlsxFile from 'write-excel-file/node';
import type {SubscriptionItem, Transaction} from '../types/finance';
import {
  computeEnvelopeAlerts,
  computeSavingsGoalProgress,
  detectRecurringCandidates,
} from './financeService';
import {
  inspectZipExpansionSafety,
  parseEphemeralCsv,
  parseTabularRows,
  previewCsvMapping,
  previewTabularMapping,
  type SpreadsheetRawCell,
} from './importerService';
import {previewUploadedSpreadsheetMapping} from './excelService';

function transaction(
  id: string,
  date: string,
  amount: number,
  category: Transaction['category'] = 'fun_fund',
  type: Transaction['type'] = 'expense',
  description = 'Recurring Store',
): Transaction {
  return {
    id,
    date,
    description,
    amount,
    type,
    category,
    wallet: 'personal',
  };
}

test('computeEnvelopeAlerts classifies category spend by calendar month', () => {
  const transactions = [
    transaction('a', '2026-03-02', 79.99),
    transaction('b', '2026-03-10T18:00:00Z', 0.01),
    transaction('c', '2026-03-12', 20, 'fun_fund', 'income'),
    transaction('d', '2026-02-28', 500),
  ];
  const alerts = computeEnvelopeAlerts(
    transactions,
    [{category: 'fun_fund', monthlyLimit: 100}],
    '2026-03',
  );
  assert.deepEqual(alerts[0], {
    category: 'fun_fund',
    monthlyLimit: 100,
    spent: 80,
    remaining: 20,
    pctUsed: 80,
    alertLevel: 'warning_80',
  });
  assert.equal(
    computeEnvelopeAlerts([transaction('under', '2026-03-02', 79.99)], [
      {category: 'fun_fund', monthlyLimit: 100},
    ], '2026-03')[0].alertLevel,
    'ok',
  );
  assert.equal(
    computeEnvelopeAlerts([transaction('over', '2026-03-02', 100)], [
      {category: 'fun_fund', monthlyLimit: 100},
    ], '2026-03')[0].alertLevel,
    'exceeded_100',
  );
});

test('computeSavingsGoalProgress caps completion and safely handles zero targets', () => {
  assert.deepEqual(
    computeSavingsGoalProgress({
      id: 'trip',
      title: 'Trip',
      targetAmount: 1000,
      currentAmount: 250,
    }),
    {pctComplete: 25, remaining: 750, completed: false},
  );
  assert.deepEqual(
    computeSavingsGoalProgress({
      id: 'trip',
      title: 'Trip',
      targetAmount: 100,
      currentAmount: 125,
    }),
    {pctComplete: 100, remaining: 0, completed: true},
  );
  assert.deepEqual(
    computeSavingsGoalProgress({
      id: 'empty',
      title: 'Empty target',
      targetAmount: 0,
      currentAmount: 0,
    }),
    {pctComplete: 0, remaining: 0, completed: true},
  );
});

test('detectRecurringCandidates requires distinct dates and consistent amounts and honors exclusions', () => {
  const transactions = [
    transaction('1', '2026-01-05', 20, 'subscriptions', 'expense', '  Cloud   Storage '),
    transaction('2', '2026-02-05', 22, 'subscriptions', 'expense', 'Cloud Storage'),
    transaction('3', '2026-02-05', 22, 'subscriptions', 'expense', 'Cloud Storage'),
    transaction('4', '2026-03-05', 21, 'subscriptions', 'expense', 'Cloud Storage'),
    transaction('5', '2026-01-01', 10, 'micro_leak', 'expense', 'One-time Coffee'),
    transaction('6', '2026-02-01', 30, 'micro_leak', 'expense', 'One-time Coffee'),
  ];
  const candidates = detectRecurringCandidates(transactions, [], []);
  assert.deepEqual(candidates, [
    {
      key: 'cloud storage|subscriptions',
      description: 'Cloud Storage',
      category: 'subscriptions',
      estimatedMonthlyAmount: 21,
      occurrences: 3,
      lastDate: '2026-03-05',
    },
  ]);
  assert.deepEqual(
    detectRecurringCandidates(transactions, [], ['CLOUD STORAGE|SUBSCRIPTIONS']),
    [],
  );
  const tracked: SubscriptionItem = {
    id: 'sub-1',
    name: 'Cloud Storage',
    monthlyCost: 21,
    category: 'ai_app',
    activeInRotation: true,
  };
  assert.deepEqual(detectRecurringCandidates(transactions, [tracked], []), []);
});

test('mapping previews redact PII and explicit mappings control CSV and tabular parsing', () => {
  const csv = [
    'Date,Description,Amount,Account',
    '2026-04-01,Market,14.25,4532110099887766',
  ].join('\n');
  const preview = previewCsvMapping(csv);
  assert.deepEqual(preview.headers, ['Date', 'Description', 'Amount', 'Account']);
  assert.deepEqual(preview.sampleRows, [
    ['2026-04-01', 'Market', '14.25', '[TARJETA]'],
  ]);
  assert.deepEqual(preview.detectedMapping, {
    dateCol: 0,
    descriptionCol: 1,
    amountCol: 2,
  });

  const csvOverride = parseEphemeralCsv(
    'Amount,Date,Merchant,Kind\n35.50,2026-04-02,Override Market,expense',
    'USD',
    {
      columnMapping: {
        dateCol: 1,
        descriptionCol: 2,
        amountCol: 0,
        typeCol: 3,
      },
    },
  );
  assert.equal(csvOverride.transactions.length, 1);
  assert.equal(csvOverride.transactions[0].date, '2026-04-02');
  assert.equal(csvOverride.transactions[0].description, 'Override Market');
  assert.equal(csvOverride.transactions[0].amount, 35.5);

  const rows: SpreadsheetRawCell[][] = [
    ['Amount', 'Date', 'Merchant', 'Kind'],
    [50, '2026-04-03', 'Mapped Payroll', 'income'],
  ];
  const tabularPreview = previewTabularMapping(rows);
  assert.deepEqual(tabularPreview.detectedMapping, {
    dateCol: 1,
    descriptionCol: 2,
    amountCol: 0,
    typeCol: 3,
  });
  const tabularOverride = parseTabularRows(rows, 'USD', 'xlsx', {
    columnMapping: {
      dateCol: 1,
      descriptionCol: 2,
      amountCol: 0,
      typeCol: 3,
    },
  });
  assert.equal(tabularOverride.transactions[0].type, 'income');
  assert.equal(tabularOverride.transactions[0].amount, 50);
});

test('uploaded CSV mapping preview returns redacted headers and sample rows', async () => {
  const file = new File(
    ['Date,Description,Amount,Account\n2026-04-01,Market,14.25,4532110099887766'],
    'statement.csv',
    {type: 'text/csv'},
  );
  const preview = await previewUploadedSpreadsheetMapping(file);
  assert.deepEqual(preview, {
    headers: ['Date', 'Description', 'Amount', 'Account'],
    sampleRows: [['2026-04-01', 'Market', '14.25', '[TARJETA]']],
    detectedMapping: {dateCol: 0, descriptionCol: 1, amountCol: 2},
  });
});

function syntheticZip(entries: Array<{name: string; compressed: number; uncompressed: number}>) {
  const encoder = new TextEncoder();
  const encoded = entries.map((entry) => ({...entry, nameBytes: encoder.encode(entry.name)}));
  const localSize = encoded.reduce(
    (sum, entry) => sum + 30 + entry.nameBytes.length + entry.compressed,
    0,
  );
  const centralSize = encoded.reduce((sum, entry) => sum + 46 + entry.nameBytes.length, 0);
  const buffer = new ArrayBuffer(localSize + centralSize + 22);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let localOffset = 0;
  let centralOffset = localSize;

  for (const entry of encoded) {
    const currentLocalOffset = localOffset;
    view.setUint32(localOffset, 0x04034b50, true);
    view.setUint16(localOffset + 4, 20, true);
    view.setUint32(localOffset + 18, entry.compressed, true);
    view.setUint32(localOffset + 22, entry.uncompressed, true);
    view.setUint16(localOffset + 26, entry.nameBytes.length, true);
    bytes.set(entry.nameBytes, localOffset + 30);
    localOffset += 30 + entry.nameBytes.length + entry.compressed;

    view.setUint32(centralOffset, 0x02014b50, true);
    view.setUint16(centralOffset + 4, 20, true);
    view.setUint16(centralOffset + 6, 20, true);
    view.setUint32(centralOffset + 20, entry.compressed, true);
    view.setUint32(centralOffset + 24, entry.uncompressed, true);
    view.setUint16(centralOffset + 28, entry.nameBytes.length, true);
    view.setUint32(centralOffset + 42, currentLocalOffset, true);
    bytes.set(entry.nameBytes, centralOffset + 46);
    centralOffset += 46 + entry.nameBytes.length;
  }

  const eocdOffset = localSize + centralSize;
  view.setUint32(eocdOffset, 0x06054b50, true);
  view.setUint16(eocdOffset + 8, entries.length, true);
  view.setUint16(eocdOffset + 10, entries.length, true);
  view.setUint32(eocdOffset + 12, centralSize, true);
  view.setUint32(eocdOffset + 16, localSize, true);
  return buffer;
}

test('inspectZipExpansionSafety accepts a valid workbook and blocks expansion bombs', async () => {
  const workbook = await writeXlsxFile(
    [[{value: 'Date', type: String}, {value: 'Amount', type: String}]],
    {sheet: 'Transactions'},
  ).toBuffer();
  const workbookBuffer = new ArrayBuffer(workbook.byteLength);
  new Uint8Array(workbookBuffer).set(workbook);
  assert.deepEqual(inspectZipExpansionSafety(workbookBuffer), {ok: true});
  assert.deepEqual(
    inspectZipExpansionSafety(syntheticZip([{name: 'xl/workbook.xml', compressed: 1000, uncompressed: 1000}])),
    {ok: true},
  );
  assert.deepEqual(
    inspectZipExpansionSafety(syntheticZip([{name: 'xl/large.xml', compressed: 1, uncompressed: 26 * 1024 * 1024}])),
    {ok: false, errorCode: 'ARCHIVE_EXPANSION_LIMIT'},
  );
  assert.deepEqual(
    inspectZipExpansionSafety(syntheticZip([{name: 'xl/bomb.xml', compressed: 50_000, uncompressed: 6 * 1024 * 1024}])),
    {ok: false, errorCode: 'ARCHIVE_EXPANSION_LIMIT'},
  );
  assert.deepEqual(inspectZipExpansionSafety(new ArrayBuffer(32)), {
    ok: false,
    errorCode: 'ARCHIVE_EXPANSION_LIMIT',
  });
});

test('detectRecurringCandidates ignores non-subscription expense categories', () => {
  const nonSubExpenses = [
    {id: 'r1', date: '2026-01-05', description: 'Monthly Rent', amount: 900, type: 'expense' as const, category: 'housing_utilities' as const, wallet: 'personal' as const},
    {id: 'r2', date: '2026-02-05', description: 'Monthly Rent', amount: 900, type: 'expense' as const, category: 'housing_utilities' as const, wallet: 'personal' as const},
    {id: 'g1', date: '2026-01-10', description: 'Supermarket', amount: 120, type: 'expense' as const, category: 'essentials_grocery' as const, wallet: 'personal' as const},
    {id: 'g2', date: '2026-02-10', description: 'Supermarket', amount: 120, type: 'expense' as const, category: 'essentials_grocery' as const, wallet: 'personal' as const},
  ];
  assert.deepEqual(detectRecurringCandidates(nonSubExpenses, [], []), []);
});
