# Dart Analysis & Build View for VS Code

Inspect `analysis_options.yaml`, `build.yaml`, `dart_test.yaml` and `l10n.yaml` files in VS Code with zero network calls. Dart and Flutter workspace configs often hide disabled strict type checks (`strict-casts: false`, `strict-inference: false`, `strict-raw-types: false`), ignored analyzer errors, broad `lib/**` excludes, disabled safety lints (`avoid_dynamic_calls`, `cancel_subscriptions`, `close_sinks`), unscoped `build_runner` globs and skipped test suites. This extension parses Dart analyzer and build configs locally in plain JavaScript with no cloud service and no Dart SDK subprocess.

![Dart Analysis & Build View showing parsed analyzer language modes, linter rules, build targets and static findings](https://github.com/theluckystrike/zovo-dart-analysis-viewer/raw/HEAD/images/screenshot.png)

## What it opens

- Dart analyzer configurations (`analysis_options.yaml`, `*analysis_options*.yaml`).
- Dart `build_runner` configurations (`build.yaml`).
- Dart test runner configurations (`dart_test.yaml`) and localization configs (`l10n.yaml`).

## The free part

- Summary bar: shows total entries, linter rules, analyzer or build targets, strict-mode posture and static findings.
- Entries table: lists every `analyzer`, `linter.rules`, `targets`, `builders`, `presets` and `tags` setting with line number, scope, kind and risk status.
- Linter Rules view: lists every enabled or disabled Dart lint rule and flags suppressed safety checks.
- Build & Test view: lists `build_runner` targets, builders, `generate_for` globs and `dart_test.yaml` timeout or skip directives.
- Security & Hygiene view: flags `strict-casts: false`, `strict-inference: false`, `strict-raw-types: false`, ignored analyzer errors, broad `lib/**` excludes, disabled safety lints (`avoid_dynamic_calls`, `cancel_subscriptions`, `close_sinks`), `build.yaml` wildcard `**` generation globs, `skip: true` in `dart_test.yaml` and hardcoded secrets.

## The Pro tools, with 1 free try

Pro adds the audit, diff and export steps: generate a Markdown Dart analyzer and build hygiene audit for one file or a folder, compare two Dart config files in Markdown, or export Markdown and CSV rule inventories locally. Your first try of each Pro tool is free. Zovo Pro is USD 19 once, and the team licence is USD 59.

## Why not plain text

Plain text editors do not highlight silent `analyzer.errors` suppressions, disabled strict-mode type checks or overly broad `build_runner` globs buried inside long YAML configs. A local viewer puts language modes, lint coverage, build targets and static findings on one screen without running `dart analyze`.

## More tools by Zovo

See full docs and install options at [vscode.zovo.one/extensions/zovo-dart-analysis-viewer/](https://vscode.zovo.one/extensions/zovo-dart-analysis-viewer/), browse Open VSX builds at [vscode.zovo.one/open-vsx/](https://vscode.zovo.one/open-vsx/), check enterprise offline deployment at [vscode.zovo.one/enterprise/](https://vscode.zovo.one/enterprise/), view all Zovo extensions at [vscode.zovo.one](https://vscode.zovo.one/), or check [Zovo Pro](https://vscode.zovo.one/pro/).

Related offline Zovo tools: [YAML Tree & Schema Inspector](https://open-vsx.org/extension/zovo/zovo-yaml-tree-inspector), [PowerShell & PSD1 Auditor](https://open-vsx.org/extension/zovo/zovo-powershell-script-auditor), [Shell & Bash Security Audit](https://open-vsx.org/extension/zovo/zovo-shell-security-auditor).
