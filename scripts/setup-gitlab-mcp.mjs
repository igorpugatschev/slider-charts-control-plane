#!/usr/bin/env node
// Подготовка доступа gitlab-mcp: перенос токена из локального vault в
// игнорируемый файл .opencode/gitlab-token, который подставляет opencode.json
// (Authorization: Bearer {file:.opencode/gitlab-token}). Значение токена не
// печатается, не логируется и не попадает в git.
//
//   node scripts/setup-gitlab-mcp.mjs            # записать файл токена
//   node scripts/setup-gitlab-mcp.mjs --check    # только диагностика
//   node scripts/setup-gitlab-mcp.mjs --env-path /path/to/local-secrets.env
//
// Приоритет источника: переменная окружения GITLAB_TOKEN → файл vault
// (GITLAB_TOKEN=... либо GITLAB_TOKEN_B64=...). Результат получает права 0600
// там, где они применимы (на Windows права POSIX не имеют силы).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TOKEN_FILE_RELATIVE = path.join(".opencode", "gitlab-token");

function parseArgs(argv) {
  const options = {
    check: false,
    envPath: null,
    out: path.join(root, TOKEN_FILE_RELATIVE),
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--check") {
      options.check = true;
    } else if (arg === "--env-path") {
      const value = argv[index + 1];
      if (!value) throw new Error("--env-path требует значения");
      options.envPath = value;
      index += 1;
    } else if (arg === "--out") {
      const value = argv[index + 1];
      if (!value) throw new Error("--out требует значения");
      options.out = path.resolve(value);
      index += 1;
    } else {
      throw new Error(`Неизвестный аргумент: ${arg}`);
    }
  }
  return options;
}

function readVault(filePath) {
  let text = "";
  try {
    text = fs.readFileSync(filePath, "utf8");
  } catch {
    return {};
  }
  const values = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

function resolveSource(options) {
  const fromEnvironment = (process.env.GITLAB_TOKEN || "").trim();
  if (fromEnvironment) return { token: fromEnvironment, source: "env:GITLAB_TOKEN" };
  const envPath = options.envPath
    || process.env.CODEXCLI_SECRETS_ENV
    || path.join(os.homedir(), ".codex", "local-secrets.env");
  const vault = readVault(envPath);
  const plain = (vault.GITLAB_TOKEN || "").trim();
  if (plain) return { token: plain, source: `vault:${path.basename(envPath)}` };
  const encoded = (vault.GITLAB_TOKEN_B64 || "").trim();
  if (encoded) {
    try {
      const decoded = Buffer.from(encoded, "base64").toString("utf8").trim();
      if (decoded) return { token: decoded, source: `vault:${path.basename(envPath)}#B64` };
    } catch {
      /* base64 не декодируется — источник считается отсутствующим */
    }
  }
  return { token: "", source: `vault:${path.basename(envPath)}` };
}

function describeTarget(target) {
  try {
    const stat = fs.statSync(target);
    return { exists: true, nonEmpty: stat.size > 0 };
  } catch {
    return { exists: false, nonEmpty: false };
  }
}

function writeCredential(target, value) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporary = path.join(path.dirname(target), `.gitlab-token.${process.pid}.tmp`);
  fs.writeFileSync(temporary, value, { mode: 0o600 });
  try {
    fs.chmodSync(temporary, 0o600);
  } catch {
    /* права POSIX не применимы на этой платформе */
  }
  fs.renameSync(temporary, target);
  try {
    fs.chmodSync(target, 0o600);
  } catch {
    /* права POSIX не применимы на этой платформе */
  }
}

try {
  const options = parseArgs(process.argv.slice(2));
  const { token, source } = resolveSource(options);
  const target = describeTarget(options.out);

  if (options.check) {
    console.log(`источник: ${source}${token ? " (значение найдено)" : " (значение НЕ найдено)"}`);
    console.log(`цель: ${options.out} — ${target.exists ? (target.nonEmpty ? "существует и непуст" : "ПУСТ") : "отсутствует"}`);
    if (!token) {
      console.error("CHECK FAIL: значение не найдено в источнике; gitlab-mcp вернёт 401");
      process.exitCode = 1;
    }
  } else if (!token) {
    console.error(`Значение не найдено в источнике ${source}; проверьте vault или переменную окружения GITLAB_TOKEN`);
    process.exitCode = 1;
  } else {
    writeCredential(options.out, token);
    console.log(`PASS: файл доступа записан в ${options.out} (источник ${source}, значение не выводится)`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
