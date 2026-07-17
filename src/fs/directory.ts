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
