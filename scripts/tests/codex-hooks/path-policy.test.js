const test = require("node:test");
const assert = require("node:assert/strict");
const {
  classifyPathAccess,
  isForbiddenSecretPath
} = require("../../codex-hooks/lib/path-policy");

const config = {
  workspace: {
    controlPlane: {
      path: "C:\\work\\slider\\slider-charts-control-plane",
      access: "read-write"
    },
    chartsAutotests: {
      path: "C:\\work\\slider\\charts-autotests",
      access: "full"
    },
    sliderChartsCore: {
      path: "C:\\work\\slider\\slider-charts-core",
      access: "read-only-update-only"
    },
    sliderChartsMsOffice: {
      path: "C:\\work\\slider\\slider-charts-ms-office",
      access: "read-only-update-only"
    }
  }
};

test("isForbiddenSecretPath блокирует активные env, auth и secret paths", () => {
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\x\\.env", config), true);
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\x\\.env.local", config), true);
  assert.equal(isForbiddenSecretPath("C:\\Users\\qa\\.codex\\auth.json", config), true);
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\token-store.json", config), true);
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\private.pem", config), true);
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\deploy.key", config), true);
});

test("isForbiddenSecretPath разрешает example-файлы", () => {
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\x\\.env.local.example", config), false);
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\x\\secret.example", config), false);
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\x\\token.env.example", config), false);
});

test("публичный sync script разрешён только по точному пути control-plane", () => {
  const root = config.workspace.controlPlane.path;
  const script = `${root}\\scripts\\sync-secrets-to-env.js`;
  assert.equal(isForbiddenSecretPath(script, config), false);
  assert.equal(classifyPathAccess(script, "write", config).allowed, true);
  assert.equal(isForbiddenSecretPath(`${root}\\docs\\sync-secrets-to-env.js`, config), true);
  assert.equal(isForbiddenSecretPath(`${root}\\scripts\\sync-secrets-to-env.js.secret`, config), true);
  assert.equal(isForbiddenSecretPath("C:\\other\\scripts\\sync-secrets-to-env.js", config), true);
  assert.equal(isForbiddenSecretPath(script), true);
  assert.equal(isForbiddenSecretPath(`${root}\\scripts\\local-secrets.env`, config), true);
});

test("isForbiddenSecretPath не разрешает секреты только из-за .example каталога", () => {
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\slider-charts-control-plane\\.example\\auth.json", config), true);
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\slider-charts-control-plane\\.example\\prod.key", config), true);
});

test("classifyPathAccess разрешает запись только в writable zones", () => {
  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\slider-charts-control-plane\\docs\\x.md", "write", config),
    { allowed: true, zone: "controlPlane", access: "read-write", reason: "allowed" }
  );

  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\charts-autotests\\tests\\x.spec.ts", "write", config),
    { allowed: true, zone: "chartsAutotests", access: "full", reason: "allowed" }
  );

  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\slider-charts-core\\src\\x.ts", "write", config),
    {
      allowed: false,
      zone: "sliderChartsCore",
      access: "read-only-update-only",
      reason: "workspace is read-only-update-only"
    }
  );

  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\slider-charts-ms-office\\src\\x.cs", "write", config),
    {
      allowed: false,
      zone: "sliderChartsMsOffice",
      access: "read-only-update-only",
      reason: "workspace is read-only-update-only"
    }
  );
});

test("classifyPathAccess блокирует секретные paths даже внутри writable zones", () => {
  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\slider-charts-control-plane\\.env", "write", config),
    { allowed: false, zone: "controlPlane", access: "read-write", reason: "forbidden secret path" }
  );

  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\slider-charts-control-plane\\.example\\auth.json", "write", config),
    { allowed: false, zone: "controlPlane", access: "read-write", reason: "forbidden secret path" }
  );
});

test("classifyPathAccess не трактует относительный путь соседнего repo как control plane", () => {
  assert.deepEqual(
    classifyPathAccess("slider-charts-core\\src\\x.ts", "write", config),
    {
      allowed: false,
      zone: "sliderChartsCore",
      access: "read-only-update-only",
      reason: "workspace is read-only-update-only"
    }
  );
});

const macConfig = {
  workspace: Object.fromEntries(Object.entries(config.workspace).map(([zone, workspace]) => [zone, {
    ...workspace, path: `/Volumes/SliderCS/slider/${workspace.path.split('\\').at(-1)}`
  }]))
};

test("POSIX absolute и относительные sibling paths сохраняют writable/read-only границы", () => {
  assert.equal(classifyPathAccess('/Volumes/SliderCS/slider/charts-autotests/tests/x.ts', 'write', macConfig).allowed, true);
  assert.equal(classifyPathAccess('charts-autotests/tests/x.ts', 'write', macConfig).allowed, true);
  assert.equal(classifyPathAccess('slider-charts-core/src/x.ts', 'write', macConfig).allowed, false);
  assert.equal(classifyPathAccess('/Volumes/SliderCS/slider/slider-charts-ms-office/a.cs', 'read', macConfig).allowed, true);
  assert.equal(classifyPathAccess('/Volumes/SliderCS/slider/slider-charts-ms-office/a.cs', 'write', macConfig).allowed, false);
});

test("POSIX traversal, sibling prefix collision и case mismatch не расширяют доступ", () => {
  for (const value of ['/Volumes/SliderCS/slider/charts-autotests-other/a',
    '/Volumes/SliderCS/slider/charts-autotests/../../outside',
    '/Volumes/SliderCS/slider/Charts-Autotests/a']) {
    assert.equal(classifyPathAccess(value, 'write', macConfig).allowed, false, value);
  }
  assert.equal(classifyPathAccess('/Volumes/SliderCS/slider/charts-autotests/../slider-charts-core/a', 'write', macConfig).allowed, false);
  assert.equal(classifyPathAccess('C:\\work\\slider\\charts-autotests\\a', 'write', macConfig).allowed, false);
});

test("POSIX secrets и точное исключение sync script проверяются без Windows resolve", () => {
  const root = macConfig.workspace.controlPlane.path;
  assert.equal(classifyPathAccess(`${root}/.env`, 'read', macConfig).allowed, false);
  assert.equal(classifyPathAccess(`${root}/scripts/sync-secrets-to-env.js`, 'write', macConfig).allowed, true);
  assert.equal(classifyPathAccess(`${root}/other/sync-secrets-to-env.js`, 'write', macConfig).allowed, false);
});

test("Windows case/slash и разные диски сохраняют прежнюю семантику", () => {
  assert.equal(classifyPathAccess('c:/USERS/user/slider/CHARTS-AUTOTESTS/a', 'write', config).allowed, true);
  assert.equal(classifyPathAccess('D:\\Users\\User\\slider\\charts-autotests\\a', 'write', config).allowed, false);
  const { resolveStatusPath } = require('../../codex-hooks/lib/path-policy');
  assert.equal(resolveStatusPath('/repo/charts', '.env'), '/repo/charts/.env');
  assert.equal(resolveStatusPath('C:\\repo', 'file'), 'C:\\repo\\file');
});

test("отсутствующий Windows drive root остаётся вне разрешённых зон", context => {
  const fs = require('node:fs');
  const original = fs.lstatSync;
  context.mock.method(fs, 'lstatSync', (value, ...args) => {
    if (/^z:[\\/]/i.test(String(value))) throw Object.assign(new Error('fixture missing drive'), { code: 'ENOENT' });
    return original(value, ...args);
  });
  assert.deepEqual(classifyPathAccess('Z:\\unmounted\\outside.ts', 'write', config), {
    allowed: false, zone: null, access: null, reason: 'path is outside configured workspaces'
  });
});

test("ошибка доступа и broken existing ancestor не скрываются lexical fallback", context => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-path-error-'));
  const nativeConfig = { workspace: { own: { path: base, access: 'full' } } };
  const denied = path.join(base, 'denied.ts');
  const original = fs.lstatSync;
  try {
    const lstat = context.mock.method(fs, 'lstatSync', (value, ...args) => {
      if (String(value) === denied) throw Object.assign(new Error('fixture access denied'), { code: 'EACCES' });
      return original(value, ...args);
    });
    assert.throws(() => classifyPathAccess(denied, 'write', nativeConfig), { code: 'EACCES' });
    lstat.mock.restore();
    const realpath = context.mock.method(fs, 'realpathSync', () => { throw Object.assign(new Error('fixture broken existing link'), { code: 'ENOENT' }); });
    assert.throws(() => classifyPathAccess(path.join(base, 'new.ts'), 'write', nativeConfig), { code: 'ENOENT' });
    realpath.mock.restore();
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

test("native symlink в read-only repo/secret/outside не разрешает запись через writable alias", () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-path-policy-'));
  try {
    const writable = path.join(base, 'tests');
    const source = path.join(base, 'source');
    const outside = path.join(base, 'outside');
    for (const directory of [writable, source, outside]) fs.mkdirSync(directory);
    const c = { workspace: { tests: { path: writable, access: 'full' }, source: { path: source, access: 'read-only-update-only' } } };
    fs.symlinkSync(source, path.join(writable, 'source-alias'), 'junction');
    fs.symlinkSync(outside, path.join(writable, 'outside-alias'), 'junction');
    fs.mkdirSync(path.join(writable, 'private-secrets'));
    fs.writeFileSync(path.join(writable, 'private-secrets', 'fixture'), 'fixture-only');
    fs.symlinkSync(path.join(writable, 'private-secrets'), path.join(writable, 'innocent'), 'junction');
    assert.equal(classifyPathAccess(path.join(writable, 'source-alias', 'new.ts'), 'write', c).allowed, false);
    assert.equal(classifyPathAccess(path.join(writable, 'source-alias', 'new.ts'), 'read', c).allowed, true);
    assert.equal(classifyPathAccess(path.join(writable, 'outside-alias', 'new.ts'), 'write', c).allowed, false);
    assert.equal(classifyPathAccess(path.join(writable, 'innocent', 'fixture'), 'read', c).allowed, false);
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});
