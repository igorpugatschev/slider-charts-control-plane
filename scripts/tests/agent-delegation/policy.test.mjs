import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { removeModelSettings } from "../../remove-external-model-settings.mjs";

test("новый skill делегирует только встроенным субагентам и явно ограничивает OpenCode", async () => {
  const skill = await readFile("agents/subagent-orchestrator/SKILL.md", "utf8");
  const metadata = await readFile("agents/subagent-orchestrator/agents/openai.yaml", "utf8");
  assert.match(skill, /только встроенных субагентов Codex/);
  assert.match(skill, /без model override и внешних API/);
  assert.match(skill, /прямой\s+запрос пользователя/);
  assert.match(skill, /ранее существовавшая отдельная сессия/);
  assert.match(skill, /выбирает и настраивает пользователь вручную/);
  assert.match(metadata, /allow_implicit_invocation: false/);
});

test("старые launch/config/installer не могут вернуться в рабочие flows", async () => {
  for (const file of ["scripts/opencode-router/router.js", "scripts/opencode-router/models.json",
    "scripts/install-multi-model-orchestrator.mjs", "agents/multi-model-orchestrator/SKILL.md"]) {
    assert.equal(existsSync(file), false, file);
  }
  for (const file of ["run-all-charts-scaling-goal.md", "run-stacked-bar-coverage-goal.md",
    "stacked-bar-source-derived-coverage.md"]) {
    const content = await readFile(`agents/slider-diagram-autotests/prompts/${file}`, "utf8");
    assert.match(content, /delegation_backend: SUBAGENTS_ONLY/);
    assert.doesNotMatch(content, /OPENCODE_ROUTER_FIRST|ExampleCompany|RouterAI|--model/);
  }
  const sync = await readFile("scripts/sync-secrets-to-env.js", "utf8");
  assert.doesNotMatch(sync, /collectOpencodeApiKeys|opencode\.jsonc|OPENCODE_.*API_KEY/);
});

test("очистка удаляет только известные настройки, сохраняет соседние секреты и CRLF", () => {
  const input = "# vault\r\nGITLAB_TOKEN=test-only\r\nOPENAI_API_KEY=test-only\r\nOPENAI_BASE_URL=test-only\r\nBIG_MODEL=test-only\r\nSSH_KEY_B64=test-only\r\n";
  const result = removeModelSettings(input);
  assert.equal(result.text, "# vault\r\nGITLAB_TOKEN=test-only\r\nSSH_KEY_B64=test-only\r\n");
  assert.deepEqual(result.removed, ["OPENAI_API_KEY", "OPENAI_BASE_URL", "BIG_MODEL"]);
  assert.deepEqual(removeModelSettings(result.text), { text: result.text, removed: [] });
});

test("очистка учитывает дубли, export, BOM и последнюю строку без newline", () => {
  const result = removeModelSettings("\uFEFFOPENAI_API_KEY=synthetic\nexport ANTHROPIC_API_KEY=synthetic\nKEEP=x\nANTHROPIC_API_KEY=synthetic");
  assert.equal(result.text, "KEEP=x\n");
  assert.deepEqual(result.removed, ["OPENAI_API_KEY", "ANTHROPIC_API_KEY"]);
});

test("installer отключает старый skill, сохраняет посторонние файлы и синхронизирует новый", async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "subagent-policy-test-"));
  try {
    const legacy = path.join(temporary, "skills", "multi-model-orchestrator");
    await mkdir(path.join(legacy, "agents"), { recursive: true });
    await mkdir(path.join(legacy, "references"), { recursive: true });
    for (const file of ["SKILL.md", "agents/openai.yaml", "references/setup.md", "keep.txt"]) {
      await writeFile(path.join(legacy, file), "synthetic");
    }
    const run = extra => spawnSync(process.execPath, ["scripts/install-subagent-orchestrator.mjs", ...extra], {
      env: { ...process.env, CODEX_HOME: temporary }, encoding: "utf8",
    });
    assert.equal(run(["--check"]).status, 1);
    assert.equal(run([]).status, 0);
    assert.equal(existsSync(path.join(legacy, "SKILL.md")), false);
    assert.equal(await readFile(path.join(legacy, "keep.txt"), "utf8"), "synthetic");
    assert.equal(run(["--check"]).status, 0);
    await mkdir(path.join(legacy, "references"), { recursive: true });
    await writeFile(path.join(legacy, "references/setup.md"), "synthetic");
    assert.equal(run(["--check"]).status, 1);
    assert.equal(run([]).status, 0);
    assert.equal(run(["--check"]).status, 0);
  } finally {
    // Проверенный абсолютный каталог создан этим тестом в tmp; чужие пути не удаляются.
    assert.ok(path.resolve(temporary).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(temporary, { recursive: true, force: true });
  }
});

test("installer отказывает на junction до удаления прежних файлов", async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "subagent-junction-test-"));
  try {
    const legacy = path.join(temporary, "skills", "multi-model-orchestrator");
    const outside = path.join(temporary, "outside");
    await mkdir(legacy, { recursive: true });
    await mkdir(outside);
    await writeFile(path.join(legacy, "SKILL.md"), "keep-legacy");
    await writeFile(path.join(outside, "openai.yaml"), "keep-outside");
    await symlink(outside, path.join(legacy, "agents"), process.platform === "win32" ? "junction" : "dir");
    const result = spawnSync(process.execPath, ["scripts/install-subagent-orchestrator.mjs"], {
      env: { ...process.env, CODEX_HOME: temporary }, encoding: "utf8",
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /junction/);
    assert.equal(await readFile(path.join(legacy, "SKILL.md"), "utf8"), "keep-legacy");
    assert.equal(await readFile(path.join(outside, "openai.yaml"), "utf8"), "keep-outside");
  } finally {
    assert.ok(path.resolve(temporary).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(temporary, { recursive: true, force: true });
  }
});
