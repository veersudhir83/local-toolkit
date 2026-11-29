# 🧰 LocalKit

A zero-install, zero-dependency local productivity suite that runs entirely in your browser — no server, no account, no setup required.

> **Think of it as a developer's Swiss Army knife — just open `index.html` and start working.**

---

## Tools

| Tool | Status | Description |
|------|--------|-------------|
| ⚡ [API Client](#-api-client) | ✅ Ready | Send HTTP requests, inspect responses, manage collections |
| ✅ [Task Tracker](#-task-tracker) | ✅ Ready | Create tasks with dates, notes, and status tracking — all local |
| 📋 [JSON Formatter](#-json-formatter) | ✅ Ready | Paste, format, validate JSON — syntax highlight, tree view, diff mode |
| 🕐 [Cron Helper](#-cron-helper) | ✅ Ready | Build and explain cron expressions visually with next-run preview |
| 🔐 [Encoder / Decoder](#-encoder--decoder) | ✅ Ready | Base64, URL encoding, JWT decoder, hash generator |
| 📝 [Markdown Preview](#-markdown-preview) | ✅ Ready | Split-pane Markdown editor with HTML copy and export |
| 🏢 [Company Research](#-company-research) | ✅ Ready | Track and compare companies across 12 key parameters |
| 🧠 [AI Prompt Library](#-ai-prompt-library) | ✅ Ready | 100+ curated AI prompts for career, automation, and productivity |
| 📊 [Program Tracker](#-program-tracker) | ✅ Ready | Track health, timelines, risks, and weekly pulse across sub-projects |
| 🌳 [Family Tree](tools/family_tree.html) | ✅ Ready | Interactive offline family tree builder with JSON import/export ([sample](tools/family_tree.json)) |

---

## Getting Started

No installation. No build step. No dependencies.

```
1. Download or clone this repo
2. Open index.html in your browser
3. Pick a tool and start working
```

> **Tip:** If you encounter fetch errors when opening via `file://`, serve through a local HTTP server:
> ```bash
> npx serve .
> # or
> python -m http.server
> ```

---

## ⚡ API Client

A lightweight HTTP client — think Postman, but it's a single HTML file at [`tools/api-client.html`](tools/api-client.html).

### Features

#### Request Builder
- Select HTTP method: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, `HEAD`
- URL input with automatic `https://` fallback
- **Query Parameters** editor — key-value pairs appended to the URL
- **Headers** editor — custom request headers
- **Body** editor — supports:
  - `None` — no body
  - `JSON` — raw JSON with `Content-Type: application/json` auto-set
  - `Form` — URL-encoded form fields (`application/x-www-form-urlencoded`)
  - `Raw` — arbitrary text body

#### Response Viewer
- **Pretty** — syntax-highlighted, formatted JSON output
- **Raw** — plain unformatted response text
- **JSON** — interactive collapsible tree view
- **Headers** — response header key-value table
- Status code + status text, response time (ms), and response size display

#### Collections
- Create named collections to group related requests
- Save any request into a collection (method, URL, headers, params, body all stored)
- Load a saved request back into the builder with a single click
- Update (overwrite) an existing saved request in place
- Delete individual requests or entire collections
- Rename collections

#### Import / Export
- Export any collection as a downloadable `.json` file
- Import a `.json` file to restore or merge collections

### Usage

#### Sending a Request

1. Select an HTTP method from the dropdown
2. Enter a URL (e.g. `https://api.example.com/users`)
3. Optionally add **Params**, **Headers**, or a **Body**
4. Click **Send** (or press `Enter` in the URL field)
5. View the response in the **Pretty / Raw / JSON / Headers** tabs

#### Saving a Request

1. Select a collection from the **Save to collection** dropdown (or create one with `＋`)
2. Enter a name for the request
3. Click **Save as new**

To overwrite an existing saved request, load it from the sidebar first, make your changes, then click **Update**.

#### Managing Collections

| Action | How |
|--------|-----|
| Create collection | Click `＋` in the Collections sidebar header |
| Rename collection | Hover over a collection → click `✏` |
| Export collection | Hover over a collection → click `⬇` |
| Delete collection | Hover over a collection → click `✕` |
| Import collection | Click **⬆ Import Collection** at the bottom of the sidebar |

#### Collection File Format

Collections are stored in `localStorage` and exported/imported as `.json` files:

```json
{
  "collections": {
    "<uuid>": {
      "id": "<uuid>",
      "name": "My API",
      "createdAt": "2026-04-17T13:22:43.226Z",
      "requests": [
        {
          "id": "<uuid>",
          "name": "Get Users",
          "method": "GET",
          "url": "https://api.example.com/users",
          "headers": [{ "key": "Authorization", "value": "Bearer token" }],
          "params":  [{ "key": "page", "value": "1" }],
          "body": "",
          "bodyType": "none",
          "bodyForm": []
        }
      ]
    }
  }
}
```

A [`tools/api-sample.json`](tools/api-sample.json) export file is included for reference.

---

## ✅ Task Tracker

A local task management tool at [`tools/task-tracker.html`](tools/task-tracker.html). Create, edit, and track tasks with project grouping, status labels, mandatory due dates, and notes — all saved to `localStorage`.

### Features

- **Add / Edit / Delete** tasks via a clean modal form
- **Project sidebar** — left navigation panel listing all projects; click to filter tasks by project; create new projects with `＋`; delete projects with `✕` (tasks become unassigned)
- **Project select** — when adding or editing a task, select the project from a dropdown populated from the sidebar project list
- **Status labels** — Pending, In Progress, Done, Blocked (colour-coded badges)
- **Target date** — mandatory date picker, defaults to today; overdue tasks highlighted in red with a `⚠` prefix
- **Notes** — multi-line notes per task
- **Done tasks** — visually de-emphasised with strikethrough title
- **List view** — tabular rows with columns: Title · Project · Status · Due Date
- **Filter by status** — All / Pending / In Progress / Done / Blocked
- **Sort by** — Created (newest) · Due date (soonest) · Due date (latest) · Project (A→Z) · Title (A→Z)
- **Export** — download all tasks as a `.json` file (⬇ Export button in header)
- **Import** — load tasks from a `.json` file, merging with existing data (⬆ Import button in header)
- **Persistent** — tasks saved under `localkit_tasks`; projects saved under `localkit_projects`

### Layout

```
┌──────────────────────────────────────────────────────────┐
│  Header: ✅ Task Tracker          [⬇ Export] [⬆ Import]  │
├─────────────────┬────────────────────────────────────────┤
│  PROJECTS       │  Status ▾  Sort by ▾        N tasks    │
│  ─────────────  │  ＋ Add Task                            │
│  All Tasks      │  ──────────────────────────────────    │
│  Backend API    │  Title         Project  Status  Due     │
│  Sprint 5       │  Write tests   Backend  Pending Apr 25  │
│  ＋ New Project  │  Fix bug #42   Sprint5  In Prog Apr 20  │
└─────────────────┴────────────────────────────────────────┘
```

### Usage

1. Open `index.html` → click **Task Tracker**
2. Click `＋` in the **Projects** sidebar to create a project
3. Click **＋ Add Task** (or press `N`) to create a task
4. Fill in title (required), select a project from the dropdown, add notes, set status, and target date (required, defaults to today)
5. Click **Create Task** to save
6. Click any task row (or press `Enter` on a focused row) to edit or delete it
7. Click a project in the sidebar to filter tasks; click **All Tasks** to see everything
8. Use the **Status** filter and **Sort by** dropdown to further organise your view
9. Click **⬇ Export** to download all tasks as JSON; **⬆ Import** to load tasks from a file

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `N` | Open Add Task modal |
| `Enter` | Open edit modal for focused row |
| `Escape` | Close modal |

### Managing Projects

| Action | How |
|--------|-----|
| Create project | Click `＋` in the Projects sidebar header |
| Delete project | Hover over a project → click `✕` (tasks become unassigned) |
| Filter by project | Click any project name in the sidebar |
| Show all tasks | Click **All Tasks** at the top of the sidebar |

### Export / Import File Format

Tasks are exported as a `.json` file with the following schema:

```json
{
  "tasks": [
    {
      "id": "<uuid>",
      "title": "Write unit tests",
      "project": "Backend API",
      "notes": "Cover edge cases for the parser module.",
      "status": "in-progress",
      "targetDate": "2026-04-25",
      "createdAt": "2026-04-18T15:30:00.000Z"
    }
  ]
}
```

### Data Schema

Tasks are stored as a JSON array in `localStorage` under key `localkit_tasks`:

```json
[
  {
    "id": "<uuid>",
    "title": "Write unit tests",
    "project": "Backend API",
    "notes": "Cover edge cases for the parser module.",
    "status": "in-progress",
    "targetDate": "2026-04-25",
    "createdAt": "2026-04-18T15:30:00.000Z"
  }
]
```

---

## 📋 JSON Formatter

A JSON formatting and validation tool at [`tools/json-formatter.html`](tools/json-formatter.html).

### Features

- **Format** — pretty-print pasted JSON with configurable indentation
- **Minify** — strip whitespace to produce compact JSON
- **Validate** — instant error feedback with the exact parse failure message
- **Stats** — key count, depth, array length, and character count
- **Three output views:**
  - **Pretty** — syntax-highlighted formatted output
  - **Tree** — interactive collapsible node tree with expand/collapse all
  - **Raw** — unformatted text
- **Diff mode** — paste two JSON documents side-by-side and highlight the differences
- **Copy** — copy formatted output to clipboard

### Usage

1. Open `index.html` → click **JSON Formatter**
2. Paste JSON into the input area
3. Click **Format** (or press `Ctrl+Enter`) to validate and render output
4. Switch between **Pretty**, **Tree**, and **Raw** tabs to change the view
5. Click **Minify** to produce compact output
6. Use the **Diff** tab: paste version A and version B, then click **Diff** to compare

---

## 🕐 Cron Helper

A cron expression builder and explainer at [`tools/cron-helper.html`](tools/cron-helper.html).

### Features

- **Expression bar** — type or paste any 5-field cron expression
- **Visual field builder** — dedicated editors for minute, hour, day-of-month, month, and day-of-week; changes instantly update the expression
- **Plain-English explanation** — describes what the expression does in readable text
- **Presets** — one-click common schedules (every minute, hourly, daily, weekly, monthly, etc.)
- **Next-run preview** — shows the next N scheduled execution times with relative timestamps

### Usage

1. Open `index.html` → click **Cron Helper**
2. Type a cron expression in the expression bar, or use the visual field builder chips
3. Read the plain-English explanation below
4. Check the **Next runs** list to verify the schedule
5. Click a **Preset** to load a common schedule

---

## 🔐 Encoder / Decoder

An encoding and hashing toolkit at [`tools/encoder-decoder.html`](tools/encoder-decoder.html).

### Modes

| Mode | What it does |
|------|-------------|
| **Base64** | Encode text to Base64 or decode Base64 back to text |
| **URL** | Percent-encode a string or decode a percent-encoded URL |
| **JWT** | Paste a JWT token to decode and inspect its header, payload, and signature |
| **Hash** | Generate SHA-256, SHA-1, or MD5 hashes of any input text |

### Usage

1. Open `index.html` → click **Encoder / Decoder**
2. Select a mode tab: **Base64**, **URL**, **JWT**, or **Hash**
3. Paste or type input; output updates live
4. For JWT, the header and payload are decoded and displayed as formatted JSON
5. Click **Copy** to copy the output

---

## 📝 Markdown Preview

A split-pane Markdown editor at [`tools/markdown-preview.html`](tools/markdown-preview.html).

### Features

- **Live preview** — rendered output updates as you type
- **Markdown support** — headings, bold, italic, strikethrough, links, images, code blocks, fenced code, blockquotes, ordered and unordered lists, tables, and hard line breaks
- **Copy HTML** — copies the rendered HTML to the clipboard (`Ctrl+Shift+C`)
- **Export HTML** — downloads a standalone `.html` file of the rendered output (`Ctrl+Shift+E`)
- **Word wrap** toggle for long lines
- **Clear** — wipe the editor with one click
- **Light / dark theme** toggle

### Usage

1. Open `index.html` → click **Markdown Preview**
2. Type or paste Markdown in the left pane; the right pane renders live
3. Click **Copy HTML** to copy the rendered output or **Export HTML** to download it

---

## 🏢 Company Research

A company tracking and comparison tool at [`tools/company-research.html`](tools/company-research.html).

### Features

- **Add / Edit / Delete** company profiles via a modal form
- **12 tracked parameters** per company: name, about, industry, employee count, HQ location, founded year, revenue, website, operating locations, services offered, recent news, and notes
- **Card grid view** — each company shown as a card with key stats at a glance
- **Search** — filter cards by company name or industry in real time
- **Persistent** — all data saved to `localStorage` under key `researchCompanies`

### Usage

1. Open `index.html` → click **Company Research**
2. Click **Add Company** to open the form and fill in the fields you have
3. Click a card to edit or delete an existing company profile
4. Use the search box to filter by name or industry

---

## 🧠 AI Prompt Library

A curated prompt reference at [`tools/prompts.html`](tools/prompts.html).

### Features

- **100+ prompts** organised across 16 categories
- **Categories include:** Career Direction, Learning & Upskilling, Job Preparation, Interview Preparation, Salary & Negotiation, Leadership & Growth, Networking & Branding, Communication Skills, Work Automation, Daily Task Automation, Content & Social Media, High-Income Skills, Productivity & Focus, Program Management, DevOps & Technical, and more
- **Click to copy** — click any prompt to copy it to the clipboard
- **Search** — filter prompts by keyword

### Usage

1. Open `index.html` → click **AI Prompt Library**
2. Browse by category or use the search box to find prompts by topic
3. Click a prompt card to copy it, then paste it into your AI tool of choice

---

## 📊 Program Tracker

A multi-project program management dashboard at [`tools/program-tracker.html`](tools/program-tracker.html). Track the overall health of a program across multiple sub-projects, with views for focus areas, timelines, risks, and weekly pulse.

### Features

- **Project sidebar** — manage multiple projects; filter all views by project
- **Five dashboard tabs:**
  - **💊 Program Health** — overall RAG status per project with commentary
  - **🎯 Focus Areas** — key themes and priorities for the current period
  - **📅 Timeline** — activity-level milestone tracking with status and dates
  - **⚠ Risks** — risk register with likelihood, impact, and mitigation notes
  - **📊 Weekly Pulse** — week-by-week status updates; navigate between weeks
- **Add / Edit / Delete** entries in every section via modal forms
- **Import / Export** — load and save program data as a `.json` file
- **Persistent** — working copy saved to `localStorage`; can also load from a hosted JSON file

### Usage

1. Open `index.html` → click **Program Tracker**
2. Create a project using `＋` in the Projects sidebar
3. Navigate tabs to add health updates, focus areas, timeline activities, risks, and weekly pulse entries
4. Click **⬇ Export** to save a snapshot; **⬆ Import** to restore one

---

## Browser Compatibility

| Browser | Minimum Version |
|---------|----------------|
| Chrome  | 92+            |
| Firefox | 95+            |
| Edge    | 92+            |
| Safari  | 15.4+          |

> **CORS Notice:** The API Client uses the browser's native `fetch()` API. Cross-origin APIs must respond with appropriate CORS headers, or you'll need to use a CORS proxy.

---

## Architecture

LocalKit is a **collection of self-contained single-file HTML tools** served from a shared launcher:

```
index.html                    ← Tool launcher / hub
tools/
├── api-client.html           ← API Client
├── api-sample.json           ← Example collection export
├── task-tracker.html         ← Task Tracker
├── json-formatter.html       ← JSON Formatter
├── cron-helper.html          ← Cron Helper
├── encoder-decoder.html      ← Encoder / Decoder
├── markdown-preview.html     ← Markdown Preview
├── company-research.html     ← Company Research
├── prompts.html              ← AI Prompt Library
├── program-tracker.html      ← Program Tracker
├── family_tree.html          ← Family Tree
└── family_tree.json          ← Example family tree export
```

Each tool is fully self-contained:
```
tools/<tool>.html
├── <style>    All CSS — dark theme, layout, components
├── <body>     Application markup
└── <script>   All JavaScript — vanilla ES2020+, no frameworks
```

**Key technical choices:**

| Concern | Approach |
|---------|----------|
| HTTP requests (API Client) | `fetch()` API with `mode: 'cors'` |
| State management | Single `appState` object per tool, plain JS |
| Persistence | `localStorage` under namespaced keys |
| Syntax highlighting | Regex-based colorizer — zero CDN dependencies |
| JSON tree view | Recursive DOM builder with collapse/expand |
| Unique IDs | `crypto.randomUUID()` |
| Export | `Blob` + `URL.createObjectURL()` |
| Import | `FileReader` API |

---

## Known Limitations

- **CORS** — The browser will block requests to APIs that don't allow cross-origin requests. Use a CORS proxy or test against a CORS-enabled API.
- **`file://` protocol** — Some browsers restrict `fetch()` when opening HTML files directly from disk. Use a local HTTP server if you run into this.
- **No WebSocket or SSE** — Only standard HTTP request/response via `fetch()` is supported by the API Client.
- **Storage limit** — `localStorage` is capped at ~5 MB per origin, which is more than enough for all tool data.

---

## License

This project has no external runtime dependencies and ships as plain HTML files. Do whatever you want with it.