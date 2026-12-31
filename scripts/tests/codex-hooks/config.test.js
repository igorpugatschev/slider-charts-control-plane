const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { loadHookConfig, validateHookConfig, resolveLocalWorkspaces } = require("../../codex-hooks/lib/config");

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const configPath = path.join(repoRoot, "configs", "codex-hooks.slider-diagram.json");

test("Graphify и защита записи охватывают одни и те же пять продуктовых репозиториев", () => {
  const { repositories } = require("../../../configs/mcp/graphify.json");
  const { workspace } = loadHookConfig(configPath, { repoRoot, localOverride: {} });
  const products = ["core", "ms-office", "office-js", "server", "installers"].map(name => `slider-charts-${name}`);
  const protectedPaths = Object.values(workspace)
    .filter(zone => zone.access === "read-only-update-only").map(zone => zone.path);
  for (const product of products) {
    assert.ok(repositories.includes(product), product);
    assert.ok(protectedPaths.includes(path.resolve(repoRoot, "..", product)), product);
  }
});

test("loadHookConfig загружает конфиг Slider Diagram hook layer", () => {
  const config = loadHookConfig(configPath, { repoRoot, localOverride: {} });

  assert.equal(config.name, "slider-diagram-codex-hook-layer");
  assert.equal(config.version, 1);
  assert.equal(config.workspace.controlPlane.path, repoRoot);
  assert.equal(config.workspace.controlPlane.branch, "main");
  assert.equal(config.workspace.chartsAutotests.access, "full");
  assert.equal(config.workspace.sliderChartsCore.access, "read-only-update-only");
  assert.equal(config.graphify.enabled, true);
  assert.equal(config.graphify.timeoutMs, 180000);
  assert.equal("socraticode" in config, false);
});

test("канон хранит sibling-относительные пути, а не абсолюты одного ПК", () => {
  const raw = JSON.parse(require("node:fs").readFileSync(configPath, "utf-8"));
  assert.equal(raw.workspace.controlPlane.path, ".");
  assert.equal(raw.workspace.chartsAutotests.path, "../charts-autotests");
  assert.equal(raw.workspace.sliderChartsMsOffice.path, "../slider-charts-ms-office");
  assert.equal(raw.workspace.sliderChartsCore.path, "../slider-charts-core");
});

test("validateHookConfig проверяет Graphify policy", () => {
  const config = loadHookConfig(configPath, { repoRoot, localOverride: {} });
  assert.throws(
    () => validateHookConfig({ ...config, graphify: { enabled: true } }, "<memory>"),
    /invalid graphify policy/
  );
});

test("validateHookConfig требует базовые секции", () => {
  assert.throws(
    () => validateHookConfig({ name: "x" }, "<memory>"),
    /missing required key: version/
  );
});

test("относительные sibling-пути резолвятся от repoRoot на любой платформе; ветки из канона", () => {
  const config = loadHookConfig(configPath, { localDefaults: false });
  const mac = resolveLocalWorkspaces(config, "/Volumes/work/slider-charts-control-plane", "darwin", {});
  assert.equal(mac.workspace.controlPlane.path, "/Volumes/work/slider-charts-control-plane");
  assert.equal(mac.workspace.chartsAutotests.path, "/Volumes/work/charts-autotests");
  assert.equal(mac.workspace.chartsAutotests.branch, "main");
  assert.equal(mac.workspace.sliderChartsCore.branch, "build/v12");
  assert.equal(mac.workspace.sliderChartsMsOffice.branch, "dev-charts");
  assert.equal(mac.workspace.sliderChartsMsOffice.access, "read-only-update-only");
  const win = resolveLocalWorkspaces(config, "C:\\work\\slider-charts-control-plane", "win32", {});
  assert.equal(win.workspace.chartsAutotests.path, "C:\\work\\charts-autotests");
  assert.equal(win.workspace.sliderChartsCore.branch, "build/v12");
  const winOverride = resolveLocalWorkspaces(config, "C:\\work\\slider-charts-control-plane", "win32", {
    workspace: { chartsAutotests: { path: "C:\\fw" } }
  });
  assert.equal(winOverride.workspace.chartsAutotests.path, "C:\\fw");
});

test("локальный override задаёт путь и ветку конкретного ПК", () => {
  const config = loadHookConfig(configPath, { localDefaults: false });
  const override = { workspace: { chartsAutotests: { path: "/opt/fw", branch: "vendor" } } };
  const local = resolveLocalWorkspaces(config, "/Volumes/work/slider-charts-control-plane", "darwin", override);
  assert.equal(local.workspace.chartsAutotests.path, "/opt/fw");
  assert.equal(local.workspace.chartsAutotests.branch, "vendor");
  assert.equal(local.workspace.controlPlane.path, "/Volumes/work/slider-charts-control-plane");
});

test("legacy Windows-абсолюты на не-win32 пересчитываются на соседние каталоги", () => {
  const legacy = loadHookConfig(configPath, { localDefaults: false });
  legacy.workspace.chartsAutotests.path = "C:\\work\\slider\\charts-autotests";
  const local = resolveLocalWorkspaces(legacy, "/Volumes/work/slider-charts-control-plane", "darwin", {});
  assert.equal(local.workspace.chartsAutotests.path, "/Volumes/work/charts-autotests");
});

test("явный config сохраняет paths/branches и Graphify policy без SocratiCode", () => {
  const explicit = loadHookConfig(configPath, { localDefaults: false, repoRoot: "/other", platform: "darwin" });
  assert.equal(explicit.workspace.controlPlane.path, ".");
  assert.equal(explicit.workspace.sliderChartsCore.branch, "build/v12");
  assert.equal(explicit.graphify.enabled, true);
  assert.equal(explicit.graphify.timeoutMs, 180000);
  assert.equal("socraticode" in explicit, false);
});

test("target path dialect не зависит от ОС исполнителя и не меняет канон", () => {
  const config = loadHookConfig(configPath, { localDefaults: false });
  const original = structuredClone(config);
  for (const [platform, root, expected] of [
    ["win32", "C:\\work\\slider-charts-control-plane", "C:\\work\\charts-autotests"],
    ["win32", "\\\\server\\work\\slider-charts-control-plane", "\\\\server\\work\\charts-autotests"],
    ["darwin", "/Volumes/work/slider-charts-control-plane", "/Volumes/work/charts-autotests"],
    ["linux", "/srv/work/slider-charts-control-plane", "/srv/work/charts-autotests"]
  ]) {
    const resolved = resolveLocalWorkspaces(config, root, platform, {});
    assert.equal(resolved.workspace.controlPlane.path, root);
    assert.equal(resolved.workspace.chartsAutotests.path, expected);
  }
  assert.deepEqual(config, original);
});
