<div align="center">

<img src="icon/app-icon.png" alt="Mermaid Designer" width="88" height="88" />

# Mermaid Designer · Visual Editor for Mermaid Diagrams

**Draw and edit diagrams, then export standard Mermaid code.**

Create architecture, flow, state, ER, class and sequence diagrams in the browser and turn them into renderable Mermaid text.

![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![Frontend only](https://img.shields.io/badge/stack-HTML%20%2B%20CSS%20%2B%20Vanilla%20JS-2f6fed)
![No build](https://img.shields.io/badge/build-none-informational)
![Diagram types](https://img.shields.io/badge/diagrams-9%20types-55a37b)
![Languages](https://img.shields.io/badge/i18n-7%20languages-c9a24a)

<sub><a href="README.md">中文</a> · <b>English</b></sub>

</div>

---

## What it is

Mermaid Designer is a visual diagram editor that runs entirely in the browser. You create boxes, connectors and lifelines on a canvas, and the app converts them into standard Mermaid syntax. You can also paste Mermaid code and reconstruct it as an editable diagram.

It addresses a few concrete problems:

- Changing one node in an AI-generated Mermaid diagram by hand often breaks indentation or connections.
- Writing Mermaid manually is fragile: brackets, quotes and indentation must all be correct.
- A design with several diagrams and multiple canvas pages is hard to keep organised across files.

## Features

| Capability | Details |
| --- | --- |
| Nine diagram types | Hierarchy, use case, framework, data flow, sequence, flowchart, state, entity relationship, class |
| Visual editing | Create shapes by click or context menu, drag ports to connect, double-click to edit text, right-click to create groups (sequence) or subgraphs/composite states/namespaces, double-click cells to edit ER fields and class attributes/methods, multi-select and drag as a group, undo/redo |
| Two-way Mermaid | Export the current page as Mermaid, or import Mermaid to replace the current page; when the diagram type does not match, switch to the matching type and import in one click |
| Multi-page project | Multiple canvas pages per diagram type; rename tabs by double-click, use the context menu, or drag to reorder |
| Project file | `.mdd` (JSON) stores the project name, every page and canvas view state |
| Saving | Browsers with the File System Access API can write directly to a chosen folder; the first save creates a project folder and `project-name.mdd` inside it; if subfolders cannot be created, the `.mdd` is saved directly in the chosen folder |
| Autosave | Every 5 minutes when a project file is linked and write permission is available; failures are reported without blocking editing |
| Local draft | Every edit is mirrored to a browser draft, so a refresh or accidental close can be recovered |
| Export | The whole project as per-type Markdown files; the current page as `.png`, `.svg`, `.html`, `.md`, or Mermaid code on the clipboard |
| Auto layout | One-click layout for hierarchy, use case, sequence, data flow, flowchart, state, ER and class diagrams; the framework canvas is free-form |
| Alignment and distribution | In framework diagrams, multi-selected nodes can be dragged together and aligned left/right/top/bottom, centered horizontally/vertically, or distributed with equal horizontal/vertical spacing |
| Appearance and language | Light/dark theme; seven UI languages: Chinese, English, Español, Deutsch, 日本語, Ελληνικά, Русский |
| AI Agent Skill | The help dialog saves a Superpowers-style skill plugin (router skill + 4 sub-skills): Mermaid format rules and checker, `.mdd` generation/append, reading and Mermaid export, validation/repair/relayout |
| Shortcuts | `Ctrl+S` save, `Ctrl+Shift+S` save as, `Ctrl+Z` / `Ctrl+Y` undo/redo, `Delete`, wheel to zoom; framework diagrams also support alignment/distribution shortcuts |

## Quick start

The project has no third-party runtime dependencies and no build step.

### Recommended: serve it locally

```bash
# Python 3
python -m http.server 8080

# or Node.js
npx serve .
```

Then open `http://localhost:8080`.

### Open `index.html` directly

You can also double-click `index.html`. Editing, drawing and export do not require a server, but folder access and clipboard reading may be restricted by the browser on `file://` pages. A local static server gives the complete behaviour.

> **Chrome or Edge is recommended.** Only browsers with the File System Access API can write directly to a selected folder. Firefox and Safari automatically fall back to downloading the `.mdd` file; choose that file again when opening the project.

## Five-minute tour

1. **Create a project** — open the top-left menu → New project → Blank project or From template, then enter a name.
2. **Choose a diagram type** — the switcher at the top moves between the nine types; each type has its own pages.
3. **Create shapes** — click an element in the toolbar, or right-click the empty canvas and choose an element. Hierarchy diagrams can also add child nodes.
4. **Connect shapes** — drag from a shape's edge handle to another shape. In a sequence diagram, dragging back to the same lifeline creates a self-call.
5. **Edit text** — double-click a shape or connector, type, and press Enter. ER entity fields and class attributes/methods are edited by double-clicking the corresponding cell.
6. **Tidy up** — `Delete` removes the selection. Auto layout is available for every type except framework diagrams. `Ctrl+Z` undoes changes.
7. **Manage pages** — use `+` at the bottom to add a page; double-click a tab to rename it, use its context menu to delete or move it, or drag tabs to reorder.
8. **Save** — press `Ctrl+S`. The first save asks for a folder and creates a project folder containing `project-name.mdd`; later saves write back to that file.
9. **Export** — top-left menu → Export project to .md, choose a target folder, and Markdown files are generated per diagram type.

## Windows portable EXE and installer

The repository includes a self-contained Electron packaging script that does not modify the application source:

```powershell
# First run: install dependencies, produce portable EXE + installer
.\package-windows.bat

# Later runs: reuse the dependencies already in .desktop-build
.\package-windows.bat

# Build only the portable EXE, without an installer
.\package-windows.bat -NoSetup

# Force a clean rebuild after dependency changes or a broken install
.\package-windows.bat -Clean

# Also build the Windows 7 compatible package (Electron 22, separate dependency and output folders)
.\package-windows.bat -Win7
```

Common options:

| Option | Purpose |
| --- | --- |
| `-Clean` | Delete the build / output folders of the selected variant and reinstall dependencies (reused by default) |
| `-NoSetup` | Skip installer generation and build only the portable EXE (old name `-SkipInstaller`) |
| `-Win7` | Build the Windows 7 / 8 / 8.1 compatible variant with Electron 22.3.27; dependencies and outputs go to `.desktop-build-win7`, `.desktop-dist-win7` and `releases\*-win7.exe`, leaving the mainline Electron 33 build untouched |
| `-ElectronMirror <url>` | Mirror for the Electron binary, default `https://npmmirror.com/mirrors/electron/`; pass `""` to use GitHub |
| `-Version 1.2.0` | Set the build version |
| `-Registry <url>` | Override the npm registry |
| `-WrapperOnly` | Generate the Electron wrapper only; do not install or build (old name `-PrepareOnly`) |

Rebuild the installer only (reuses the existing portable EXE, no repackaging and no dependency install):

```powershell
.\build-installer.bat
.\build-installer.bat -Win7   # reuse the .desktop-dist-win7 portable EXE and build the Win7 variant installer
```

This requires `.desktop-dist\MermaidDesigner-portable.exe` (or `.desktop-dist-win7\MermaidDesigner-portable-win7.exe` for the Win7 variant) to exist; otherwise the script asks you to run `package-windows.bat` first. The installer embeds that exact EXE, so rerun it after the portable build changes.

Outputs:

- Portable EXE: `.desktop-dist\MermaidDesigner-portable.exe` (Win7 variant: `.desktop-dist-win7\MermaidDesigner-portable-win7.exe`)
- Installer: `releases\MermaidDesigner-Setup-<version>.exe` (Win7 variant: `releases\MermaidDesigner-Setup-<version>-win7.exe`)

System requirements: the mainline build targets Windows 10 and later (Electron 33, Chromium 130); the Win7 variant targets 64-bit Windows 7 SP1 / 8 / 8.1 (Electron 22, Chromium 108) and requires the usual system updates such as SHA-2 code signing support. Electron 22 no longer receives security updates, so use the variant only when older systems are mandatory.

The installer lets the user choose an install location, creates a `mermaid-digram-designer` directory there (Win7 variant: `mermaid-digram-designer-win7`, application EXE `MermaidDesigner-Win7.exe`), and copies or replaces only the application EXE. The desktop shortcut is selected by default and can be cleared on the “Select Components” page. The two variants install side by side independently.

The desktop wrapper enables file open/save, directory write, clipboard and download permissions at the packaging layer. Page exports (`.png` / `.svg` / `.html` / `.md`) and “Download project file (.mdd)” open a native save dialog so the user picks the destination. `.desktop-build`, `.desktop-build-win7`, `.desktop-dist`, `.desktop-dist-win7` and `releases` are build artifacts and are ignored by Git.

The desktop build can open `.mdd` files directly: main menu → “Associate .mdd files with this app…” writes the association to the current user registry (HKCU, no admin rights needed), after which double-clicking a file or choosing this app in “Open with” works. Dropping a single `.mdd` onto the EXE or a shortcut also opens it. If the current project has unsaved changes, the same confirmation dialog appears. Re-run the menu item when the EXE moves to a new path.

`build-installer.bat` also accepts `-Version`, `-PortableExe`, `-OutputDir` and `-Win7`, for a different source or output location:

```powershell
.\build-installer.bat 1.1.0 -PortableExe D:\build\MermaidDesigner-portable.exe
```

Build requirements: Windows, Node.js 18+ and npm. The first build downloads dependencies; the Electron binary is fetched from `https://npmmirror.com/mirrors/electron/` by default, and `-ElectronMirror ""` switches back to GitHub. Outputs are unsigned, so Windows SmartScreen may warn about an unknown publisher.

## Export layout

Export project to .md produces a tree based on the current project, for example:

```
order-service/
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

Pages of the other types (flowchart, state, ER and class diagrams) are exported under their own type folders, e.g. `Flowchart/Order flow.md`, `State/Order states.md`, `Entity relationship/Order model.md`, `Class/Domain model.md`.

Export folders and default page names follow the current UI language; manually renamed pages keep their names. The `.mdd` project file is created by Save project and is not part of the `.md` export.

Each project-export `.md` contains an H1 line with `project / diagram type / page name`, followed by the page's mermaid code block. Exporting a single page as .md writes only the code block, without a heading.

## Importing Mermaid

Menu → Import Mermaid into page… Paste the code, or click Fill from clipboard. Confirming **replaces the current page**.

- Fenced Markdown blocks (```` ```mermaid ````) are accepted; `%%{init}%%`, frontmatter and `%%` comments are ignored.
- The import validates the diagram type: if the code does not match the current page, the dialog reports the detected type and offers a one-click **Switch to the matching type and import** action (if the current page of the target type is not empty, a new page is created before importing).
- Flowchart, state, ER and class diagram imports keep all elements and structure (subgraphs/composite states/namespaces, notes, start/end/choice/fork/join nodes, fields and attributes/methods, relationship cardinalities and multiplicities) as well as `classDef` / `class` / `:::` / `style` / `linkStyle` / `click` / `link` style and link declarations.
- Automatic clipboard reading requires browser permission. If it is unavailable, press `Ctrl+V` in the input field; import still works.

Example: import this into a hierarchy page.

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

## AI Agent Skill

The app bundles a Superpowers-style plugin (`agent-skill/`) for AI agents: one router skill plus four sub-skills that emit Mermaid in this editor's import format and can also generate, read, validate and repair `.mdd` project files (multiple diagram types, multiple pages, native canvas state and automatic layout).

- **Get it** — click **Help** in the top bar → **Save Skill package to folder**, then choose a target folder; it is saved as `mermaid-designer/` (with `.trae-plugin/plugin.json`, `skills/`, `lib/`, `references/`, `README.md`).
- **Contents**:
  - `skills/using-mermaid-designer/`: router skill that dispatches to sub-skills;
  - `mermaid-diagram-format`: format rules for all nine diagram types plus `scripts/check.mjs`;
  - `mdd-project-builder`: `scripts/build-mdd.mjs` compiles Mermaid or a multi-page spec into `.mdd` using the editor's own parser and auto-layout engine, with merge and add-page modes;
  - `mdd-project-reader`: `scripts/read-mdd.mjs` prints readable summaries, structured JSON, or per-page Mermaid;
  - `mdd-project-doctor`: `scripts/doctor.mjs` validates `.mdd` structure, applies deterministic repairs, and re-runs auto layout by diagram type.
- **Install** — copy the whole `mermaid-designer/` folder into your agent's plugins folder (e.g. `~/.trae-cn/plugins/`); for single-skill environments keep the full tree and load `skills/using-mermaid-designer/SKILL.md`.
- **Maintain** — after editing `agent-skill/` or the core scripts under `js/`, run `node agent-skill/gen-pack.mjs` to refresh the engine copies in `agent-skill/lib/engine/` and regenerate the embedded `js/skill-pack.js`.

Common commands (run from the repository root):

```bash
node agent-skill/skills/mermaid-diagram-format/scripts/check.mjs diagram.md
node agent-skill/skills/mdd-project-builder/scripts/build-mdd.mjs --help
node agent-skill/skills/mdd-project-reader/scripts/read-mdd.mjs final-harness.mdd --brief
node agent-skill/skills/mdd-project-doctor/scripts/doctor.mjs final-harness.mdd
```

## Diagram types and export format

| Diagram | Elements | Connectors | Mermaid output |
| --- | --- | --- | --- |
| Hierarchy | Node | Hierarchy link | `flowchart TD` |
| Use case | Actor, use case, system boundary | Association, include, extend, generalization | `flowchart LR`; boundaries are canvas-only |
| Framework | Layer, child layer, module | Call, data flow | `flowchart TB` with nested `subgraph` (layer/child-layer hierarchy) |
| Data flow | External entity, process, data store | Data flow | `flowchart LR` |
| Sequence | Lifeline, message, group, divider, note, stage frame | Sync/async message, self-call | `sequenceDiagram` (`loop` / `alt` / `par` / `opt`) |
| Flowchart | Subgraph, process, decision, start/end, input/output, database, document, subroutine, circle, hexagon, manual operation | Flow, line, dotted, thick, invisible; straight/elbow/curve routing, labels, arrow and dash styles | `flowchart TD/LR/RL/BT` with `subgraph` |
| State | Composite state, start, end, state, choice, fork, join, note | Transition; `--` concurrency, left/right/multi-line notes, direction | `stateDiagram-v2` |
| Entity relationship | Group, entity (editable field name, type, PK/FK/UK, comment) | Relationship with cardinality at both ends (exactly one, zero or one, one or more, zero or more), label, dashed | `erDiagram` |
| Class | Namespace, class (attributes, methods, `<<interface>>` / `<<abstract>>` annotation, generics), note | Inheritance, realization, composition, aggregation, association, bidirectional association, link, dependency, dashed link, bidirectional inheritance; start/end multiplicity | `classDiagram` |

Both import and export preserve `classDef` / `class` / `:::` / `style` / `linkStyle` / `click` / `link` style and link declarations (internal canvas layout properties such as `layout` are excluded).

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Save / save as | `Ctrl+S` / `Ctrl+Shift+S` |
| Undo / redo | `Ctrl+Z` / `Ctrl+Y` (`Ctrl+Shift+Z` also redoes) |
| Delete selection | `Delete` |
| Edit selected shape | `Enter`, or double-click |
| Framework align left/right/top/bottom | `Ctrl+←` / `Ctrl+→` / `Ctrl+↑` / `Ctrl+↓` |
| Framework center horizontally/vertically | `Ctrl+H` / `Ctrl+V` |
| Framework equal horizontal/vertical spacing | `Ctrl+Shift+H` / `Ctrl+Shift+V` |
| Zoom canvas | Mouse wheel |
| Pan canvas | Hold Space and drag, or drag with the middle mouse button |
| Clear selection / close menu or dialog | `Esc` |
| Paste Mermaid code | `Ctrl+V` inside the import dialog |

## Project layout

```
mermaid-digram-designer/
├── index.html            # app shell, top bar, toolbar and canvas container
├── css/
│   └── app.css           # styles, theme variables and responsive rules
├── icon/                 # app icon: app-icon.png (page and README), app-icon.ico (exe and installer icon)
├── agent-skill/          # AI Agent Skill plugin: router skill + 4 sub-skills, .trae-plugin/plugin.json, lib/ (shared library & engine copies), references/mdd-schema.md, gen-pack.mjs
├── js/
│   ├── app.js            # menus, tabs, zoom, selection, import/export
│   ├── render.js         # SVG rendering layer
│   ├── chart-*.js        # per-type model, default content, rendering and serialization
│   ├── mermaid.js        # Mermaid parser and generator
│   ├── project.js        # project model, .mdd I/O, folder writes and drafts
│   ├── skill-pack.js     # embedded Skill package content (generated by agent-skill/gen-pack.mjs)
│   ├── i18n.js           # i18n runtime
│   ├── locales/          # en / es / de / ja / el / ru dictionaries (Chinese source strings live in code)
│   └── util.js           # DOM/SVG helpers, geometry, downloads and theme helpers
├── package-windows.bat   # packaging entry point: portable EXE + installer
├── package-windows.ps1   # packaging implementation: Electron wrapper, dependencies, electron-builder
├── build-installer.bat   # rebuild the installer only, reusing the portable EXE
└── build-installer.ps1   # NSIS installer implementation
```

The project deliberately uses no framework and no bundler. Diagram types are registered in `TYPES` in `js/project.js` and in the type order in `js/app.js`; a new type must implement the same interface as the existing `chart-*.js` files.

## Browsers and permissions

| Browser | Editing and export | Direct folder writes |
| --- | --- | --- |
| Chrome / Edge 86+ | Yes | Yes |
| Other Chromium browsers | Yes | Depends on the engine version |
| Firefox | Yes | No; saves by downloading the `.mdd` |
| Safari | Yes | No; saves by downloading the `.mdd` |

The browser may request permission when you:

- choose a folder or open a project file for the first time;
- write to the chosen folder for the first time;
- read the clipboard while importing Mermaid (if it fails, use `Ctrl+V`).

Autosave only runs when a project file is already linked and write permission is valid. It does not trigger extra permission prompts; if permission has expired, automatic writing is skipped and the local draft remains.

## Known limitations

- Only the nine diagram types above are supported. `gantt`, `mindmap`, `gitGraph`, `pie`, `journey` and similar types are rejected with an explanatory message.
- Sequence groups support `loop`, `alt`, `par` and `opt`; other nesting types such as `critical` and `break` are not supported.
- Flowchart import supports common `flowchart` node shapes, chained links, `&` grouping, links with IDs, nested subgraphs and the `@{ shape: ... }` syntax; unusual labels with special characters are normalized to quoted equivalents.
- State concurrency regions (`--`) are shown as side-by-side partitions; ER fields and class attributes/methods are edited in cells by double-clicking or pressing `Enter`; nested containers cannot be collapsed.
- Direct folder writes require a Chromium-based browser; other browsers fall back to downloads.
- Framework diagrams are free-form and do not provide auto layout; auto layout in the other diagram types preserves structure, not aesthetics.
- Clipboard reading depends on the browser and on whether the page is served from `file://` or `http(s)`.

## Feedback and translations

- Open an issue for bugs or suggestions, ideally with reproduction steps.
- UI strings live in `js/locales/`; Chinese source strings are in the code. Missing entries fall back to English.

## Third-party references

There are no third-party runtime dependencies, CDN assets, external fonts or analytics. These standards, APIs and tools are relevant to the implementation:

- **Mermaid** — the syntax target for parsing and generation.
- **File System Access API, IndexedDB and SVG** — local file writes, project handle storage and draft recovery, canvas rendering and PNG export.
- **Shields.io** — the badges at the top of this README.

## License

This project is released under the MIT License. See [LICENSE](LICENSE) for the full text.

---

<sub>UI languages, shortcuts and save behaviour follow the current implementation.</sub>
