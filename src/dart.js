'use strict';
// Offline parser and static auditor for analysis_options.yaml, build.yaml, dart_test.yaml and l10n.yaml.

const SAFETY_LINTS = new Set([
  'avoid_dynamic_calls',
  'cancel_subscriptions',
  'close_sinks',
  'unawaited_futures',
  'use_build_context_synchronously',
]);

function detectFormat(fileName = '') {
  const lower = String(fileName).toLowerCase();
  if (lower.includes('analysis_options')) return 'Dart Analysis Options (analysis_options.yaml)';
  if (lower.endsWith('build.yaml')) return 'Dart build_runner Config (build.yaml)';
  if (lower.endsWith('dart_test.yaml')) return 'Dart Test Config (dart_test.yaml)';
  if (lower.endsWith('l10n.yaml')) return 'Flutter l10n Config (l10n.yaml)';
  return 'Dart YAML Config';
}

function csvEscape(v) {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function redactSecret(val) {
  const s = String(val || '').trim();
  if (!s || s.length <= 4) return '<redacted>';
  return `${s.slice(0, 2)}***<redacted>`;
}

function parseDartConfig(bufOrText, fileName = 'analysis_options.yaml') {
  const text = Buffer.isBuffer(bufOrText) ? bufOrText.toString('utf8') : String(bufOrText || '');
  const lines = text.split(/\r?\n/);
  const rows = [];
  const lintItems = [];
  const targetItems = [];
  const hygieneItems = [];
  const findings = [];
  const lowerName = String(fileName).toLowerCase();
  const isBuild = lowerName.endsWith('build.yaml');
  const isTest = lowerName.endsWith('dart_test.yaml');

  let topSection = 'root';
  let subSection = '';

  function addFinding(row, severity, category, rule, target, message) {
    const f = { severity, category, rule, line: row.line, target, message };
    findings.push(f);
    row.findings.push(f);
    if (severity === 'error') row.errorCount += 1;
    else row.warningCount += 1;
    hygieneItems.push({ line: row.line, target, check: rule, status: severity, detail: message });
  }

  for (let i = 0; i < lines.length; i += 1) {
    const lineNo = i + 1;
    const rawLine = lines[i];
    const noComment = rawLine.replace(/#.*$/, '').trimEnd();
    if (!noComment.trim()) continue;
    const indent = rawLine.match(/^(\s*)/)[1].length;
    const trimmed = noComment.trim();

    if (trimmed.startsWith('- ')) {
      const itemVal = trimmed.slice(2).trim().replace(/^['"]|['"]$/g, '');
      const scope = subSection ? `${topSection}.${subSection}` : topSection;
      const kind = scope === 'linter.rules' ? 'lint' : (isBuild ? 'build' : 'list-item');
      const row = {
        index: rows.length,
        line: lineNo,
        name: scope === 'linter.rules' ? itemVal : scope,
        scope,
        kind,
        value: itemVal,
        security: isBuild ? 'build_runner' : (isTest ? 'dart_test' : 'Dart Analyzer'),
        badge: subSection || topSection,
        risk: 'ok',
        errorCount: 0,
        warningCount: 0,
        raw: trimmed,
        findings: [],
        attrs: [
          { key: 'Section', value: scope },
          { key: 'Item', value: itemVal },
        ],
      };

      if (scope === 'linter.rules') {
        lintItems.push({ line: lineNo, rule: itemVal, state: 'enabled', status: 'ok' });
      }
      if (scope === 'analyzer.exclude' && /^(lib\/\*\*|\*\*\/\*\.dart|\*\*)$/.test(itemVal)) {
        addFinding(row, 'error', 'Coverage', 'dart-broad-exclude', itemVal, `Analyzer exclude pattern "${itemVal}" skips core Dart source files.`);
      }
      if (isBuild && (subSection === 'generate_for' || subSection === 'include') && (itemVal === '**' || itemVal === 'lib/**')) {
        addFinding(row, 'warning', 'Build Performance', 'dart-build-wildcard-glob', itemVal, `Broad build_runner glob "${itemVal}" slows code generation; narrow to specific folders.`);
      }

      row.risk = row.errorCount > 0 ? `${row.errorCount} error(s)` : (row.warningCount > 0 ? `${row.warningCount} warning(s)` : 'ok');
      rows.push(row);
      if (isBuild || isTest) {
        targetItems.push({ line: lineNo, target: scope, detail: itemVal, status: row.errorCount ? 'error' : (row.warningCount ? 'warning' : 'ok') });
      }
      continue;
    }

    const kv = trimmed.match(/^([a-zA-Z0-9_$.-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    const val = kv[2].trim().replace(/^['"]|['"]$/g, '');

    if (indent === 0) {
      topSection = key;
      subSection = '';
    } else if (val === '') {
      subSection = key;
    }

    const fullKey = indent === 0 ? key : (subSection && subSection !== key ? `${topSection}.${subSection}.${key}` : `${topSection}.${key}`);
    const isSecretKey = /(password|secret|token|api_key)/i.test(key);
    const displayVal = isSecretKey && val ? redactSecret(val) : (val || '(section)');
    const kind = (topSection === 'linter' && subSection === 'rules' && val !== '') ? 'lint' : (isBuild ? 'build' : (isTest ? 'test' : 'setting'));

    const row = {
      index: rows.length,
      line: lineNo,
      name: fullKey,
      scope: indent === 0 ? 'root' : topSection,
      kind,
      value: displayVal,
      security: isBuild ? 'build_runner' : (isTest ? 'dart_test' : 'Dart Analyzer'),
      badge: indent === 0 ? 'section' : '',
      risk: 'ok',
      errorCount: 0,
      warningCount: 0,
      raw: isSecretKey && val ? `${key}: ${displayVal}` : trimmed,
      findings: [],
      attrs: [
        { key: 'Key', value: fullKey },
        { key: 'Section', value: topSection },
        { key: 'Value', value: displayVal },
      ],
    };

    if ((key === 'strict-casts' || key === 'strict-inference' || key === 'strict-raw-types') && val.toLowerCase() === 'false') {
      addFinding(row, 'warning', 'Type Safety', 'dart-strict-mode-disabled', key, `${key} is false; enable strict Dart analyzer language modes.`);
    }
    if (topSection === 'analyzer' && subSection === 'errors' && val.toLowerCase() === 'ignore') {
      addFinding(row, 'warning', 'Error Suppression', 'dart-ignored-error', key, `Analyzer diagnostic "${key}" is suppressed with ignore.`);
    }
    if (topSection === 'linter' && subSection === 'rules' && val !== '') {
      const enabled = val.toLowerCase() !== 'false';
      if (!enabled && SAFETY_LINTS.has(key)) {
        addFinding(row, 'error', 'Safety Lint', 'dart-safety-lint-disabled', key, `Safety lint "${key}" is explicitly disabled.`);
      }
      lintItems.push({ line: lineNo, rule: key, state: enabled ? 'enabled' : 'disabled', status: row.errorCount ? 'error' : 'ok' });
    }
    if (isTest && key === 'skip' && val.toLowerCase() === 'true') {
      addFinding(row, 'warning', 'Test Coverage', 'dart-test-skip-enabled', fullKey, 'dart_test.yaml sets skip: true, bypassing test execution.');
    }
    if (isSecretKey && val && !val.startsWith('${')) {
      addFinding(row, 'error', 'Secrets', 'dart-hardcoded-secret', fullKey, `Hardcoded secret detected in ${fullKey}.`);
    }

    row.risk = row.errorCount > 0 ? `${row.errorCount} error(s)` : (row.warningCount > 0 ? `${row.warningCount} warning(s)` : 'ok');
    rows.push(row);
    if ((isBuild || isTest) && indent <= 2) {
      targetItems.push({ line: lineNo, target: fullKey, detail: displayVal, status: row.errorCount ? 'error' : (row.warningCount ? 'warning' : 'ok') });
    }
  }

  const findingErrors = findings.filter((f) => f.severity === 'error').length;
  const findingWarnings = findings.filter((f) => f.severity === 'warning').length;
  return {
    meta: {
      format: detectFormat(fileName),
      posture: findingErrors > 0 ? 'review required' : (findingWarnings > 0 ? 'warnings' : 'clean'),
    },
    totalLines: lines.length,
    rows,
    lintItems,
    targetItems,
    hygieneItems,
    findings,
    stats: {
      rowCount: rows.length,
      lintCount: lintItems.length,
      targetCount: targetItems.length,
      hygieneCount: hygieneItems.length,
      findingErrors,
      findingWarnings,
    },
  };
}

function buildAuditMarkdown(entries) {
  const lines = ['# Dart Analysis & Build Hygiene Audit', ''];
  let totalErrors = 0;
  let totalWarnings = 0;
  for (const e of entries) {
    totalErrors += e.parsed.stats.findingErrors;
    totalWarnings += e.parsed.stats.findingWarnings;
  }
  lines.push(`- Files audited: ${entries.length}`);
  lines.push(`- Total errors: ${totalErrors}`);
  lines.push(`- Total warnings: ${totalWarnings}`, '');
  for (const e of entries) {
    lines.push(`## ${e.fileName} (${e.parsed.meta.format})`, '');
    lines.push(`- Entries: ${e.parsed.stats.rowCount} | Errors: ${e.parsed.stats.findingErrors} | Warnings: ${e.parsed.stats.findingWarnings}`, '');
    if (!e.parsed.findings.length) {
      lines.push('No static Dart analyzer or build_runner findings.', '');
    } else {
      lines.push('| Severity | Line | Rule | Target | Finding |');
      lines.push('| --- | ---: | --- | --- | --- |');
      for (const f of e.parsed.findings) {
        lines.push(`| ${f.severity.toUpperCase()} | ${f.line} | \`${f.rule}\` | \`${f.target}\` | ${f.message} |`);
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}

function buildDiffMarkdown(leftName, leftParsed, rightName, rightParsed) {
  const leftMap = new Map(leftParsed.rows.map((r) => [`${r.kind}:${r.name}:${r.value}`, r]));
  const rightMap = new Map(rightParsed.rows.map((r) => [`${r.kind}:${r.name}:${r.value}`, r]));
  const added = [];
  const removed = [];
  for (const [k, r] of rightMap.entries()) {
    if (!leftMap.has(k)) added.push(r);
  }
  for (const [k, r] of leftMap.entries()) {
    if (!rightMap.has(k)) removed.push(r);
  }
  const lines = [
    '# Dart Analysis & Build Config Diff',
    '',
    `- Baseline: \`${leftName}\` (${leftParsed.stats.rowCount} entries, ${leftParsed.findings.length} findings)`,
    `- Compare: \`${rightName}\` (${rightParsed.stats.rowCount} entries, ${rightParsed.findings.length} findings)`,
    `- Added: ${added.length} | Removed: ${removed.length}`,
    '',
  ];
  if (added.length) {
    lines.push('## Added', '');
    for (const r of added) lines.push(`- \`${r.kind}\` **${r.name}**: \`${r.value}\` (line ${r.line})`);
    lines.push('');
  }
  if (removed.length) {
    lines.push('## Removed', '');
    for (const r of removed) lines.push(`- \`${r.kind}\` **${r.name}**: \`${r.value}\` (line ${r.line})`);
    lines.push('');
  }
  return lines.join('\n');
}

function buildInventoryCsv(parsed) {
  const lines = ['line,kind,name,scope,security,value,risk'];
  for (const r of parsed.rows) {
    lines.push([r.line, r.kind, r.name, r.scope, r.security, r.value, r.risk].map(csvEscape).join(','));
  }
  return `${lines.join('\n')}\n`;
}

function buildInventoryMarkdown(parsed, fileName) {
  const lines = [
    `# Dart Rule Inventory: ${fileName}`,
    '',
    `- Format: ${parsed.meta.format}`,
    `- Entries: ${parsed.stats.rowCount} | Findings: ${parsed.findings.length}`,
    '',
    '| Line | Kind | Name | Scope | Value | Status |',
    '| ---: | --- | --- | --- | --- | --- |',
  ];
  for (const r of parsed.rows) {
    lines.push(`| ${r.line} | \`${r.kind}\` | \`${r.name}\` | \`${r.scope}\` | \`${r.value.replace(/\|/g, '\\|')}\` | ${r.risk} |`);
  }
  lines.push('');
  return lines.join('\n');
}

module.exports = {
  parseDartConfig,
  detectFormat,
  buildAuditMarkdown,
  buildDiffMarkdown,
  buildInventoryCsv,
  buildInventoryMarkdown,
};
