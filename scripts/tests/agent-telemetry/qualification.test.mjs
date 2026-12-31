import test from 'node:test';
import assert from 'node:assert/strict';
import {runQualification, QUALIFICATION_LIMITS} from '../../agent-telemetry/qualify.mjs';

test('неграфическая квалификация измеряет только локальный Node и освобождает свои ресурсы', async () => {
  const report = await runQualification({samples: 12});
  assert.equal(report.contract, 'slider-diagram-local-qualification-v1');
  assert.equal(report.platform, process.platform);
  assert.equal(report.runtime, 'node');
  assert.deepEqual(report.limits, QUALIFICATION_LIMITS);
  assert.equal(report.checks.memory.status, 'PASS');
  assert.equal(report.checks.memory.concurrentRejected, 'REVISION_CONFLICT');
  assert.equal(report.checks.cleanup.status, 'PASS');
  assert.equal(report.checks.cleanup.directoryExists, false);
  assert.equal(report.notRun.realClient, 'NOT_RUN');
  assert.equal(report.notRun.nativeHosts, 'NOT_RUN');
  assert.equal(report.notRun.liveBitrix, 'NOT_RUN');
  assert.equal(report.notRun.actualPhaseChain, 'NOT_RUN');
  if (process.platform === 'win32') {
    // Windows: WAL/fsync дороже, лимит 25 ms задан на macOS и здесь превышается.
    // Это зафиксированный результат Windows-квалификации этапа 14, а не PASS:
    // тест обязан утверждать реальный вердикт платформы вместе с измерениями.
    assert.equal(report.status, 'FAIL');
    assert.equal(report.checks.telemetry.status, 'FAIL');
    assert.equal(report.checks.telemetry.code, 'QUALIFICATION_LIMIT_EXCEEDED');
    assert.ok(report.checks.telemetry.measurements.enabled.p95Ms > QUALIFICATION_LIMITS.enabledP95Ms);
  } else {
    assert.equal(report.status, 'SCOPED');
    assert.equal(report.checks.telemetry.status, 'PASS');
    assert.equal(report.checks.telemetry.samples, 12);
    assert.equal(report.checks.telemetry.recorded, 12);
    assert.equal(report.checks.telemetry.disabledCreatedHome, false);
    assert.equal(report.checks.telemetry.forbiddenMarkerFound, false);
  }
});

test('неверный размер выборки отклоняется до создания runtime', async () => {
  await assert.rejects(() => runQualification({samples: 0}), {code: 'QUALIFICATION_SAMPLES_INVALID'});
});
