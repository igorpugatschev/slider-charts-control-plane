#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");

const TRACKER_PATH = path.join(
  process.cwd(),
  "docs",
  "slider-diagram-autotests",
  "feature-audit-status.csv"
);

const REQUIRED_HEADERS = [
  "id",
  "feature",
  "user_story",
  "scenario",
  "layer",
  "status",
  "priority",
  "expected",
  "actual",
  "evidence",
  "source_refs",
  "last_checked",
  "next_action",
  "owner_notes",
];

const ALLOWED_STATUSES = new Set([
  "discovered",
  "specified",
  "needs-test",
  "covered",
  "failed",
  "flaky",
  "fixing",
  "retest",
  "passed",
  "blocked",
  "documented-defect",
]);

function parseCsvLine(line) {
  const values = [];
  let value = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (char === '"' && inQuotes && nextChar === '"') {
      value += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      values.push(value);
      value = "";
      continue;
    }

    value += char;
  }

  values.push(value);
  return values;
}

function parseCsv(text) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map((line, lineIndex) => ({
    lineNumber: lineIndex + 2,
    values: parseCsvLine(line),
  }));

  return { headers, rows };
}

function main() {
  const errors = [];

  if (!fs.existsSync(TRACKER_PATH)) {
    errors.push(`missing tracker: ${TRACKER_PATH}`);
  }

  if (errors.length === 0) {
    const tracker = fs.readFileSync(TRACKER_PATH, "utf8");
    const { headers, rows } = parseCsv(tracker);
    const headerSet = new Set(headers);
    const missingHeaders = REQUIRED_HEADERS.filter(
      (header) => !headerSet.has(header)
    );

    for (const header of missingHeaders) {
      errors.push(`missing header: ${header}`);
    }

    const idIndex = headers.indexOf("id");
    const statusIndex = headers.indexOf("status");
    const ids = new Set();
    const statusCounts = new Map();

    for (const row of rows) {
      const id = idIndex >= 0 ? row.values[idIndex]?.trim() : "";
      const status = statusIndex >= 0 ? row.values[statusIndex]?.trim() : "";

      if (!id) {
        errors.push(`line ${row.lineNumber}: empty id`);
      } else if (ids.has(id)) {
        errors.push(`line ${row.lineNumber}: duplicate id: ${id}`);
      } else {
        ids.add(id);
      }

      if (status && !ALLOWED_STATUSES.has(status)) {
        errors.push(`line ${row.lineNumber}: invalid status: ${status}`);
      }

      if (status) {
        statusCounts.set(status, (statusCounts.get(status) || 0) + 1);
      }
    }

    console.log(`[feature-audit-status] rows: ${rows.length}`);
    for (const status of [...statusCounts.keys()].sort()) {
      console.log(`[feature-audit-status] ${status}: ${statusCounts.get(status)}`);
    }
  }

  if (errors.length > 0) {
    for (const error of errors) {
      console.error(`[feature-audit-status] ERROR: ${error}`);
    }
    process.exitCode = 1;
  }
}

main();
