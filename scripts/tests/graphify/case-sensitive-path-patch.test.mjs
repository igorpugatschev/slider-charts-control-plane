import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..', '..');
const script = path.join(repo, 'scripts', 'graphify', 'apply-case-sensitive-path-patch.py');

async function pythonBinary() {
  for (const rel of ['.venv/Scripts/python.exe', '.venv/bin/python', '.venv/bin/python3']) {
    const candidate = path.join(repo, rel);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      /* следующий кандидат */
    }
  }
  return null;
}

// Таблица замен читается из самого скрипта: тест не дублирует фрагменты
// и не разъезжается с ним при правке патча.
async function readReplacements() {
  // Исходник читается с нормализацией переводов строк: рабочая копия на
  // Windows приходит с CRLF (core.autocrlf), а Python при разборе исходника
  // переводит их в LF — фрагменты должны совпадать с телом файла.
  const src = (await fs.readFile(script, 'utf8')).replace(/\r\n/g, '\n');
  const header = 'REPLACEMENTS: list[tuple[str, str, bool]] = [';
  const start = src.indexOf(header);
  assert.notEqual(start, -1, 'в скрипте нет таблицы REPLACEMENTS');
  const end = src.indexOf('\n]\n', start);
  assert.notEqual(end, -1, 'в скрипте не закрыта таблица REPLACEMENTS');
  const blocks = [...src.slice(start, end).matchAll(/"""([\s\S]*?)"""/g)].map(m => m[1]);
  assert.ok(blocks.length > 0 && blocks.length % 2 === 0, 'ожиданы пары фрагментов old/new');
  // В исходнике пары идут вперемешку: (old, new, flag) для каждой замены.
  const old = [];
  const next = [];
  for (let i = 0; i < blocks.length; i += 2) {
    old.push(blocks[i]);
    next.push(blocks[i + 1]);
  }
  return { old, next };
}

// Фикстура собирает фрагменты дословно (скрипт ищет их точно), добавляя
// минимальный контекст: фрагменты из вложенных блоков получают обёртку
// `if True:`, а незакрытый блок — тело `pass`. Так файл остаётся
// синтаксически корректным и проверка компиляцией в скрипте работает.
function fixtureSource(olds) {
  const lines = ['def _fixture():'];
  for (const fragment of olds) {
    const fragmentLines = fragment.split('\n');
    const indents = fragmentLines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length);
    const base = Math.min(...indents);
    if (base > 4) lines.push('    if True:');
    lines.push(fragment);
    const trimmed = fragment.trimEnd().split('\n');
    const last = trimmed[trimmed.length - 1];
    if (/:\s*$/.test(last)) lines.push('            pass');
    const pad = ' '.repeat(base);
    const opens = trimmed.filter(l => l === `${pad}try:`).length;
    const closes = trimmed.filter(l => new RegExp(`^${pad}(except|finally)\\b`).test(l)).length;
    if (opens > closes) {
      lines.push(`${pad}except Exception:`);
      lines.push(`${pad}    pass`);
    }
  }
  return lines.join('\n') + '\n';
}

async function fixtureFile(t, content) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'charts graphify-patch-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'cache.py');
  await fs.writeFile(file, content, 'utf8');
  return file;
}

async function patch(python, args) {
  try {
    const { stdout } = await run(python, [script, ...args], { encoding: 'utf8' });
    return { code: 0, stdout };
  } catch (error) {
    return { code: error.code ?? 1, stdout: (error.stdout ?? '') + (error.stderr ?? '') };
  }
}

test('патч применяется один раз, повторный запуск файл не меняет', async t => {
  const python = await pythonBinary();
  if (!python) return t.skip('нет интерпретатора Python в .venv проекта');
  const { old, next } = await readReplacements();
  const file = await fixtureFile(t, fixtureSource(old));

  const first = await patch(python, ['--target', file]);
  assert.equal(first.code, 0, first.stdout);
  assert.match(first.stdout, /применено правок/);

  const patched = await fs.readFile(file, 'utf8');
  assert.match(patched, /graphify-case-sensitive-paths-patch: v1/);
  for (const fragment of old) assert.equal(patched.includes(fragment), false, 'старый фрагмент остался в файле: ' + fragment.trim().split('\n')[0]);
  for (const fragment of next) assert.equal(patched.includes(fragment), true, 'новый фрагмент не найден в файле: ' + fragment.trim().split('\n')[0]);

  const second = await patch(python, ['--target', file]);
  assert.equal(second.code, 0, second.stdout);
  assert.match(second.stdout, /уже применён/);
  assert.equal(await fs.readFile(file, 'utf8'), patched, 'повторный запуск изменил файл');
});

test('--check различает пропатченный и непатченный файл', async t => {
  const python = await pythonBinary();
  if (!python) return t.skip('нет интерпретатора Python в .venv проекта');
  const { old } = await readReplacements();
  const file = await fixtureFile(t, fixtureSource(old));

  const before = await patch(python, ['--target', file, '--check']);
  assert.equal(before.code, 1, before.stdout);
  assert.match(before.stdout, /требуется применить патч/);

  assert.equal((await patch(python, ['--target', file])).code, 0);
  const after = await patch(python, ['--target', file, '--check']);
  assert.equal(after.code, 0, after.stdout);
  assert.match(after.stdout, /патч применён/);
});

test('--check принимает native fix Graphify 0.9.102 без legacy-патча', async t => {
  const python = await pythonBinary();
  if (!python) return t.skip('нет интерпретатора Python в .venv проекта');
  const file = await fixtureFile(t, `
def _normalize_path(path):
    return path

def file_hash(path, root):
    raw_path = Path(path)
    raw_root = Path(root)
    src = Path(_os_long_path(raw_path))
    root_src = Path(_os_long_path(raw_root))
    if not src.is_file():
        raise IsADirectoryError(src)
    resolved = src.resolve()
    abs_key = str(_normalize_path(resolved))
    resolved_root = root_src.resolve()
    walked = Path(os.path.abspath(raw_path))
    walked_root = Path(os.path.abspath(raw_root))
    st = src.stat()
    raw = src.read_bytes()
`);

  const result = await patch(python, ['--target', file, '--check']);
  assert.equal(result.code, 0, result.stdout);
  assert.match(result.stdout, /исправлено upstream/);
});

test('неполный исходник не патчится и остаётся неизменным', async t => {
  const python = await pythonBinary();
  if (!python) return t.skip('нет интерпретатора Python в .venv проекта');
  const { old } = await readReplacements();
  const damaged = old.slice(0, old.length - 1).join('\n');
  const file = await fixtureFile(t, fixtureSource([damaged]));

  const result = await patch(python, ['--target', file]);
  assert.equal(result.code, 2, result.stdout);
  assert.match(result.stdout, /НЕ применён/);
  assert.equal(await fs.readFile(file, 'utf8'), fixtureSource([damaged]), 'файл изменён при неудачном патче');
});
