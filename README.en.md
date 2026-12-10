<div align="center">

# Mermaid Designer · Visual Editor for Mermaid Diagrams

**Draw it by hand. Ship Mermaid code your repo can track.**

Turn the architecture diagram an AI handed you into one you can actually edit, review, and commit.

![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![Frontend only](https://img.shields.io/badge/stack-HTML%20%2B%20CSS%20%2B%20Vanilla%20JS-2f6fed)
![No build](https://img.shields.io/badge/build-none-informational)
![Diagram types](https://img.shields.io/badge/diagrams-5%20types-55a37b)
![Languages](https://img.shields.io/badge/i18n-7%20languages-c9a24a)
![Offline ready](https://img.shields.io/badge/offline-ready-8a6fd4)

<sub><a href="README.md">中文</a> · <b>English</b></sub>

</div>

---

## What is this

Mermaid Designer is a visual diagram editor that runs **entirely in your browser**. Drag boxes, connectors and lifelines onto the canvas and it translates them into standard Mermaid syntax. Paste Mermaid code back in and it reconstructs an editable diagram.

It solves one very specific kind of pain:

- You ask an AI for an architecture diagram and get back `flowchart TD`. Renaming one node now means re-laying out the entire graph, so you give up.
- Hand-writing Mermaid means syntax, indentation, brackets and quotes — one typo and GitHub renders an empty box.
- Diagrams are scattered across five documents. Nobody in review knows which one is current.

So the design goal fits in one sentence: **draw fast, edit freely, keep it in Git.**

## Why it's worth a try

- **Two-way conversion, not a screenshot tool.** The canvas is the source of truth and Mermaid is just the export format. Import works too, so an AI-generated diagram stays editable.
- **A project, not a single picture.** One `.mdd` project holds five diagram types with multiple canvas pages each, complete with tabs, auto-layout, undo/redo and unsaved markers — closer to an IDE than a drawing toy.
- **Nothing gets uploaded.** Pure static frontend: no backend, no analytics, no sign-in. File access goes through browser APIs, so your data stays on your own disk.
- **No install, no build.** No `npm install`, no bundler output. Clone it and double-click `index.html`, or drop it on GitHub Pages.

<!--
Screenshot suggestion (uncomment once the image is committed):

<div align="center">
  <img src="docs/screenshot-canvas.png" alt="Mermaid Designer editing interface" width="880">
  <br>
  <sub>Toolbar on top, canvas in the middle, page tabs and status bar at the bottom</sub>
</div>
-->

## Features

| Capability | Details |
| --- | --- |
| Five diagram types | Hierarchy, use case, sequence, data flow, framework — enough for everyday architecture and design work |
| Visual editing | Drag to create, double-click to edit text, drag port dots to connect, drag-select to group, undo/redo |
| Two-way Mermaid | Export `.md` in one click; import existing Mermaid onto the canvas and keep editing |
| Multi-page projects | Any number of canvas pages per diagram type; rename tabs, drag to reorder, move left or right |
| Project file | `.mdd` (JSON) stores every page and view state — safe to commit to a repo |
| Export | Whole project as a clean `.md` tree; a single page as PNG, `.md`, or Mermaid code on the clipboard |
| Autosave | Writes straight to disk via the File System Access API where available; auto-saves every 5 minutes once a file is linked, and mirrors every edit to a browser draft that survives a refresh or an accidental close |
| Auto layout | One-click re-layout for all five types: hierarchy by level, the others by their own rules |
| Look and language | Light/dark theme; UI available in Chinese, English, Español, Deutsch, 日本語, Ελληνικά and Русский |
| Shortcuts | `Ctrl+S` save, `Ctrl+Shift+S` save as, `Ctrl+Z` / `Ctrl+Y` undo/redo, `Delete`, wheel to zoom |

## Quick start

### Option 1: open it locally

```bash
git clone https://github.com/<your-name>/mermaid-digram-designer.git
cd mermaid-digram-designer
```

Then double-click `index.html`. No dependencies, no build step.

### Option 2: serve it statically (recommended)

```bash
# Python 3
python -m http.server 8080
# or Node.js
npx serve .
```

Open `http://localhost:8080`.

> **Chrome or Edge recommended.** Only browsers with the File System Access API can pick a folder and write to it directly; Firefox and Safari fall back to downloading the project file. Nothing breaks — saving just takes one extra step.

### Option 3: publish it online

It's a static site, so GitHub Pages works out of the box:

1. Repository **Settings → Pages**;
2. Under Source choose `Deploy from a branch`, branch `main`, folder `/ (root)`;
3. Wait a moment, then visit `https://<your-name>.github.io/mermaid-digram-designer/`.

## Five-minute tour

1. **Create a project** — click "Create blank project", or "Create from template" to see a finished example. Give it a name, e.g. `order-service`.
2. **Pick a diagram type** — the switcher in the top bar moves between the five types; each type has its own canvas pages.
3. **Place shapes** — the tools on the left of the toolbar are the elements available for the current type. Click one to drop it on the canvas, or right-click empty canvas for a menu. Hierarchy diagrams also offer "Add child node".
4. **Connect** — hover a shape to reveal its port dots, then drag from one shape to another. Dragging back to the same lifeline creates a self-call (sequence); dragging into empty space keeps creating.
5. **Edit text** — double-click a shape or connector to edit it; Enter confirms.
6. **Tidy up** — `Delete` removes the selection, "Auto layout" re-flows the current diagram type, `Ctrl+Z` undoes your regrets.
7. **Pages** — `+` at the bottom adds a canvas page; double-click a tab to rename it, right-click to delete or move it.
8. **Save** — `Ctrl+S` asks for a folder the first time and creates a "project name" folder containing a "project name.mdd". Later saves write silently.
9. **Export** — top-left menu → "Export project to .md". One `.md` per canvas page, folders grouped by diagram type, ready for `git add`.

### Export layout

```
order-service/
├── order-service.mdd                # project file — commit it
├── Hierarchy/
│   ├── System layers.md
│   └── Service dependencies.md
├── Sequence/
│   └── Place order.md
├── Use case/
│   └── User center.md
├── Data flow/
│   └── Order data flow.md
└── Framework/
    └── Platform architecture.md
```

Folder and file names follow the current UI language; the tree above is what the English UI produces.

Each `.md` is an H1 title plus one mermaid code block, which GitHub, GitLab, Typora, Obsidian and VS Code all render out of the box.

### Importing existing Mermaid

Menu → "Import Mermaid into current page…", paste the code (or click "Fill from clipboard"). Confirming **replaces the current page**. The import validates the diagram type: keywords in the code must match the current page type, or it fails and tells you why (pasting `flowchart TD` into a sequence page, for instance). Fenced Markdown blocks are accepted as well.

Paste this into a **hierarchy** page:

```mermaid
flowchart TD
  n1["Client"]
  n2["API gateway"]
  n3["Order service"]
  n4["Inventory service"]
  n1 --> n2
  n2 -->|place order| n3
  n3 -->|reserve stock| n4
```

It becomes a hierarchy diagram you can keep dragging around.

## Diagram types and Mermaid output

| Diagram | Elements | Connectors | Exported Mermaid |
| --- | --- | --- | --- |
| Hierarchy | Node | Parent/child | `flowchart TD` |
| Use case | Actor, use case, system boundary | Association, include, extend, generalization | `flowchart LR`; actors `([...])`, use cases `((...))`, boundary is canvas-only |
| Sequence | Lifeline, message, group, divider | Sync/async message, self-call | `sequenceDiagram` (`loop` / `alt` / `par`) |
| Data flow | External entity, process, data store | Data flow | `flowchart LR`; process `((...))`, store `[(...)]` |
| Framework | Layer, module | Call, data flow | `flowchart TB` with one subgraph per layer |

## Working with AI

This is where it earns its keep: **the AI drafts, you finish.**

```mermaid
flowchart LR
  A["Requirements / code"] --> B["AI writes Mermaid"]
  B --> C["Paste into Mermaid Designer"]
  C --> D["Drag to fix layout and wording"]
  D --> E["Export .md and commit"]
  E --> F["PR review / GitHub renders it"]
  F --> A
```

An AI is bad at making a layout look good, and you shouldn't spend half an hour fixing indentation. Let each side do what it's good at: the model supplies structure and wording, the designer handles layout and consistency, Git handles versions.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Save / save as | `Ctrl+S` / `Ctrl+Shift+S` |
| Undo / redo | `Ctrl+Z` / `Ctrl+Y` (or `Ctrl+Shift+Z`) |
| Delete selection | `Delete` |
| Edit selected shape | `Enter`, or double-click |
| Zoom canvas | Mouse wheel |
| Pan canvas | Hold space and drag, or drag with the middle mouse button |
| Clear selection / close overlay | `Esc` |
| Paste Mermaid code | `Ctrl+V` inside the import dialog |

## Project layout

```
mermaid-digram-designer/
├── index.html            # app shell, toolbar and canvas container
├── css/
│   └── app.css           # all styles and theme variables
└── js/
    ├── app.js            # main logic: menus, tabs, zoom, selection, import/export
    ├── render.js         # SVG rendering layer: shapes, connectors, ports, labels
    ├── chart-*.js        # per-type model, default template, auto layout and serialization
    ├── mermaid.js        # Mermaid codec: parser and generator
    ├── project.js        # project model, .mdd I/O, direct-to-disk writes, draft persistence
    ├── i18n.js           # i18n runtime (fallback: current locale → English → Chinese)
    ├── locales/          # de / el / en / es / ja / ru dictionaries
    └── util.js           # DOM/SVG helpers, geometry, downloads, theme palette
```

The architecture is deliberately plain: no framework, no state-management library, no bundler. Every `chart-*.js` implements the same interface (`nodeKinds` / `edgeKinds` / `createDefault` / `autoLayout` / `mermaid`), so adding a diagram type means adding one file that honors that contract.

## Browser support

| Browser | Editing and export | Direct-to-disk save |
| --- | --- | --- |
| Chrome / Edge 86+ | ✅ | ✅ |
| Other Chromium browsers | ✅ | Depends on the engine version |
| Firefox | ✅ | ❌ falls back to downloading the `.mdd` |
| Safari | ✅ | ❌ falls back to downloading the `.mdd` |

Without direct write access, saving downloads the project file and opening it asks you to pick the file again. The workflow still holds together.

## Open-source credits

This project has **no third-party runtime dependencies** — no CDN, no external fonts, no analytics. All of it is plain HTML, CSS, JavaScript and SVG. It still wouldn't exist without these open-source projects and open standards, so thanks go to:

- **[Mermaid](https://github.com/mermaid-js/mermaid)** — the syntax target and the reason this tool makes sense. Without Mermaid turning "describe a diagram in text" into a de facto standard, there would be nothing to build. Generated code follows the official syntax and renders in GitHub, GitLab, Obsidian, Typora and other mainstream Mermaid renderers.
- **[Mermaid Live Editor](https://github.com/mermaid-js/mermaid-live-editor)** — an important reference for the "code is the diagram" interaction model.
- **[Shields.io](https://shields.io/)** — powers the badges at the top of this README.
- **[File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API)** and **[IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)** — what lets a pure frontend app read and write local project files and restore drafts across sessions without a backend.
- **[SVG](https://www.w3.org/TR/SVG2/)** and MDN Web Docs — the foundation for the canvas, connectors, arrow markers and PNG export.
- **Everyone who contributed dictionary entries or filed issues** — the seven UI languages have been contributed and proofread by the community, and more are welcome.

If you believe some part of this implementation borrows from your project without credit, open an issue and I'll add it.

## Known limitations

- Only the five diagram types above. `classDiagram`, `stateDiagram`, `erDiagram`, `gantt`, `mindmap` and friends are rejected at import with a clear message.
- Sequence groups cover `loop`, `alt` and `par`; `critical`, `break` and similar nesting aren't supported yet.
- Direct-to-disk saving needs a Chromium-based browser; everything else downloads the file instead.
- The canvas is free-form: auto layout guarantees structure, not beauty.

## Contributing

- Bugs and ideas: open an issue, ideally with reproduction steps and the Mermaid snippet that triggers the problem.
- Code: fork → branch → change → PR. Please keep the existing style (vanilla JS, IIFE modules, no build). New diagram types should implement the shared `chart-*` interface.
- Translations: add or complete a dictionary under `js/locales/`; missing keys fall back to English automatically.

## License

The repository doesn't ship a `LICENSE` file yet. Before publishing, pick a license (MIT or Apache-2.0, for example) and add it to the repo; until then, please contact the author before redistributing or using it commercially.

---

<div align="center">
<sub>If this tool saved you some layout time, a ⭐ star is appreciated.</sub>
</div>
