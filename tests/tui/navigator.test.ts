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
    // items should be: ".." (since tempDir has a parent in the workspace), "a-dir", "b-dir", "file-1.txt", "file-2.txt"
    const names = items.map((i) => i.name);
    expect(names).toContain('..');
    expect(names).toContain('a-dir');
    expect(names).toContain('b-dir');
    expect(names).toContain('file-1.txt');
    expect(names).toContain('file-2.txt');

    // Highlights first non-parent item if possible (which should be "a-dir" at index 1)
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

    // Move to the end
    for (let i = 0; i < itemsCount * 2; i++) {
      nav.moveDown();
    }
    expect(nav.state.selectedIndex).toBe(itemsCount - 1);

    // Move back to the top
    for (let i = 0; i < itemsCount * 2; i++) {
      nav.moveUp();
    }
    expect(nav.state.selectedIndex).toBe(0);
  });

  test('enters directory and navigates to parent', () => {
    const nav = new Navigator(tempDir);

    // Find the index of "a-dir"
    const aDirIdx = nav.state.items.findIndex((item) => item.name === 'a-dir');
    expect(aDirIdx).toBeGreaterThanOrEqual(0);

    // Set selection index to "a-dir"
    // We can move selection down/up to match
    while (nav.state.selectedIndex < aDirIdx) {
      nav.moveDown();
    }
    while (nav.state.selectedIndex > aDirIdx) {
      nav.moveUp();
    }

    // Enter "a-dir"
    const entered = nav.enterSelected();
    expect(entered).toBe(true);
    expect(nav.state.currentDir).toBe(path.join(tempDir, 'a-dir'));

    // Move back to parent
    const movedToParent = nav.moveToParent();
    expect(movedToParent).toBe(true);
    expect(nav.state.currentDir).toBe(tempDir);

    // It should highlight "a-dir" (the directory we just exited)
    expect(nav.state.items[nav.state.selectedIndex]?.name).toBe('a-dir');
  });

  test('scroll window adjustments', () => {
    const nav = new Navigator(tempDir);
    nav.setVisibleHeight(2); // Only 2 items visible

    // Force selection to index 0
    while (nav.state.selectedIndex > 0) {
      nav.moveUp();
    }
    expect(nav.state.scrollOffset).toBe(0);

    // Move to index 1: scrollOffset should still be 0 because selectedIndex (1) < scrollOffset (0) + visibleHeight (2)
    nav.moveDown();
    expect(nav.state.scrollOffset).toBe(0);

    // Move to index 2: scrollOffset should scroll down to 1 to keep index 2 visible
    nav.moveDown();
    expect(nav.state.scrollOffset).toBe(1);

    // Move back to index 1: scrollOffset should scroll up to 1 (it is already 1)
    nav.moveUp();
    expect(nav.state.scrollOffset).toBe(1);

    // Move back to index 0: scrollOffset should scroll up to 0
    nav.moveUp();
    expect(nav.state.scrollOffset).toBe(0);
  });
});
