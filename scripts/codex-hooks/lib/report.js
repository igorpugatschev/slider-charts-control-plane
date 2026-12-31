function createReport(phase) {
  const entries = [];

  return {
    phase,
    entries,
    pass(check, message) {
      entries.push({ level: "PASS", check, message });
    },
    warn(check, message) {
      entries.push({ level: "WARN", check, message });
    },
    fail(check, message) {
      entries.push({ level: "FAIL", check, message });
    }
  };
}

function hasFailures(report) {
  return report.entries.some((entry) => entry.level === "FAIL");
}

function renderReport(report) {
  const lines = [`Codex Hook phase: ${report.phase}`];

  for (const entry of report.entries) {
    lines.push(`${entry.level} ${entry.check}: ${entry.message}`);
  }

  return `${lines.join("\n")}\n`;
}

module.exports = {
  createReport,
  hasFailures,
  renderReport
};
