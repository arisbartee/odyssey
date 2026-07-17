# Odyssey TUI UX Overhaul

**Branch:** `feat/ux-overhaul`
**Description:** Implement a 3-column spatial layout, project-aware accent tinting, and a search HUD overlay.

## Goal
Overhaul Odyssey's interface to provide a 3-column layout (Parents context, Current contents, and Preview/metadata) with project-aware color schemes and an instant search overlay for fuzzy filtering.

## Open Questions [NEEDS CLARIFICATION]

### 1. File Preview Pane Behavior
- **Context:** The PRD mentions "PREVIEW: src/ ... child contents/metadata on the right".
- **Question:** When a file (instead of a directory) is highlighted, how should the preview column render its contents?
  - *Option A (Recommended):* Display file metadata (e.g. Size, Type, Last Modified time, Permissions) in a clean table/key-value style.
  - *Option B:* Read and display the first few lines (e.g. up to 15 lines) of text files, falling back to metadata for binary/large files.

### 2. Nerd Fonts vs ASCII Fallback Selection
- **Context:** The PRD specifies default Nerd Fonts mode and ASCII Fallback mode.
- **Question:** How should the app determine which mode to run in?
  - *Option A (Recommended):* Default to Nerd Fonts mode, but fallback to ASCII mode if a `--ascii` CLI flag or a `NO_NERD_FONTS=1` / `ODYSSEY_ASCII=1` environment variable is detected.
  - *Option B:* Detect Nerd Font support automatically using terminal capability checks (though this can be unreliable across different platforms and terminal emulators).

---

## Implementation Steps

### Step 1: Input Event Decoding & CLI Flag Updates
**Files:**
- [types.ts](file:///Users/arisbartee/projects/odyssey/src/types.ts)
- [cli/args.ts](file:///Users/arisbartee/projects/odyssey/src/cli/args.ts)
- [cli/help.ts](file:///Users/arisbartee/projects/odyssey/src/cli/help.ts)
- [tui/keys.ts](file:///Users/arisbartee/projects/odyssey/src/tui/keys.ts)
- [tests/tui/keys.test.ts](file:///Users/arisbartee/projects/odyssey/tests/tui/keys.test.ts)

**What:**
- Update `types.ts` to define key events containing both navigation actions and character typing.
- Modify `tui/keys.ts` to decode standard ASCII printable keys, backspace, and control sequences so they can be captured during search mode.
- Update `cli/args.ts` and `cli/help.ts` to support the `--ascii` flag to force ASCII icons fallback.
- Update key decoding tests to verify standard key inputs and character payloads.

**Testing:**
- Run `bun test tests/tui/keys.test.ts` to verify keyboard decoding.

---

### Step 2: State Machine, Search Mode, and Metadata Support
**Files:**
- [types.ts](file:///Users/arisbartee/projects/odyssey/src/types.ts)
- [tui/navigator.ts](file:///Users/arisbartee/projects/odyssey/src/tui/navigator.ts)
- [tui/screen.ts](file:///Users/arisbartee/projects/odyssey/src/tui/screen.ts)
- [fs/directory.ts](file:///Users/arisbartee/projects/odyssey/src/fs/directory.ts)
- [tests/tui/navigator.test.ts](file:///Users/arisbartee/projects/odyssey/tests/tui/navigator.test.ts)

**What:**
- Add search state variables (`searchActive`, `searchQuery`, `savedSelectedIndex`) to `Navigator`.
- Update `Navigator` to return a filtered list of items when search is active, adjusting the visible viewport height dynamically for the search HUD (e.g. 4 items).
- Implement basic file metadata retriever (using `fs.statSync`) in `fs/directory.ts` to capture sizes, dates, and properties for the file preview column.
- Update `Screen` to handle raw character inputs, forwarding search events, backspaces, and escape triggers to the navigator.
- Add/update unit tests to verify search filtering, query navigation, and metadata parsing.

**Testing:**
- Run `bun test tests/tui/navigator.test.ts` to verify the state transition matrix and fuzzy filtering logic.

---

### Step 3: 3-Column Layout, Truecolor styling, and Search HUD Box
**Files:**
- [tui/ansi.ts](file:///Users/arisbartee/projects/odyssey/src/tui/ansi.ts)
- [tui/renderer.ts](file:///Users/arisbartee/projects/odyssey/src/tui/renderer.ts)
- [tests/tui/renderer.test.ts](file:///Users/arisbartee/projects/odyssey/tests/tui/renderer.test.ts)

**What:**
- Extend `tui/ansi.ts` to support 24-bit Truecolor RGB escaping for foreground/background colors and the "Obsidian Ice" palette.
- Implement project-aware accent tint detection (checking for `Cargo.toml`, `package.json`, `go.mod`, etc.) in the workspace.
- Rewrite `tui/renderer.ts` to render the 3-column layout (Parents column on left, Current contents in center, Preview/metadata pane on right) with border panels.
- Add adaptive width support in the renderer (collapsing columns if the terminal is too narrow: 3 columns for width >= 70, 2 columns for 50 <= width < 70, 1 column for width < 50).
- Implement the Search HUD box overlay inside the middle column rendering logic.
- Update TUI renderer tests to align with the new layout, styling, and iconography modes.

**Testing:**
- Run `bun test tests/tui/renderer.test.ts` to verify correct formatting and layout boundaries.
- Manually run Odyssey locally (`bun run src/main.ts`) in different folders and test search overlay and resizing behavior.
