# Product Requirement Document (PRD)

## Project Title: Odyssey

**Author:** Terminal Tools Initiative
**Date:** July 2026
**Status:** Draft

![Odyssey UI Mockup](hero.png)

---

## 1. Executive Summary & Core Concept

**Odyssey** is a lightweight, full-screen Terminal User Interface (TUI) application designed to facilitate rapid visual navigation of the local file system.

The application serves a singular, focused workflow: the user launches the app, visually browses the directory structure using intuitive arrow-key navigation, and either selects a directory to "teleport" the shell into or aborts to return to the original prompt without side effects.

Unlike traditional multi-functional file managers (e.g., `ranger`, `nnn`, `midnight commander`), Odyssey does not support file manipulation, deletion, metadata viewing, or content rendering. It is explicitly optimized as an interactive, visual replacement for the native `cd` command.

Odyssey is implemented in **TypeScript** and built/executed using the **Bun** runtime, compiled to a single standalone binary for distribution.

---

## 2. Problem Statement & Objectives

### 2.1 The Problem

Navigating deeply nested or unfamiliar directory structures using standard shell commands (`cd`, `ls`, `pwd`) is repetitive and slow. While interactive fuzzy-finders (like `fzf`) solve this for known paths, they lack the contextual spatial awareness provided by a traditional folder tree or directory listing. Conversely, full-featured terminal file managers are heavy, require complex keybindings, and are not natively streamlined for the simple action of changing the shell's active working directory on exit.

### 2.2 Product Objectives

- **Speed:** Minimize keystrokes required to navigate deep file trees.
- **Minimalism:** Display only what is necessary (directory structures and filenames) without rendering content or showing extraneous metadata.
- **Frictionless Integration:** Seamlessly hand off the selected path to the host shell to mutate its working directory instantly.
- **Fast Startup:** Leverage Bun's fast process startup and single-binary compilation to eliminate the interpreter/runtime overhead typical of Node.js-based CLI tools.

---

## 3. User Experience & Interaction Model

The application operates as a modal full-screen TUI. The interface layout is divided into a clean, minimalist view showing the current directory contents.

### 3.1 Keybindings & Control Mapping

| Key Input | Action Description | Target State |
| :--- | :--- | :--- |
| **Up / Down Arrow** | Move the selection cursor vertically through items in the current directory. | App remains open; cursor updates. |
| **Left Arrow** | Navigate up one level to the parent directory (`..`). | App remains open; view refreshes to the parent. |
| **Right Arrow** | Open the currently highlighted directory (if the selection is a folder). | App remains open; view enters the child folder. |
| **Enter** | **Accept & Execute:** Capture the absolute path of the currently highlighted directory (or the parent directory of the highlighted file), close the TUI, and change the parent shell's working directory to this path. | Application closes (shell reflects new path). |
| **Esc** / **`q`** | **Abort:** Close the TUI immediately. Make no changes to the parent shell's working directory. | Application closes (shell reflects original path). |

### 3.2 View Rules

- **Directory Visibility:** Folders are clearly distinguished from files (via subtle color variance, trailing slashes, or icons if supported).
- **File Visibility:** Files within directories **are visible** to provide context to the user, ensuring they know they are in the correct location.
- **Content Isolation:** Pressing **Enter** on a file or attempting to expand it does **not** render its contents, open an editor, or spawn a pager.

---

## 4. System Architecture & Shell Integration

Because a child process cannot alter the environment variables (including `$PWD`) of its parent process, a direct binary execution cannot change the shell's active directory. Odyssey solves this using a standard stdout-capture evaluation pattern.

### 4.1 Technology Stack

| Layer | Choice | Notes |
| :--- | :--- | :--- |
| **Language** | TypeScript (strict mode) | All source files authored in `.ts`; no untyped JavaScript in the core codebase. |
| **Runtime / Build Tool** | Bun | Used for dependency installation, local execution (`bun run`), testing (`bun test`), and compilation. |
| **Compilation Target** | Standalone binary via `bun build --compile` | Produces a single self-contained executable with no external Bun/Node runtime dependency at install time. |
| **TUI Rendering** | Terminal escape-sequence rendering layer (custom or lightweight TS-compatible TUI library) | Handles raw-mode input capture, screen buffer diffing, and ANSI output. |
| **File System Access** | Bun's native `fs`/`Bun.file` APIs | Used for lazy, on-demand directory reads. |

### 4.2 Project Structure (Indicative)

```
odyssey/
├── src/
│   ├── main.ts          # Entry point; initializes TUI and CWD state
│   ├── tui/              # Rendering, input handling, screen buffer logic
│   ├── fs/                # Directory read/traversal helpers
│   └── output.ts          # Exit-path stdout writer
├── bin/
│   └── ody                # Shell wrapper script (see 4.4)
├── package.json
├── tsconfig.json
└── bunfig.toml
```

### 4.3 Execution Lifecycle

1. **Invoked via Wrapper:** The user types the launch command (e.g., `ody`), which invokes the compiled Odyssey binary.
2. **State Initialization:** The application reads the shell's current working directory and initializes the full-screen TUI.
3. **Interactive Cycle:** The user navigates using the interface.
4. **Exit Routing:**
   - **If Aborted (`Esc`/`q`):** Exit with status code `0` and write nothing to stdout.
   - **If Confirmed (`Enter`):** Write the selected absolute path to stdout (or a designated file descriptor) and exit with status code `0`.
5. **Shell Mutation:** The wrapper captures the output and executes a native `cd <path>` command.

### 4.4 Shell Wrapper Integration

Since the compiled TypeScript/Bun binary runs as a subprocess, it cannot itself mutate the parent shell's environment. A thin shell function wrapper (e.g., added to `.zshrc`/`.bashrc`) invokes the compiled binary, captures its stdout, and performs the `cd` in the parent shell context:

```sh
ody() {
  local dest
  dest=$(odyssey-bin)
  if [ -n "$dest" ]; then
    cd "$dest" || return
  fi
}
```

### 4.5 Build & Distribution Commands

| Command | Purpose |
| :--- | :--- |
| `bun install` | Install dependencies. |
| `bun run dev` | Run the TUI directly from TypeScript source for local development. |
| `bun test` | Run the test suite. |
| `bun build ./src/main.ts --compile --outfile odyssey-bin` | Produce the distributable standalone macOS binary. |

---

## 5. Technical Specifications & Non-Functional Requirements

### 5.1 System Performance

- **Startup Latency:** The TUI should render in under **50 ms** from command execution, aided by Bun's compiled-binary startup profile.
- **Memory Footprint:** Memory utilization should remain under **20 MB** during normal directory exploration.
- **Resource Efficiency:** No polling or continuous disk indexing. Directory contents should be loaded lazily as folders are entered.

### 5.2 Environment & Compatibility

- **Platform Support:** macOS only.
- **Runtime Requirement:** None for end users — the compiled binary from `bun build --compile` is self-contained. Bun is only required in the development/build environment.
- **Terminal Compatibility:** Must render reliably across modern terminal emulators (e.g., Alacritty, iTerm2, Kitty, and Windows Terminal where applicable) using standard ANSI escape sequences.
- **Minimal Dependencies:** Avoid heavy runtime dependencies on external viewers, pagers, or file-management utilities; keep third-party npm/Bun packages to a minimum to preserve binary size and startup speed.

### 5.3 Code Quality & Type Safety

- **TypeScript strict mode** enabled (`strict: true` in `tsconfig.json`) to catch null/undefined and type errors at build time.
- **Linting/Formatting:** Consistent style enforced via a TS-compatible linter/formatter (e.g., ESLint + Prettier, or Biome for Bun-native tooling parity).
- **Testing:** Core logic (directory traversal, path resolution, keybinding state machine) covered by unit tests run via `bun test`.

---

## 6. Future Considerations (Out of Scope for V1)

- **Fuzzy Search:** Add a filtering mode to search items within the current directory.
- **Hidden Files Toggle:** Support a keybinding (e.g., `.` or `Ctrl+H`) to show or hide dotfiles.
- **Custom Themes:** Support configurable color themes and user-defined folder/file styling.
- **Cross-Platform Builds:** Leverage Bun's cross-compilation support (`--target`) to produce Linux and Windows binaries from the same TypeScript codebase.
