import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, lstatSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');

// Только чтение явно заданных каталогов продукта. Секретные файлы не читаются.
export function fingerprint(root) {
  const resolved = realpathSync(root);
  const result = [];
  function walk(directory) {
    for (const entry of readdirSync(directory, {withFileTypes:true})) {
      const file = path.join(directory,entry.name);
      if (lstatSync(file).isSymbolicLink()) throw new Error('Ссылка в пакете требует отдельной проверки');
      if (/^(\.env(?:\..*)?|auth\.json|.*\.(?:pem|key))$/i.test(entry.name)) {
        throw new Error('Секретный файл исключает автоматическое чтение каталога');
      }
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile()) result.push({path:path.relative(resolved,file).replaceAll('\\','/'),sha256:digest(file)});
    }
  }
  walk(resolved);
  return result.sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
}

export function comparePayload(expectedRoot, installedRoot) {
  const expected = fingerprint(expectedRoot), actual = fingerprint(installedRoot);
  if (!expected.length || !actual.length) throw new Error('Пустой каталог не доказывает установку');
  const e = new Map(expected.map(x=>[x.path,x.sha256]));
  const a = new Map(actual.map(x=>[x.path,x.sha256]));
  const differences = [...new Set([...e.keys(),...a.keys()])].sort()
    .filter(p=>e.get(p)!==a.get(p));
  return {matched:differences.length===0, expected, actual, differences,
    limitation:'Совпадение файлов не доказывает загрузку этого каталога в Р-7; нужна отдельная запись runtime-пути'};
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const [packagePath, expectedRoot, installedRoot] = process.argv.slice(2);
    if (!installedRoot) throw new Error('Использование: node scripts/desktop-qa/compare-payload.mjs <MSI/.plugin> <извлечённый каталог плагина> <установленный каталог>');
    const result = comparePayload(expectedRoot,installedRoot);
    console.log(JSON.stringify({package_sha256:digest(packagePath),...result},null,2));
    if (!result.matched) process.exitCode=1;
  } catch(error) {console.error(error.message);process.exitCode=1;}
}
