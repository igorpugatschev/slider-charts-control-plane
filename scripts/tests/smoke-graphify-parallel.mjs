#!/usr/bin/env node
// Две независимые MCP-сессии и негативные controls штатного CLI.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { ROOT } from '../graphify/paths.mjs';

const run = promisify(execFile);
const cli = path.join(ROOT, 'scripts/graphify-query.mjs');
const options = { cwd: ROOT, windowsHide: true, timeout: 240000, maxBuffer: 1024 * 1024 };
async function query() {
  const { stdout, stderr } = await run(process.execPath, [cli, 'query_graph', 'charts-autotests', JSON.stringify({ question: 'runSubprocess', depth: 1, token_budget: 1500 })], options);
  const receipt = JSON.parse(stdout);
  assert.ok(!receipt.result.isError);
  assert.match(JSON.stringify(receipt.result), /runSubprocess/);
  return { receipt, stderr };
}
async function rejected(args, pattern, env) {
  await assert.rejects(run(process.execPath, [cli, ...args], { ...options, env: env ?? process.env }), error => {
    assert.notEqual(error.code, 0);
    assert.match(error.stderr, pattern);
    return true;
  });
}
const startedAt = new Date().toISOString();
const sessions = await Promise.all([query(), query()]);
assert.notEqual(sessions[0].receipt.client_pid, sessions[1].receipt.client_pid);
assert.notEqual(sessions[0].receipt.backend_proxy_pid, sessions[1].receipt.backend_proxy_pid);
await rejected(['query_graph', 'foreign'], /workspace/);
await rejected(['query_graph', 'charts-autotests', '{"project_path":"foreign"}'], /project_path/);
await rejected(['delete_node', 'charts-autotests'], /read-only/);
await rejected(['graph_stats', 'charts-autotests'], /не найден graphify-mcp|MCP exit/, { ...process.env, GRAPHIFY_MCP_EXECUTABLE: path.join(ROOT, '.reports/graphify/missing-backend.exe') });
console.log(JSON.stringify({ status: 'PASS', startedAt, finishedAt: new Date().toISOString(), concurrentSessions: sessions, negativeControls: ['foreign-repository', 'project-path-override', 'write-tool', 'runtime-unavailable'] }, null, 2));
