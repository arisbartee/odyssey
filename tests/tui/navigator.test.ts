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
