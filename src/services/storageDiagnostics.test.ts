import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupFilename,
  formatSnapshotTimestamp,
  getBackupErrorMessage,
  getSnapshotTransactionCountLabel,
  getSnapshotReasonLabel,
  getStorageAlertCopy,
  hasExistingWorkspaceData,
  type StorageAlertKind,
} from './storageDiagnostics';
import {formatLocalizedDate, getDateLocale} from './dateService';
import {PERSONA_PRESETS, createBlankState} from './personasData';
import type {BackupErrorCode, SnapshotReason} from './storageService';

describe('storageDiagnostics: bilingual copy & overwrite guards', () => {
  it('detects existing workspace data accurately', () => {
    assert.equal(hasExistingWorkspaceData(null), false);

    const blankCustom = createBlankState('es-PA', 'es');
    assert.equal(hasExistingWorkspaceData(blankCustom), true);

    const emptyNonCustom = structuredClone(blankCustom);
    emptyNonCustom.activePersonaId = 'empty-template';
    emptyNonCustom.profile.incomePerCycle = 0;
    emptyNonCustom.profile.liquidSavings = 0;
    assert.equal(hasExistingWorkspaceData(emptyNonCustom), false);

    const withSavings = structuredClone(emptyNonCustom);
    withSavings.profile.liquidSavings = 100;
    assert.equal(hasExistingWorkspaceData(withSavings), true);

    assert.equal(hasExistingWorkspaceData(PERSONA_PRESETS[0].state), true);
  });

  it('provides non-empty ES and EN alert copy for every storage error kind', () => {
    const kinds: StorageAlertKind[] = [
      'corrupt_data',
      'storage_unavailable',
      'save_failed',
      'wipe_failed',
      'snapshot_failed',
    ];
    for (const kind of kinds) {
      const es = getStorageAlertCopy(kind, 'es');
      const en = getStorageAlertCopy(kind, 'en');
      assert.ok(es.title.length > 0);
      assert.ok(es.description.length > 0);
      assert.ok(en.title.length > 0);
      assert.ok(en.description.length > 0);
      assert.notEqual(es.title, en.title);
    }
  });

  it('maps every BackupErrorCode to distinct ES and EN messages', () => {
    const codes: BackupErrorCode[] = [
      'empty',
      'too_large',
      'invalid_json',
      'unsupported_schema',
      'invalid_state',
    ];
    const esSet = new Set<string>();
    const enSet = new Set<string>();
    for (const code of codes) {
      const es = getBackupErrorMessage(code, 'es');
      const en = getBackupErrorMessage(code, 'en');
      assert.ok(es.length > 10);
      assert.ok(en.length > 10);
      assert.notEqual(es, en);
      esSet.add(es);
      enSet.add(en);
    }
    assert.equal(esSet.size, codes.length);
    assert.equal(enSet.size, codes.length);
  });

  it('localizes all snapshot reason labels and safely formats timestamps & filenames', () => {
    const reasons: SnapshotReason[] = ['persona_switch', 'start_blank', 'before_restore', 'manual'];
    for (const reason of reasons) {
      assert.ok(getSnapshotReasonLabel(reason, 'es').length > 0);
      assert.ok(getSnapshotReasonLabel(reason, 'en').length > 0);
    }

    assert.equal(formatSnapshotTimestamp('not-a-date', 'es'), 'not-a-date');
    assert.ok(formatSnapshotTimestamp('2026-12-13T16:30:00.000Z', 'en').length > 0);
    assert.equal(getDateLocale('es-PA', 'es'), 'es-PA');
    assert.equal(getDateLocale('es-ES', 'es'), 'es-ES');
    assert.equal(getDateLocale('en-EU', 'en'), 'en-GB');
    assert.equal(getDateLocale('en-US', 'es'), 'es-US');
    assert.equal(
      formatSnapshotTimestamp('2026-12-13T16:30:00.000Z', 'en', 'en-EU'),
      new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeStyle: 'short'}).format(
        new Date('2026-12-13T16:30:00.000Z'),
      ),
    );
    assert.equal(
      formatLocalizedDate('2026-04-03', 'es-419', 'es'),
      new Intl.DateTimeFormat('es-419', {dateStyle: 'medium'}).format(new Date(2026, 3, 3)),
    );
    assert.equal(formatLocalizedDate('2026-13-40', 'es-PA', 'es'), '2026-13-40');
    assert.equal(getSnapshotTransactionCountLabel(0, 'es'), 'Sin movimientos guardados');
    assert.equal(getSnapshotTransactionCountLabel(0, 'en'), 'No saved entries');
    assert.equal(getSnapshotTransactionCountLabel(1, 'es'), '1 movimiento guardado');
    assert.equal(getSnapshotTransactionCountLabel(1, 'en'), '1 saved entry');
    assert.equal(getSnapshotTransactionCountLabel(2, 'es'), '2 movimientos guardados');

    const sampleDate = new Date(2026, 11, 13, 21, 5, 0);
    assert.equal(buildBackupFilename('es', sampleDate), 'finmentor-respaldo-2026-12-13.json');
    assert.equal(buildBackupFilename('en', sampleDate), 'finmentor-backup-2026-12-13.json');
  });
});
