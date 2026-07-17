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
