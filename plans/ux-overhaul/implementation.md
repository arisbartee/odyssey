# Odyssey TUI UX Overhaul Implementation Guide

## Goal
Implement a 3-column spatial navigation layout, project-aware header accent tinting, and a real-time Search HUD overlay in Odyssey TUI.

## Prerequisites
Make sure that the user is currently on the `feat/ux-overhaul` branch before beginning implementation.
If not, move them to the correct branch. If the branch does not exist, create it from main.

---

### Step-by-Step Instructions

#### Step 1: Input Event Decoding & CLI Flag Updates
- [x] Define the updated input key event formats and add a file metadata type.
- [x] Copy and paste code below into `src/types.ts`:

```typescript
/**
 * Shared type definitions for the Odyssey project.
 */

/** Represents a single item (file or directory) in a directory listing. */
export interface FSItem {
  name: string;
  absolutePath: string;
  isDirectory: boolean;
}

/** Actions that can be decoded from raw terminal key input. */
export type KeyAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'ENTER'
  | 'ESCAPE'
  | 'QUIT'
  | 'BACKSPACE'
  | 'CHAR'
  | 'UNKNOWN';

export interface KeyEvent {
  action: KeyAction;
  char?: string;
}

/** Supported shell types for init script generation. */
export type ShellType = 'zsh' | 'bash' | 'fish';

/** Discriminated union for parsed CLI commands. */
export type CliCommand =
  | { type: 'tui'; asciiMode: boolean }
  | { type: 'init'; shell: string }
  | { type: 'help' }
  | { type: 'version' };

/** File metadata properties for the preview panel. */
export interface FileMetadata {
  sizeBytes: number;
  lastModified: Date;
  isDirectory: boolean;
  permissions: string;
}
```

- [x] Add CLI parsing checks for the `--ascii` flag.
- [x] Copy and paste code below into `src/cli/args.ts`:

```typescript
import type { CliCommand } from '../types.ts';

/**
 * Parses process.argv into a typed CLI command.
 * Returns a discriminated union so the caller can switch cleanly.
 */
export function parseArgs(argv: string[]): CliCommand {
  const args = argv.slice(2);

  // Check if --ascii flag is present anywhere
  const asciiMode = args.includes('--ascii');
  const cleanArgs = args.filter((arg) => arg !== '--ascii');
  const first = cleanArgs[0];

  if (first === 'init') {
    const shell = cleanArgs[1];
    if (!shell) {
      // Missing shell argument — we still return the init command with empty string
      // so the caller can produce the appropriate error message
      return { type: 'init', shell: '' };
    }
    return { type: 'init', shell };
  }

  if (first === '--help' || first === '-h') {
    return { type: 'help' };
  }

  if (first === '--version' || first === '-v') {
    return { type: 'version' };
  }

  return { type: 'tui', asciiMode };
}
```

- [x] Add `--ascii` parameter instructions to help guidelines.
- [x] Copy and paste code below into `src/cli/help.ts`:

```typescript
/** Application version — single source of truth. */
export const VERSION = '0.5.0';

/** Returns the help text for the CLI. */
export function getHelpText(): string {
  return (
    'Odyssey — a visual directory navigator for the terminal\n\n' +
    'Usage:\n' +
    '  odyssey              Launch the interactive navigator\n' +
    '  odyssey init <shell> Print shell integration code\n' +
    '  odyssey --help       Show this help message\n' +
    '  odyssey --version    Show version\n\n' +
    'Options:\n' +
    '  --ascii              Force ASCII iconography mode (no Nerd Fonts)\n\n' +
    'Shell setup:\n' +
    '  Add to ~/.zshrc:   eval "$(odyssey init zsh)"\n' +
    '  Add to ~/.bashrc:  eval "$(odyssey init bash)"\n' +
    '  Add to config.fish: odyssey init fish | source\n\n' +
    'Then use `ody` to navigate directories.\n'
  );
}

/** Returns the usage text shown when `odyssey init` is called without a shell argument. */
export function getInitUsageText(): string {
  return (
    'Usage: odyssey init <shell>\n\n' +
    'Supported shells:\n' +
    '  zsh    - eval "$(odyssey init zsh)"\n' +
    '  bash   - eval "$(odyssey init bash)"\n' +
    '  fish   - odyssey init fish | source\n'
  );
}
```

- [x] Update key decoder to yield printable characters and backspaces alongside control events.
- [x] Copy and paste code below into `src/tui/keys.ts`:

```typescript
import type { KeyEvent, KeyAction } from '../types.ts';

/**
 * Decodes a raw terminal input buffer/string, yielding individual KeyEvents.
 * This handles printable characters as well as control codes.
 */
export function* decodeKeys(buffer: Buffer | string): Generator<KeyEvent> {
  const str = typeof buffer === 'string' ? buffer : buffer.toString('utf-8');

  let i = 0;
  while (i < str.length) {
    const code = str.charCodeAt(i);

    if (code === 27) {
      // '\u001b' (Escape)
      // Check for arrow keys: Esc + '[' + 'A'/'B'/'C'/'D'
      if (i + 2 < str.length && str[i + 1] === '[') {
        const arrow = str[i + 2];
        if (arrow === 'A') {
          yield { action: 'UP' };
          i += 3;
          continue;
        }
        if (arrow === 'B') {
          yield { action: 'DOWN' };
          i += 3;
          continue;
        }
        if (arrow === 'C') {
          yield { action: 'RIGHT' };
          i += 3;
          continue;
        }
        if (arrow === 'D') {
          yield { action: 'LEFT' };
          i += 3;
          continue;
        }
      }
      // Standalone Esc key
      yield { action: 'ESCAPE' };
      i++;
    } else if (code === 13 || code === 10) {
      yield { action: 'ENTER' };
      i++;
    } else if (code === 127 || code === 8) {
      yield { action: 'BACKSPACE' };
      i++;
    } else if (code === 3) {
      yield { action: 'QUIT' };
      i++;
    } else {
      const char = str[i];
      if (code >= 32 && code <= 126) {
        yield { action: 'CHAR', char };
      } else {
        yield { action: 'UNKNOWN' };
      }
      i++;
    }
  }
}

/**
 * Legacy compatibility wrapper for parsing a single key action.
 */
export function parseKey(buffer: Buffer | string): KeyAction {
  const generator = decodeKeys(buffer);
  const result = generator.next();
  return result.done ? 'UNKNOWN' : result.value.action;
}
```

- [x] Update key decoder tests.
- [x] Copy and paste code below into `tests/tui/keys.test.ts`:

```typescript
import { describe, expect, test } from 'bun:test';
import { decodeKeys, parseKey } from '../../src/tui/keys.ts';

describe('key parsing', () => {
  test('decodes arrow keys', () => {
    expect(parseKey('\u001b[A')).toBe('UP');
    expect(parseKey('\u001b[B')).toBe('DOWN');
    expect(parseKey('\u001b[C')).toBe('RIGHT');
    expect(parseKey('\u001b[D')).toBe('LEFT');
  });

  test('decodes action keys', () => {
    expect(parseKey('\r')).toBe('ENTER');
    expect(parseKey('\n')).toBe('ENTER');
    expect(parseKey('\u001b')).toBe('ESCAPE');
    expect(parseKey('\u0003')).toBe('QUIT');
    expect(parseKey('\u007f')).toBe('BACKSPACE');
    expect(parseKey('\b')).toBe('BACKSPACE');
  });

  test('decodes character keys', () => {
    const keys = Array.from(decodeKeys('aB/'));
    expect(keys).toEqual([
      { action: 'CHAR', char: 'a' },
      { action: 'CHAR', char: 'B' },
      { action: 'CHAR', char: '/' },
    ]);
  });

  test('decodes multiple coalesced keys', () => {
    const keys = Array.from(decodeKeys('\u001b[A\u001b[B\r'));
    expect(keys).toEqual([
      { action: 'UP' },
      { action: 'DOWN' },
      { action: 'ENTER' },
    ]);
  });
});
```

##### Step 1 Verification Checklist
- [x] No compilation/type errors in typing or parser files.
- [x] Key decoding tests run successfully:
  ```bash
  bun test tests/tui/keys.test.ts
  ```

#### Step 1 STOP & COMMIT
**STOP & COMMIT:** Agent must stop here and wait for the user to test, stage, and commit the change.

---

#### Step 2: State Machine, Search Mode, and Metadata Support
- [x] Add file metadata retrieval functions.
- [x] Copy and paste code below into `src/fs/directory.ts`:

```typescript
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { FSItem, FileMetadata } from '../types.ts';

/**
 * Reads a directory and returns its sorted contents.
 * Directories are listed first (sorted alphabetically), followed by files (sorted alphabetically).
 * Hidden files (starting with '.') are filtered out, except for '..' which is prepended if not at root.
 */
export function getDirectoryItems(dirPath: string): FSItem[] {
  const items: FSItem[] = [];

  // Resolve directory path to absolute
  const absoluteCurrent = path.resolve(dirPath);

  // Add ".." parent directory if we are not at the root
  const parentDir = path.dirname(absoluteCurrent);
  if (parentDir !== absoluteCurrent) {
    items.push({
      name: '..',
      absolutePath: parentDir,
      isDirectory: true,
    });
  }

  try {
    const entries = fs.readdirSync(absoluteCurrent, { withFileTypes: true });

    const dirs: FSItem[] = [];
    const files: FSItem[] = [];

    for (const entry of entries) {
      // Filter out hidden files/directories
      if (entry.name.startsWith('.')) {
        continue;
      }

      const itemPath = path.join(absoluteCurrent, entry.name);
      let isDirectory = entry.isDirectory();

      // Resolve symlinks to check if target is a directory
      if (entry.isSymbolicLink()) {
        try {
          const realPath = fs.realpathSync(itemPath);
          isDirectory = fs.statSync(realPath).isDirectory();
        } catch {
          // Fallback if symlink is broken
          isDirectory = false;
        }
      }

      const item: FSItem = {
        name: entry.name,
        absolutePath: itemPath,
        isDirectory,
      };

      if (isDirectory) {
        dirs.push(item);
      } else {
        files.push(item);
      }
    }

    // Sort alphabetically, case-insensitive
    const compare = (a: FSItem, b: FSItem) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });

    dirs.sort(compare);
    files.sort(compare);

    items.push(...dirs, ...files);
  } catch {
    // If reading fails (e.g. permission error), we still return the list which contains
    // at least ".." (if not at root) so the user can navigate back.
  }

  return items;
}

/**
 * Returns metadata details for a file to show in the preview pane.
 */
export function getFileMetadata(absolutePath: string): FileMetadata | null {
  try {
    const stats = fs.statSync(absolutePath);

    // Human-readable permissions snippet
    const mode = stats.mode;
    const r = (mode & 0o400) ? 'r' : '-';
    const w = (mode & 0o200) ? 'w' : '-';
    const x = (mode & 0o100) ? 'x' : '-';

    return {
      sizeBytes: stats.size,
      lastModified: stats.mtime,
      isDirectory: stats.isDirectory(),
      permissions: `${r}${w}${x}`,
    };
  } catch {
    return null;
  }
}
```

- [x] Export file metadata tools from the index.
- [x] Copy and paste code below into `src/fs/index.ts`:

```typescript
export { getDirectoryItems, getFileMetadata } from './directory.ts';
export type { FSItem, FileMetadata } from '../types.ts';
```

- [x] Update `Navigator` with search mode activation, item filtering, and saved offset variables.
- [x] Copy and paste code below into `src/tui/navigator.ts`:

```typescript
import * as path from 'node:path';
import { getDirectoryItems } from '../fs/index.ts';
import type { FSItem } from '../types.ts';

/**
 * Read-only snapshot of navigator state, consumed by the renderer.
 */
export interface NavigatorState {
  readonly currentDir: string;
  readonly items: readonly FSItem[];
  readonly selectedIndex: number;
  readonly scrollOffset: number;
  readonly searchActive: boolean;
  readonly searchQuery: string;
}

/**
 * Pure navigation state machine for directory browsing.
 *
 * Manages the current directory, item list, selection cursor,
 * and scroll offset. Contains no I/O or rendering logic.
 */
export class Navigator {
  private _currentDir: string;
  private _items: FSItem[] = [];
  private _filteredItems: FSItem[] = [];
  private _selectedIndex = 0;
  private _scrollOffset = 0;
  private _visibleHeight = 19; // default, updated by setVisibleHeight()
  private _normalVisibleHeight = 19;

  private _searchActive = false;
  private _searchQuery = '';
  private _savedSelectedIndex = 0;

  constructor(initialDir: string) {
    this._currentDir = path.resolve(initialDir);
    this.loadDirectory();
  }

  /** Returns a read-only snapshot of the current state. */
  get state(): NavigatorState {
    return {
      currentDir: this._currentDir,
      items: this._searchActive ? this._filteredItems : this._items,
      selectedIndex: this._selectedIndex,
      scrollOffset: this._scrollOffset,
      searchActive: this._searchActive,
      searchQuery: this._searchQuery,
    };
  }

  /** Updates the number of visible rows available for the item list. */
  setVisibleHeight(height: number): void {
    this._normalVisibleHeight = Math.max(1, height);
    if (!this._searchActive) {
      this._visibleHeight = this._normalVisibleHeight;
    }
    this.adjustScroll();
  }

  /** Moves the selection cursor up by one. Returns true if state changed. */
  moveUp(): boolean {
    if (this._selectedIndex > 0) {
      this._selectedIndex--;
      this.adjustScroll();
      return true;
    }
    return false;
  }

  /** Moves the selection cursor down by one. Returns true if state changed. */
  moveDown(): boolean {
    const list = this._searchActive ? this._filteredItems : this._items;
    if (this._selectedIndex < list.length - 1) {
      this._selectedIndex++;
      this.adjustScroll();
      return true;
    }
    return false;
  }

  /**
   * Navigates to the parent directory.
   * Remembers the folder being exited to auto-highlight it in the parent.
   * Returns true if state changed.
   */
  moveToParent(): boolean {
    if (this._searchActive) return false;
    const parentDir = path.dirname(this._currentDir);
    if (parentDir !== this._currentDir) {
      const exitingDirName = path.basename(this._currentDir);
      this._currentDir = parentDir;
      this.loadDirectory(exitingDirName);
      return true;
    }
    return false;
  }

  /**
   * Enters the highlighted directory (if the selected item is a directory).
   * If the selected item is '..', delegates to moveToParent().
   * Returns true if state changed.
   */
  enterSelected(): boolean {
    if (this._searchActive) return false;
    const selected = this._items[this._selectedIndex];
    if (selected?.isDirectory) {
      if (selected.name === '..') {
        return this.moveToParent();
      }
      this._currentDir = selected.absolutePath;
      this.loadDirectory();
      return true;
    }
    return false;
  }

  /** Returns the currently viewed directory path (the confirm target). */
  getCurrentDir(): string {
    return this._currentDir;
  }

  // --- Search Overlay Methods ---

  enterSearch(): void {
    if (this._searchActive) return;
    this._searchActive = true;
    this._searchQuery = '';
    this._filteredItems = this._items.filter(item => item.name !== '..');
    this._savedSelectedIndex = this._selectedIndex;
    this._selectedIndex = 0;
    this._scrollOffset = 0;
    this._visibleHeight = 4; // Display 4 rows in search overlay scroll area
    this.adjustScroll();
  }

  exitSearch(): void {
    if (!this._searchActive) return;
    this._searchActive = false;
    this._searchQuery = '';
    this._selectedIndex = Math.min(this._savedSelectedIndex, this._items.length - 1);
    if (this._selectedIndex < 0) this._selectedIndex = 0;
    this._visibleHeight = this._normalVisibleHeight;
    this._scrollOffset = 0;
    this.adjustScroll();
  }

  updateSearchQuery(query: string): void {
    if (!this._searchActive) return;
    this._searchQuery = query;
    const q = query.toLowerCase();

    // Fuzzy/substring matching on directory items
    this._filteredItems = this._items.filter(
      (item) => item.name !== '..' && item.name.toLowerCase().includes(q)
    );
    this._selectedIndex = 0;
    this._scrollOffset = 0;
    this.adjustScroll();
  }

  /**
   * Loads items for the current directory and adjusts selection.
   * If a target name is provided, highlights it.
   */
  private loadDirectory(highlightName?: string): void {
    this._items = getDirectoryItems(this._currentDir);

    if (highlightName) {
      const idx = this._items.findIndex((item) => item.name === highlightName);
      this._selectedIndex = idx >= 0 ? idx : 0;
    } else {
      // Highlight the first child item (index 1) if '..' is present, otherwise start at 0
      this._selectedIndex = this._items.length > 1 && this._items[0]?.name === '..' ? 1 : 0;
    }

    this._scrollOffset = 0;
    this.adjustScroll();
  }

  /** Adjusts the scroll window offset to keep the selection in view. */
  private adjustScroll(): void {
    if (this._selectedIndex < this._scrollOffset) {
      this._scrollOffset = this._selectedIndex;
    } else if (this._selectedIndex >= this._scrollOffset + this._visibleHeight) {
      this._scrollOffset = this._selectedIndex - this._visibleHeight + 1;
    }
    if (this._scrollOffset < 0) this._scrollOffset = 0;
  }
}
```

- [x] Update `Screen` wrapper to forward `KeyEvent` structure and parameters.
- [x] Copy and paste code below into `src/tui/screen.ts`:

```typescript
import { ALTERNATE_SCREEN_OFF, ALTERNATE_SCREEN_ON, CURSOR_HIDE, CURSOR_SHOW } from './ansi.ts';
import { Navigator } from './navigator.ts';
import { getVisibleHeight, renderFrame } from './renderer.ts';
import type { KeyEvent } from '../types.ts';

/**
 * Orchestrates the TUI lifecycle by composing Navigator (state) and Renderer (output).
 */
export class Screen {
  private navigator: Navigator;
  private terminalWidth = 80;
  private terminalHeight = 24;
  private onConfirmCallback: (dirPath: string) => void;
  private onCancelCallback: () => void;
  private asciiMode = false;

  constructor(
    initialDir: string,
    onConfirm: (dirPath: string) => void,
    onCancel: () => void,
    asciiMode = false
  ) {
    this.onConfirmCallback = onConfirm;
    this.onCancelCallback = onCancel;
    this.asciiMode = asciiMode;

    this.updateTerminalSize();
    this.navigator = new Navigator(initialDir);
    this.navigator.setVisibleHeight(getVisibleHeight(this.terminalHeight));
  }

  /**
   * Initializes the alternate screen buffer, hides the cursor,
   * binds the resize listener, and renders the first frame.
   */
  public init(): void {
    process.stderr.write(ALTERNATE_SCREEN_ON);
    process.stderr.write(CURSOR_HIDE);
    // Fill background with Slate Dark (#0B0F19)
    process.stderr.write('\u001b[48;2;11;15;25m\u001b[2J');
    process.stderr.on('resize', this.handleResize);
    this.render();
  }

  /**
   * Restores the terminal: shows cursor, exits alternate screen,
   * and removes the resize listener.
   */
  public cleanup(): void {
    process.stderr.removeListener('resize', this.handleResize);
    process.stderr.write(CURSOR_SHOW);
    process.stderr.write(ALTERNATE_SCREEN_OFF);
  }

  // --- Input Router ---

  public handleInput(event: KeyEvent): void {
    const state = this.navigator.state;
    if (state.searchActive) {
      switch (event.action) {
        case 'UP':
          this.navigator.moveUp();
          this.render();
          break;
        case 'DOWN':
          this.navigator.moveDown();
          this.render();
          break;
        case 'ENTER':
          this.confirm();
          break;
        case 'ESCAPE':
          this.navigator.exitSearch();
          this.render();
          break;
        case 'BACKSPACE':
          this.navigator.updateSearchQuery(state.searchQuery.slice(0, -1));
          this.render();
          break;
        case 'QUIT':
          this.cancel();
          break;
        case 'CHAR':
          if (event.char) {
            this.navigator.updateSearchQuery(state.searchQuery + event.char);
            this.render();
          }
          break;
      }
    } else {
      switch (event.action) {
        case 'UP':
          this.navigateUp();
          break;
        case 'DOWN':
          this.navigateDown();
          break;
        case 'LEFT':
          this.navigateLeft();
          break;
        case 'RIGHT':
          this.navigateRight();
          break;
        case 'ENTER':
          this.confirm();
          break;
        case 'ESCAPE':
        case 'QUIT':
          this.cancel();
          break;
        case 'CHAR':
          if (event.char === 'q' || event.char === 'Q') {
            this.cancel();
          } else if (event.char === '/') {
            this.navigator.enterSearch();
            this.render();
          }
          break;
      }
    }
  }

  // --- Navigation Commands ---

  public navigateUp(): void {
    if (this.navigator.moveUp()) {
      this.render();
    }
  }

  public navigateDown(): void {
    if (this.navigator.moveDown()) {
      this.render();
    }
  }

  public navigateLeft(): void {
    if (this.navigator.moveToParent()) {
      this.render();
    }
  }

  public navigateRight(): void {
    if (this.navigator.enterSelected()) {
      this.render();
    }
  }

  public confirm(): void {
    const state = this.navigator.state;
    // When confirming path in search mode, select the highlighted match path
    const selected = state.items[state.selectedIndex];
    if (selected) {
      this.onConfirmCallback(selected.absolutePath);
    } else {
      this.onConfirmCallback(this.navigator.getCurrentDir());
    }
  }

  public cancel(): void {
    this.onCancelCallback();
  }

  // --- Internal ---

  private updateTerminalSize(): void {
    this.terminalWidth = process.stderr.columns || 80;
    this.terminalHeight = process.stderr.rows || 24;
  }

  private handleResize = (): void => {
    this.updateTerminalSize();
    this.navigator.setVisibleHeight(getVisibleHeight(this.terminalHeight));
    this.render();
  };

  private render(): void {
    const frame = renderFrame(
      this.navigator.state,
      this.terminalWidth,
      this.terminalHeight,
      this.asciiMode
    );
    process.stderr.write(frame);
  }
}
```

- [x] Update main TUI runner logic to read parsed `--ascii` flag and environment controls.
- [x] Copy and paste code below into `src/main.ts`:

```typescript
import { VERSION, getHelpText, getInitUsageText, parseArgs } from './cli/index.ts';
import { generateInitScript } from './shell/index.ts';
import { Screen, decodeKeys } from './tui/index.ts';

// --- CLI Argument Handling ---
const command = parseArgs(process.argv);

switch (command.type) {
  case 'init': {
    const shell = command.shell;
    if (!shell) {
      process.stderr.write(getInitUsageText());
      process.exit(1);
    }

    try {
      // Use execPath to get the real on-disk binary path (not Bun's internal /$bunfs/ path)
      const binaryPath = process.execPath;
      process.stdout.write(generateInitScript(shell, binaryPath));
      process.exit(0);
    } catch (err) {
      if (err instanceof Error) {
        process.stderr.write(`Error: ${err.message}\n`);
      } else {
        process.stderr.write('An unknown error occurred during initialization\n');
      }
      process.exit(1);
    }
    break;
  }
  case 'help':
    process.stderr.write(getHelpText());
    process.exit(0);
    break;
  case 'version':
    process.stdout.write(`${VERSION}\n`);
    process.exit(0);
    break;
  case 'tui': {
    const envAscii = process.env.ODYSSEY_ASCII === '1' || process.env.NO_NERD_FONTS === '1';
    runInteractiveTui(command.asciiMode || envAscii);
    break;
  }
}

// --- Interactive TUI Mode ---
function runInteractiveTui(asciiMode: boolean): void {
  const initialDir = process.cwd();

  const screen = new Screen(
    initialDir,
    (confirmedPath) => {
      screen.cleanup();
      process.stdout.write(confirmedPath);
      process.exit(0);
    },
    () => {
      screen.cleanup();
      process.exit(0);
    },
    asciiMode
  );

  // Initialize raw mode and render screen
  screen.init();

  // Configure stdin raw mode
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
  }
  process.stdin.resume();
  process.stdin.setEncoding('utf8');

  const onData = (keyBuffer: Buffer | string) => {
    for (const event of decodeKeys(keyBuffer)) {
      screen.handleInput(event);
    }
  };

  process.stdin.on('data', onData);

  // Handle termination signals gracefully
  const onSignal = () => {
    screen.cleanup();
    process.exit(0);
  };

  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
}
```

- [x] Update navigator state tests.
- [x] Copy and paste code below into `tests/tui/navigator.test.ts`:

```typescript
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Navigator } from '../../src/tui/navigator.ts';

describe('Navigator state machine', () => {
  const tempDir = path.resolve('./temp-navigator-test-dir');

  beforeEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
    fs.mkdirSync(tempDir);
    fs.mkdirSync(path.join(tempDir, 'a-dir'));
    fs.mkdirSync(path.join(tempDir, 'b-dir'));
    fs.writeFileSync(path.join(tempDir, 'file-1.txt'), 'hello');
    fs.writeFileSync(path.join(tempDir, 'file-2.txt'), 'world');
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  test('initializes and reads directories', () => {
    const nav = new Navigator(tempDir);
    const { currentDir, items, selectedIndex, scrollOffset } = nav.state;

    expect(currentDir).toBe(tempDir);
    const names = items.map((i) => i.name);
    expect(names).toContain('..');
    expect(names).toContain('a-dir');
    expect(names).toContain('b-dir');
    expect(names).toContain('file-1.txt');
    expect(names).toContain('file-2.txt');

    const parentIdx = items.findIndex((i) => i.name === '..');
    if (parentIdx === 0 && items.length > 1) {
      expect(selectedIndex).toBe(1);
    } else {
      expect(selectedIndex).toBe(0);
    }
    expect(scrollOffset).toBe(0);
  });

  test('moves cursor down and up with clamping', () => {
    const nav = new Navigator(tempDir);
    const itemsCount = nav.state.items.length;

    for (let i = 0; i < itemsCount * 2; i++) {
      nav.moveDown();
    }
    expect(nav.state.selectedIndex).toBe(itemsCount - 1);

    for (let i = 0; i < itemsCount * 2; i++) {
      nav.moveUp();
    }
    expect(nav.state.selectedIndex).toBe(0);
  });

  test('enters directory and navigates to parent', () => {
    const nav = new Navigator(tempDir);

    const aDirIdx = nav.state.items.findIndex((item) => item.name === 'a-dir');
    expect(aDirIdx).toBeGreaterThanOrEqual(0);

    while (nav.state.selectedIndex < aDirIdx) {
      nav.moveDown();
    }
    while (nav.state.selectedIndex > aDirIdx) {
      nav.moveUp();
    }

    const entered = nav.enterSelected();
    expect(entered).toBe(true);
    expect(nav.state.currentDir).toBe(path.join(tempDir, 'a-dir'));

    const movedToParent = nav.moveToParent();
    expect(movedToParent).toBe(true);
    expect(nav.state.currentDir).toBe(tempDir);

    expect(nav.state.items[nav.state.selectedIndex]?.name).toBe('a-dir');
  });

  test('scroll window adjustments', () => {
    const nav = new Navigator(tempDir);
    nav.setVisibleHeight(2);

    while (nav.state.selectedIndex > 0) {
      nav.moveUp();
    }
    expect(nav.state.scrollOffset).toBe(0);

    nav.moveDown();
    expect(nav.state.scrollOffset).toBe(0);

    nav.moveDown();
    expect(nav.state.scrollOffset).toBe(1);

    nav.moveUp();
    expect(nav.state.scrollOffset).toBe(1);

    nav.moveUp();
    expect(nav.state.scrollOffset).toBe(0);
  });

  test('search mode operations', () => {
    const nav = new Navigator(tempDir);
    expect(nav.state.searchActive).toBe(false);

    nav.enterSearch();
    expect(nav.state.searchActive).toBe(true);
    expect(nav.state.searchQuery).toBe('');

    nav.updateSearchQuery('file');
    expect(nav.state.searchQuery).toBe('file');
    
    const matchNames = nav.state.items.map((i) => i.name);
    expect(matchNames).toContain('file-1.txt');
    expect(matchNames).toContain('file-2.txt');
    expect(matchNames).not.toContain('a-dir');

    expect(nav.state.selectedIndex).toBe(0);

    nav.exitSearch();
    expect(nav.state.searchActive).toBe(false);
    expect(nav.state.searchQuery).toBe('');
  });
});
```

##### Step 2 Verification Checklist
- [x] No compiler/type checking errors.
- [x] All Navigator state and filtering tests pass successfully:
  ```bash
  bun test tests/tui/navigator.test.ts
  ```

#### Step 2 STOP & COMMIT
**STOP & COMMIT:** Agent must stop here and wait for the user to test, stage, and commit the change.

---

#### Step 3: 3-Column Layout, Truecolor styling, and Search HUD Box
- [x] Add Obsidian Ice theme palettes and Truecolor conversion routines.
- [x] Copy and paste code below into `src/tui/ansi.ts`:

```typescript
/**
 * ANSI escape code constants and helper functions.
 *
 * Centralizes all terminal control sequences so that rendering code
 * reads as named operations rather than opaque escape strings.
 */

// --- Theme Colors ---
export const COLOR_BG_DARK = '#0B0F19';    // Slate Dark
export const COLOR_FG_IVORY = '#F8FAFC';   // Bright Ivory
export const COLOR_FG_MUTED = '#475569';   // Muted Slate
export const COLOR_FG_FROST = '#38BDF8';   // Frost Blue
export const COLOR_FG_INDIGO = '#818CF8';  // Warp Indigo

export const RESET = `\u001b[0m\u001b[48;2;11;15;25m`; // Resets attributes and forces background color
export const ALTERNATE_SCREEN_ON = '\u001b[?1049h';
export const ALTERNATE_SCREEN_OFF = '\u001b[?1049l';
export const CURSOR_HIDE = '\u001b[?25l';
export const CURSOR_SHOW = '\u001b[?25h';
export const CURSOR_HOME = '\u001b[H';
export const CLEAR_LINE = '\u001b[K';

// --- Text Style Codes ---
export const BOLD = '\u001b[1m';
export const DIM = '\u001b[2m';
export const INVERTED = '\u001b[7m';

// --- Color Helpers ---
export function hexToFg(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `\u001b[38;2;${r};${g};${b}m`;
}

export function hexToBg(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `\u001b[48;2;${r};${g};${b}m`;
}

// --- Composite Style Helpers ---

export function bold(text: string): string {
  return `${BOLD}${text}${RESET}`;
}

export function dim(text: string): string {
  return `${hexToFg(COLOR_FG_MUTED)}${text}${RESET}`;
}
```

- [x] Implement adaptive multi-panel layout rendering, border rendering, and Search overlay box.
- [x] Copy and paste code below into `src/tui/renderer.ts`:

```typescript
import * as fs from 'node:fs';
import * as path from 'node:path';
import { getDirectoryItems, getFileMetadata } from '../fs/index.ts';
import type { FSItem } from '../types.ts';
import {
  CLEAR_LINE,
  CURSOR_HOME,
  COLOR_BG_DARK,
  COLOR_FG_FROST,
  COLOR_FG_INDIGO,
  COLOR_FG_IVORY,
  COLOR_FG_MUTED,
  RESET,
  bold,
  dim,
  hexToBg,
  hexToFg,
} from './ansi.ts';
import type { NavigatorState } from './navigator.ts';

/**
 * Truncates a directory path from the left (start) if it exceeds a maximum length,
 * ensuring the most context-relevant trailing folders are visible.
 */
export function truncatePath(dirPath: string, maxLength: number): string {
  if (dirPath.length <= maxLength) {
    return dirPath;
  }
  return `...${dirPath.substring(dirPath.length - maxLength + 3)}`;
}

/**
 * Computes the number of lines available for displaying items.
 * Total rows minus header (2 lines) and footer (2 lines: divider + status bar) and 1 buffer.
 */
export function getVisibleHeight(terminalHeight: number): number {
  return Math.max(1, terminalHeight - 5);
}

/**
 * Detects workspace project type and returns appropriate accent hex color.
 */
export function detectWorkspaceAccent(dirPath: string): { name: string; color: string } {
  try {
    if (fs.existsSync(path.join(dirPath, 'Cargo.toml'))) {
      return { name: 'Rust', color: '#F97316' };
    }
    if (fs.existsSync(path.join(dirPath, 'package.json'))) {
      return { name: 'Web/JS', color: '#3B82F6' };
    }
    if (fs.existsSync(path.join(dirPath, 'go.mod'))) {
      return { name: 'Go', color: '#06B6D4' };
    }
    if (fs.existsSync(path.join(dirPath, 'requirements.txt')) || fs.existsSync(path.join(dirPath, 'pyproject.toml'))) {
      return { name: 'Python', color: '#FBBF24' };
    }
  } catch {
    // Ignore permissions or access errors
  }
  return { name: 'Fallback', color: '#818CF8' };
}

/**
 * Strips ANSI codes to compute physical text width correctly.
 */
function visualLength(str: string): number {
  return str.replace(/\u001b\[[0-9;]*[a-zA-Z]/g, '').length;
}

/**
 * Formats a size in bytes to a human-readable string.
 */
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Returns a simple extension name.
 */
function getFileType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (!ext) return 'File';
  return `${ext.slice(1).toUpperCase()} File`;
}

/**
 * Formats date into YYYY-MM-DD HH:MM
 */
function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hr = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hr}:${min}`;
}

/**
 * Truncates plain text, leaving space for visual borders.
 */
function padOrTruncate(str: string, width: number): string {
  const len = visualLength(str);
  if (len > width) {
    // Basic text truncation
    return `${str.substring(0, width - 3)}...`;
  }
  return str + ' '.repeat(width - len);
}

/**
 * Pure rendering function: produces a complete frame string from navigator state
 * and terminal dimensions. No I/O side effects.
 */
export function renderFrame(
  state: NavigatorState,
  terminalWidth: number,
  terminalHeight: number,
  asciiMode = false
): string {
  const { currentDir, items, selectedIndex, scrollOffset, searchActive, searchQuery } = state;
  const visibleHeight = getVisibleHeight(terminalHeight);

  // Accent Colors setup
  const accent = detectWorkspaceAccent(currentDir);
  const colorAccent = accent.color;

  // Icons configuration
  const iconFolder = asciiMode ? '[D] ' : '󰉋 ';
  const iconFile = asciiMode ? '[F] ' : '󰈔 ';
  const iconCursor = asciiMode ? '-> ' : '▸ ';

  // Styles
  const styleAccentFg = hexToFg(colorAccent);
  const styleAccentBg = hexToBg(colorAccent);
  const styleIvoryFg = hexToFg(COLOR_FG_IVORY);
  const styleMutedFg = hexToFg(COLOR_FG_MUTED);
  const styleFrostFg = hexToFg(COLOR_FG_FROST);

  // Background initialization for the frame
  let output = CURSOR_HOME + hexToBg(COLOR_BG_DARK);

  // --- Dynamic Columns Allocation ---
  const borderCount = terminalWidth >= 70 ? 4 : (terminalWidth >= 50 ? 3 : 2);
  const availableWidth = terminalWidth - borderCount;

  let leftWidth = 0;
  let rightWidth = 0;
  let midWidth = availableWidth;

  if (terminalWidth >= 70) {
    leftWidth = Math.floor(availableWidth * 0.22);
    if (leftWidth < 15) leftWidth = 15;
    rightWidth = Math.floor(availableWidth * 0.33);
    if (rightWidth < 18) rightWidth = 18;
    midWidth = availableWidth - leftWidth - rightWidth;
  } else if (terminalWidth >= 50) {
    rightWidth = Math.floor(availableWidth * 0.35);
    if (rightWidth < 18) rightWidth = 18;
    midWidth = availableWidth - rightWidth;
  }

  // --- Header Panel Rendering ---
  const maxPathLen = Math.max(10, terminalWidth - 22);
  const displayPath = truncatePath(currentDir, maxPathLen);

  const titleBadge = `\u001b[1m${styleAccentBg}${styleIvoryFg} ODYSSEY ${RESET}`;
  const headerPath = ` \u001b[1m${styleIvoryFg}${displayPath}${RESET}`;
  const topFillerLength = terminalWidth - 11 - visualLength(displayPath) - 4; // '┌─', '─┐' and spaces
  const topBorderLine = styleMutedFg + '─'.repeat(Math.max(0, topFillerLength)) + RESET;

  output += `${styleMutedFg}┌─${RESET}${titleBadge}${topBorderLine}${headerPath}${styleMutedFg}─┐${RESET}${CLEAR_LINE}\n`;

  // --- Headers of columns ---
  let headersLine = styleMutedFg + '│ ' + RESET;

  if (leftWidth > 0) {
    headersLine += padOrTruncate(bold(styleMutedFg + 'PARENTS'), leftWidth) + styleMutedFg + ' │ ' + RESET;
  }

  const itemsCountText = ` (${items.length} items)`;
  const currentDirName = path.basename(currentDir) || '/';
  headersLine += padOrTruncate(bold(styleMutedFg + 'CONTENTS' + styleMutedFg + itemsCountText), midWidth);

  if (rightWidth > 0) {
    headersLine += styleMutedFg + ' │ ' + RESET;
    const previewHeader = `PREVIEW: ${currentDirName}/`;
    headersLine += padOrTruncate(bold(styleMutedFg + previewHeader), rightWidth);
  }
  headersLine += styleMutedFg + ' │' + RESET;
  output += `${headersLine}${CLEAR_LINE}\n`;

  // --- Gather Left column content (Ancestors) ---
  const ancestors = [];
  if (leftWidth > 0) {
    let temp = currentDir;
    while (true) {
      const parent = path.dirname(temp);
      if (parent === temp) break;
      ancestors.push(parent);
      temp = parent;
    }
    ancestors.reverse();
  }
  const parentsToShow = ancestors.slice(-3); // Limit to last 3 parents

  // --- Gather Right column content (Preview) ---
  const selectedItem = items[selectedIndex];
  const previewLines: string[] = [];
  if (rightWidth > 0 && selectedItem) {
    if (selectedItem.name === '..') {
      previewLines.push(' Parent Directory');
    } else if (selectedItem.isDirectory) {
      try {
        const previewItems = getDirectoryItems(selectedItem.absolutePath);
        for (let i = 0; i < previewItems.length && i < visibleHeight; i++) {
          const item = previewItems[i];
          const isLast = i === previewItems.length - 1 || i === visibleHeight - 1;
          const branch = isLast ? '└─ ' : '├─ ';
          const suffix = item.isDirectory ? '/' : '';
          previewLines.push(` ${branch}${item.name}${suffix}`);
        }
        if (previewItems.length === 0) {
          previewLines.push('  (empty)');
        }
      } catch {
        previewLines.push('  (inaccessible)');
      }
    } else {
      const meta = getFileMetadata(selectedItem.absolutePath);
      if (meta) {
        previewLines.push(` Size: ${formatSize(meta.sizeBytes)}`);
        previewLines.push(` Type: ${getFileType(selectedItem.name)}`);
        previewLines.push(` Mod:  ${formatDate(meta.lastModified)}`);
        previewLines.push(` Perm: ${meta.permissions}`);
      } else {
        previewLines.push('  (no metadata)');
      }
    }
  }

  // --- Search HUD position calculations ---
  const hudHeight = 7;
  const hudStartRow = Math.floor((visibleHeight - hudHeight) / 2);
  const hudWidth = Math.max(25, midWidth - 4);
  const hudLeftMargin = Math.floor((midWidth - hudWidth) / 2);

  // --- Body Row-by-Row rendering ---
  for (let i = 0; i < visibleHeight; i++) {
    let rowLine = styleMutedFg + '│' + RESET;

    // 1. Left column cell
    if (leftWidth > 0) {
      let cellText = ' '.repeat(leftWidth);
      const parentIdx = i;
      if (parentIdx < parentsToShow.length) {
        const parentPath = parentsToShow[parentIdx];
        const isLast = parentIdx === parentsToShow.length - 1;
        const branch = isLast ? '└─ ' : '├─ ';
        const dirName = path.basename(parentPath) || '/';
        cellText = padOrTruncate(styleMutedFg + branch + styleFrostFg + dirName + '/', leftWidth);
      }
      rowLine += ' ' + cellText + ' ' + styleMutedFg + '│' + RESET;
    }

    // 2. Middle column cell
    let midCellText = ' '.repeat(midWidth);

    // If Search HUD is active and the row index is within the HUD block
    if (searchActive && i >= hudStartRow && i < hudStartRow + hudHeight) {
      const hudRow = i - hudStartRow;

      let hudLineText = '';
      if (hudRow === 0) {
        // Search Header
        const searchTitle = ` SEARCH: ${searchQuery}`;
        const headerText = `┌─${searchTitle}`;
        hudLineText = styleAccentFg + padOrTruncate(headerText, hudWidth - 1) + '┐' + RESET;
      } else if (hudRow === 1) {
        // Divider
        hudLineText = styleAccentFg + '├' + '─'.repeat(hudWidth - 2) + '┤' + RESET;
      } else if (hudRow === hudHeight - 1) {
        // Bottom border
        hudLineText = styleAccentFg + '└' + '─'.repeat(hudWidth - 2) + '┘' + RESET;
      } else {
        // Filtered Item
        const itemIdx = scrollOffset + (hudRow - 2);
        if (itemIdx < items.length) {
          const item = items[itemIdx];
          const isSelected = itemIdx === selectedIndex;
          const nameStr = item.isDirectory ? `${iconFolder}${item.name}/` : `${iconFile}${item.name}`;

          if (isSelected) {
            const displayStr = `${iconCursor}${nameStr}`;
            const padded = padOrTruncate(displayStr, hudWidth - 4);
            const styleItem = item.isDirectory
              ? `\u001b[1m${styleAccentBg}${styleIvoryFg}`
              : `\u001b[1m${hexToBg(COLOR_FG_IVORY)}${hexToFg(COLOR_BG_DARK)}`;
            hudLineText = styleAccentFg + '│ ' + styleItem + padded + RESET + styleAccentFg + ' │' + RESET;
          } else {
            const displayStr = `   ${nameStr}`;
            const padded = padOrTruncate(displayStr, hudWidth - 4);
            const styleItem = item.isDirectory ? styleFrostFg : styleMutedFg;
            hudLineText = styleAccentFg + '│ ' + styleItem + padded + RESET + styleAccentFg + ' │' + RESET;
          }
        } else {
          // Empty hud row
          if (items.length === 0 && hudRow === 2) {
            hudLineText = styleAccentFg + '│ ' + styleMutedFg + padOrTruncate('  (no matches)', hudWidth - 4) + styleAccentFg + ' │' + RESET;
          } else {
            hudLineText = styleAccentFg + '│' + ' '.repeat(hudWidth - 2) + '│' + RESET;
          }
        }
      }

      midCellText = ' '.repeat(hudLeftMargin) + hudLineText + ' '.repeat(midWidth - hudLeftMargin - hudWidth);
    } else {
      // Normal middle column row listing
      const itemIndex = scrollOffset + i;
      if (itemIndex < items.length) {
        const item = items[itemIndex];
        const isSelected = itemIndex === selectedIndex;
        const nameStr = item.isDirectory ? `${iconFolder}${item.name}/` : `${iconFile}${item.name}`;

        if (isSelected) {
          const displayStr = `${iconCursor}${nameStr}`;
          const padded = padOrTruncate(displayStr, midWidth - 2);
          const styleItem = item.isDirectory
            ? `\u001b[1m${styleAccentBg}${styleIvoryFg}`
            : `\u001b[1m${hexToBg(COLOR_FG_IVORY)}${hexToFg(COLOR_BG_DARK)}`;
          midCellText = ' ' + styleItem + padded + RESET + ' ';
        } else {
          const displayStr = `   ${nameStr}`;
          const padded = padOrTruncate(displayStr, midWidth - 2);
          const styleItem = item.isDirectory ? styleFrostFg : styleMutedFg;
          midCellText = ' ' + styleItem + padded + RESET + ' ';
        }
      }
    }

    rowLine += midCellText;

    // 3. Right column cell
    if (rightWidth > 0) {
      let rightCellText = ' '.repeat(rightWidth);
      if (i < previewLines.length) {
        const pLine = previewLines[i];
        let styledPreview = pLine;
        if (pLine.includes('├─ ') || pLine.includes('└─ ')) {
          const splitIdx = pLine.indexOf('─ ') + 2;
          const branch = pLine.substring(0, splitIdx);
          const name = pLine.substring(splitIdx);
          const styleName = name.endsWith('/') ? styleFrostFg : styleMutedFg;
          styledPreview = styleMutedFg + branch + styleName + name + RESET;
        }
        rightCellText = padOrTruncate(styledPreview, rightWidth);
      }
      rowLine += styleMutedFg + '│ ' + RESET + rightCellText + ' ' + styleMutedFg + '│' + RESET;
    } else {
      rowLine += styleMutedFg + '│' + RESET;
    }

    output += `${rowLine}${CLEAR_LINE}\n`;
  }

  // --- Horizontal Divider ---
  output += `${styleMutedFg}├─${'─'.repeat(terminalWidth - 4)}─┤${RESET}\n`;

  // --- Footer Status Bar ---
  const footerText = ' ↑↓ Navigate  │  ← Parent  │  → Open  │  ↵ Select  │  / Search  │  Esc/q Quit ';
  const footerPadding = ' '.repeat(Math.max(0, terminalWidth - footerText.length - 2));
  const fullFooter = ` ${footerText}${footerPadding} `;
  output += `\u001b[7m${styleMutedFg}${fullFooter}${RESET}`;

  return output;
}
```

- [x] Update TUI renderer test suite to assert correct margins and formatting.
- [x] Copy and paste code below into `tests/tui/renderer.test.ts`:

```typescript
import { describe, expect, test } from 'bun:test';
import type { NavigatorState } from '../../src/tui/navigator.ts';
import { getVisibleHeight, renderFrame, truncatePath } from '../../src/tui/renderer.ts';

describe('TUI Renderer', () => {
  test('truncatePath helper', () => {
    expect(truncatePath('/short/path', 20)).toBe('/short/path');
    expect(truncatePath('/very/long/path/name/exceeding/limit', 20)).toBe('...e/exceeding/limit');
  });

  test('getVisibleHeight helper', () => {
    expect(getVisibleHeight(24)).toBe(19);
    expect(getVisibleHeight(10)).toBe(5);
    expect(getVisibleHeight(4)).toBe(1);
  });

  test('renders 3-column frame correctly (Nerd Fonts)', () => {
    const dummyState: NavigatorState = {
      currentDir: '/home/user/project',
      items: [
        { name: '..', absolutePath: '/home/user', isDirectory: true },
        { name: 'src', absolutePath: '/home/user/project/src', isDirectory: true },
        { name: 'README.md', absolutePath: '/home/user/project/README.md', isDirectory: false },
      ],
      selectedIndex: 1, // 'src' is selected
      scrollOffset: 0,
      searchActive: false,
      searchQuery: '',
    };

    const frame = renderFrame(dummyState, 80, 10);

    expect(frame).toContain('ODYSSEY');
    expect(frame).toContain('/home/user/project');

    // Contains folder listing
    expect(frame).toContain('src');
    expect(frame).toContain('README.md');

    // Headers should contain columns
    expect(frame).toContain('PARENTS');
    expect(frame).toContain('CONTENTS');
    expect(frame).toContain('PREVIEW');
  });

  test('renders 3-column frame correctly (ASCII Fallback)', () => {
    const dummyState: NavigatorState = {
      currentDir: '/home/user/project',
      items: [
        { name: '..', absolutePath: '/home/user', isDirectory: true },
        { name: 'src', absolutePath: '/home/user/project/src', isDirectory: true },
        { name: 'README.md', absolutePath: '/home/user/project/README.md', isDirectory: false },
      ],
      selectedIndex: 1,
      scrollOffset: 0,
      searchActive: false,
      searchQuery: '',
    };

    const frame = renderFrame(dummyState, 80, 10, true);

    expect(frame).toContain('ODYSSEY');
    expect(frame).toContain('[D] src');
    expect(frame).toContain('[F] README.md');
  });

  test('renders search overlay correctly', () => {
    const dummyState: NavigatorState = {
      currentDir: '/home/user/project',
      items: [
        { name: 'README.md', absolutePath: '/home/user/project/README.md', isDirectory: false },
      ],
      selectedIndex: 0,
      scrollOffset: 0,
      searchActive: true,
      searchQuery: 'read',
    };

    const frame = renderFrame(dummyState, 80, 12);
    expect(frame).toContain('SEARCH: read');
  });
});
```

##### Step 3 Verification Checklist
- [x] No type checker or syntax errors.
- [x] All tests run and pass cleanly:
  ```bash
  bun test
  ```
- [x] Manual check: Build and launch the binary with `--ascii` and confirm ASCII markers display.

#### Step 3 STOP & COMMIT
**STOP & COMMIT:** Agent must stop here and wait for the user to test, stage, and commit the change.
