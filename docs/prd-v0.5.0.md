# Product Requirement Document (PRD) — Odyssey v0.5.0
**Author**: Terminal Tools Initiative  
**Version**: 0.5.0  
**Status**: Proposal (UX Upgrade integration)  

---

## 1. Executive Summary & Core Concept

**Odyssey** is a lightweight, full-screen Terminal User Interface (TUI) directory navigator. It acts as an interactive, highly visual replacement for the native shell `cd` command. 

Odyssey does not support file editing, viewing, creation, or deletion. Instead, it is strictly optimized for **spatial exploration and rapid shell teleportation**.

Version 0.5.0 introduces a major visual and interaction design overhaul, shifting from a simple single-column viewport to a **3-column spatial layout** featuring **project-aware theme tinting** and an **instant search HUD overlay**, all while retaining its `< 5ms` startup profile.

---

## 2. Objectives & Design Principles

*   **Spatial Grounding**: Users should never feel lost. By displaying parent context on the left and child contents/metadata on the right, the workspace has a physical presence.
*   **Minimalist Efficiency**: Provide maximum visual density without distracting elements.
*   **Curated Aesthetics**: Terminal applications should look premium. Instead of raw primary ANSI colors, Odyssey leverages a modern design system using Truecolor escape sequences.
*   **Language Awareness**: Adjust the TUI workspace style dynamically based on the project type, reinforcing context.

---

## 3. Visual & UX Specifications

### 3.1 Curated Color Palette (Truecolor)
Modern terminals support 24-bit Truecolor (`RGB` ANSI escapes). Odyssey uses a custom **"Obsidian Ice"** palette as its foundation, with adaptive highlight accents based on the project structure.

| Color Name | Hex Code | Terminal Use |
| :--- | :--- | :--- |
| **Slate Dark** | `#0B0F19` | Default background / backdrop tint |
| **Bright Ivory** | `#F8FAFC` | Selected item text and header text |
| **Muted Slate** | `#475569` | Unselected files, vertical dividers, borders, key labels |
| **Frost Blue** | `#38BDF8` | Default directories and folder paths |
| **Warp Indigo** | `#818CF8` | Header brand block and active navigation breadcrumbs |

### 3.2 Project-Aware Accent Tinting
To establish visual cohesion with the active project, the header accent color shifts dynamically depending on detected workspace markers:

*   **Rust Workspace** (`Cargo.toml` detected) $\rightarrow$ Accent shifts to **Rust Orange** (`#F97316`)
*   **Web/JS Workspace** (`package.json` detected) $\rightarrow$ Accent shifts to **TypeScript Blue** (`#3B82F6`)
*   **Go Workspace** (`go.mod` detected) $\rightarrow$ Accent shifts to **Go Cyan** (`#06B6D4`)
*   **Python Workspace** (`requirements.txt`/`pyproject.toml` detected) $\rightarrow$ Accent shifts to **Python Gold** (`#FBBF24`)
*   **Fallback** $\rightarrow$ Remains **Frost Blue** / **Warp Indigo**

---

## 4. UI Layout & ASCII Wireframes

### 4.1 Default 3-Column Navigation Grid
When launched, Odyssey occupies the full terminal frame, divided vertically into three panels.

```
┌─ ODYSSEY ─────────────────────────────────────────────── ~/projects/odyssey ─┐
│                                                                             │
│   PARENTS           CURRENT CONTENTS (12 items)       PREVIEW: src/         │
│  ├─ arisbartee/    ├─ ..                             ├─ cli/                │
│  └─ projects/      ├─ cli/                           ├─ fs/                 │
│                    ├─ fs/                            ├─ shell/              │
│                    ▸ src/                            ├─ tui/                │
│                    ├─ tests/                         ├─ main.ts             │
│                    ├─ README.md                      └─ types.ts            │
│                    ├─ package.json                                          │
│                    ├─ bun.lock                                              │
│                    ├─ prd.md                                                │
│                    └─ biome.json                                            │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│  ↑↓ Navigate  │  ← Parent  │  → Open  │  ↵ Select  │  / Search  │  Esc/q Quit   │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Search HUD Overlay
Pressing `/` launches a floating central modal box for real-time fuzzy filtering of items in the current directory.

```
┌─ ODYSSEY ─────────────────────────────────────────────── ~/projects/odyssey ─┐
│                                                                             │
│   PARENTS           CURRENT CONTENTS (12 items)       PREVIEW: src/         │
│  ├─ arisbartee/    ┌─────────────────────────────────┐                      │
│  └─ projects/      │ SEARCH: package                 │                      │
│                    ├─────────────────────────────────┤                      │
│                    │ ▸ package.json                  │                      │
│                    │   package-lock.json             │                      │
│                    │                                 │                      │
│                    └─────────────────────────────────┘                      │
│                                                                             │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│  ↑↓ Navigate  │  ← Parent  │  → Open  │  ↵ Select  │  / Search  │  Esc/q Quit   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Interaction Model & Control Mapping

### 5.1 Keyboard Bindings
| Key Input | Command | Action |
| :--- | :--- | :--- |
| `Up / Down` | `MOVE_CURSOR` | Move selection highlight vertically in the current listing. |
| `Left Arrow` | `NAVIGATE_UP` | Return to the parent folder. Auto-highlights the folder just exited. |
| `Right Arrow` | `NAVIGATE_IN` | Enter the highlighted subdirectory. |
| `Enter` | `CONFIRM` | Save selection, exit, and mutate parent shell working directory. |
| `/` | `TOGGLE_SEARCH` | Open or close the floating Search HUD overlay. |
| `Esc / q` | `ABORT` | Close the navigator instantly with no change to the parent shell. |

### 5.2 Iconography Rules
To keep visual consistency across terminals, Odyssey utilizes two rendering modes:

1.  **Nerd Fonts Enabled** (Default):
    *   Folder: `󰉋 ` (Indigo `#818CF8`)
    *   File: `󰈔 ` (Slate `#475569`)
    *   Selection Cursor: `▸ ` (White `#F8FAFC`)
2.  **ASCII Fallback**:
    *   Folder: `[D] `
    *   File: `[F] `
    *   Selection Cursor: `-> `

---

## 6. Architecture & System Flow

Odyssey acts as a pure event-driven state machine. All rendering operations are written directly to stdout using raw ANSI escape codes.

### 6.1 Interactive Pipeline Flow
The following diagram demonstrates the flow of input to buffer updates:

```mermaid
flowchart TD
    A[User Keyboard Input] -->|Raw TTY Event| B[Decode Key / Action Mapper]
    B -->|Action e.g. MOVE_DOWN| C[Navigator State Machine]
    C -->|Request Child Sub-Items| D[FS Lazy Reader]
    D -->|Directory Array| C
    C -->|State Update Snapshot| E[Renderer / Buffer Differ]
    E -->|Terminal Escape Sequences| F[Stdout Screen Buffer]
```

### 6.2 State Transition Matrix
The core navigator state transitions are mapped below:

```mermaid
stateDiagram-v2
    [*] --> InitialState : Launch (read process.cwd)
    InitialState --> Browsing : Render initial folder

    state Browsing {
        [*] --> ListFocus
        ListFocus --> ListFocus : Up/Down (Adjust selection index)
        ListFocus --> ListFocus : Right Arrow (Enter child directory)
        ListFocus --> ListFocus : Left Arrow (Go to parent directory)
        
        ListFocus --> SearchActive : Press '/' key
        SearchActive --> SearchActive : Typing (Filter current items)
        SearchActive --> ListFocus : Press 'Esc' (Dismiss Search)
        SearchActive --> ConfirmedState : Press 'Enter'
    }

    Browsing --> ConfirmedState : Press 'Enter' on List
    Browsing --> AbortedState : Press 'Esc' or 'q'
    
    ConfirmedState --> [*] : Print absolute path to stdout & exit(0)
    AbortedState --> [*] : Exit(0) with empty stdout
```

---

## 7. Performance & Resource Budgets

*   **Startup Time**: Must stay below **15 ms** from execution command to initial paint.
*   **Memory Overhead**: Under **25 MB** RSS during long-running traversals.
*   **Disk Footprint**: No persistent indexing background daemon. Filesystem reads must remain purely on-demand (lazy-loaded as folders are traversed).
