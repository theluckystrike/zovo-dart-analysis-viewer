'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  parseDartConfig,
  detectFormat,
  buildAuditMarkdown,
  buildDiffMarkdown,
  buildInventoryCsv,
  buildInventoryMarkdown,
} = require('../src/dart');
const { DartConfigViewModel } = require('../src/view');
const { editorHtml, csp } = require('../src/html');

describe('Dart Analysis & Build View parser and model', () => {
  const sampleAnalysis = fs.readFileSync(path.join(__dirname, '..', 'samples', 'analysis_options.yaml'));
  const sampleBuild = fs.readFileSync(path.join(__dirname, '..', 'samples', 'build.yaml'));

  it('detects disabled strict modes, broad exclude, ignored errors and disabled safety lints in analysis_options.yaml', () => {
    const parsed = parseDartConfig(sampleAnalysis, 'analysis_options.yaml');
    assert.equal(parsed.meta.format, 'Dart Analysis Options (analysis_options.yaml)');
    assert.ok(parsed.stats.lintCount >= 3);
    assert.ok(parsed.findings.some((f) => f.rule === 'dart-strict-mode-disabled'));
    assert.ok(parsed.findings.some((f) => f.rule === 'dart-broad-exclude'));
    assert.ok(parsed.findings.some((f) => f.rule === 'dart-ignored-error'));
    assert.ok(parsed.findings.some((f) => f.rule === 'dart-safety-lint-disabled'));
  });

  it('detects broad generate_for glob in build.yaml and skip: true in dart_test.yaml', () => {
    const bParsed = parseDartConfig(sampleBuild, 'build.yaml');
    assert.equal(bParsed.meta.format, 'Dart build_runner Config (build.yaml)');
    assert.ok(bParsed.findings.some((f) => f.rule === 'dart-build-wildcard-glob'));

    const tParsed = parseDartConfig('timeout: 2x\nskip: true\n', 'dart_test.yaml');
    assert.equal(tParsed.meta.format, 'Dart Test Config (dart_test.yaml)');
    assert.ok(tParsed.findings.some((f) => f.rule === 'dart-test-skip-enabled'));
  });

  it('reports zero findings on strict analysis_options.yaml', () => {
    const clean = 'analyzer:\n  language:\n    strict-casts: true\nlinter:\n  rules:\n    - avoid_dynamic_calls\n';
    const parsed = parseDartConfig(clean, 'analysis_options.yaml');
    assert.equal(parsed.findings.length, 0);
    assert.equal(parsed.meta.posture, 'clean');
  });

  it('supports DartConfigViewModel filtering, pagination and detail', () => {
    const parsed = parseDartConfig(sampleAnalysis, 'analysis_options.yaml');
    const vm = new DartConfigViewModel(parsed, 'analysis_options.yaml', sampleAnalysis.length);
    assert.equal(vm.totalCount(), parsed.rows.length);
    const fCount = vm.setFilter({ kind: 'findings', text: '' });
    assert.ok(fCount >= 4);
    const rows = vm.rows(0, 10);
    assert.equal(rows.length, Math.min(10, fCount));
    const det = vm.detail(rows[0].index);
    assert.ok(det && det.attrs.length > 0);
  });

  it('builds Markdown audit, diff, CSV and Markdown inventory', () => {
    const p1 = parseDartConfig(sampleAnalysis, 'analysis_options.yaml');
    const p2 = parseDartConfig(sampleBuild, 'build.yaml');
    const audit = buildAuditMarkdown([{ fileName: 'analysis_options.yaml', parsed: p1 }]);
    assert.match(audit, /Dart Analysis & Build Hygiene Audit/);
    const diff = buildDiffMarkdown('analysis_options.yaml', p1, 'build.yaml', p2);
    assert.match(diff, /Dart Analysis & Build Config Diff/);
    const csv = buildInventoryCsv(p1);
    assert.match(csv, /^line,kind,name,scope,security,value,risk/m);
    const inv = buildInventoryMarkdown(p1, 'analysis_options.yaml');
    assert.match(inv, /Dart Rule Inventory/);
  });

  it('generates strict CSP HTML and detects formats', () => {
    const html = editorHtml({ cspSource: 'vscode-webview://x', script: 'v.js', styleUri: 'v.css', title: 'analysis_options.yaml' });
    assert.match(html, /default-src 'none'/);
    assert.match(csp('vscode-webview://x', 'abc'), /script-src 'nonce-abc'/);
    assert.equal(detectFormat('l10n.yaml'), 'Flutter l10n Config (l10n.yaml)');
  });
});
