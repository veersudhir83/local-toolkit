# BudgetFlow for macOS (SwiftUI + WKWebView)

A lightweight native macOS wrapper exclusively for the **Budget Tracker** (`tools/budget-tracker/`), with **zero external dependencies** and full feature parity:

- All categories (including Clothing, Credit Card Bill, Home, Gift), payment methods, payer tracking, editing, filters, and dashboard widgets
- Persistent `localStorage` via a loopback-only `Network.framework` server (`127.0.0.1:48271` with automatic ephemeral fallback)
- Native **Transactions** (`⌘1`) / **Dashboard** (`⌘2`) segmented switcher in the toolbar
- Native JSON **Import** (`NSOpenPanel`) and **Export** (`NSSavePanel`) dialogs
- Native JavaScript `alert` / `confirm` / `prompt` dialogs
- Navigation shortcuts: Back (`⌘[`), Forward (`⌘]`), Reload (`⌘R`), Open in Default Browser (`⌘⇧O`)

## Requirements

- macOS 13+
- Apple Swift Command Line Tools (`swift --version`) — full Xcode is **not** required.

## Build & Run `.app` Bundle

```bash
chmod +x macos/build-app.sh
./macos/build-app.sh
open macos/dist/BudgetFlow.app
```

You can also drag `macos/dist/BudgetFlow.app` into `/Applications`.

## Dev Run (no bundling)

```bash
cd macos
swift run
```

When run directly via `swift run`, the app automatically serves `tools/budget-tracker/` from the repository root.
