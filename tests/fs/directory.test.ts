import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { getDirectoryItems } from '../../src/fs/directory.ts';

describe('fs directory listing', () => {
  const tempDir = path.resolve('./temp-test-dir');

  beforeEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
    fs.mkdirSync(tempDir);
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  test('lists sorted files and directories, filtering dotfiles', () => {
    // Create subdirectories
    fs.mkdirSync(path.join(tempDir, 'src'));
    fs.mkdirSync(path.join(tempDir, 'bin'));
    fs.mkdirSync(path.join(tempDir, '.hidden-dir'));

    // Create files
    fs.writeFileSync(path.join(tempDir, 'package.json'), '{}');
    fs.writeFileSync(path.join(tempDir, 'README.md'), '');
    fs.writeFileSync(path.join(tempDir, '.hidden-file'), '');

    const items = getDirectoryItems(tempDir);

    // Filter out ".." parent directory option to assert specific directory contents
    const contentItems = items.filter((item) => item.name !== '..');

    expect(contentItems.length).toBe(4);

    // Dirs first, sorted alphabetically
    expect(contentItems[0]?.name).toBe('bin');
    expect(contentItems[0]?.isDirectory).toBe(true);

    expect(contentItems[1]?.name).toBe('src');
    expect(contentItems[1]?.isDirectory).toBe(true);

    // Then files, sorted alphabetically
    expect(contentItems[2]?.name).toBe('package.json');
    expect(contentItems[2]?.isDirectory).toBe(false);

    expect(contentItems[3]?.name).toBe('README.md');
    expect(contentItems[3]?.isDirectory).toBe(false);
  });

  test('includes parent dir if not at root', () => {
    const items = getDirectoryItems(path.resolve('.'));
    const parentItem = items.find((i) => i.name === '..');
    expect(parentItem).toBeDefined();
    expect(parentItem?.isDirectory).toBe(true);
  });

  test('returns empty or only parent directory on empty directory', () => {
    const items = getDirectoryItems(tempDir);
    // Since tempDir is under workspace, it will have parent directory ".."
    expect(items.length).toBe(1);
    expect(items[0]?.name).toBe('..');
  });
});
