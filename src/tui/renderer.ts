import * as fs from 'node:fs';
import * as path from 'node:path';
import { getDirectoryItems, getFileMetadata } from '../fs/index.ts';
import {
  CLEAR_LINE,
  CURSOR_HOME,
  COLOR_BG_DARK,
  COLOR_FG_FROST,
  COLOR_FG_IVORY,
  COLOR_FG_MUTED,
  RESET,
  bold,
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
    if (width <= 3) return '.'.repeat(width);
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
  const displayPath = truncatePath(currentDir, Math.max(10, terminalWidth - 22));
  const titleBadge = `\u001b[1m${styleAccentBg}${styleIvoryFg} ODYSSEY ${RESET}`;
  const headerPath = ` \u001b[1m${styleIvoryFg}${displayPath}${RESET}`;
  const topFillerLength = terminalWidth - 2 - 9 - (displayPath.length + 1) - 2; // total width - ┌─ - title badge - header path - ─┐
  const topBorderLine = styleMutedFg + '─'.repeat(Math.max(0, topFillerLength)) + RESET;

  output += `${styleMutedFg}┌─${RESET}${titleBadge}${topBorderLine}${headerPath}${styleMutedFg}─┐${RESET}${CLEAR_LINE}\n`;

  // --- Headers of columns ---
  const leftHeader = padOrTruncate(' PARENTS', leftWidth);
  const midHeader = padOrTruncate(` CONTENTS (${items.length} items)`, midWidth);
  const rightHeader = padOrTruncate(` PREVIEW: ${path.basename(currentDir) || '/'}/`, rightWidth);

  let headersLine = styleMutedFg + '│' + RESET;
  if (leftWidth > 0) {
    headersLine += bold(styleMutedFg + leftHeader) + styleMutedFg + '│' + RESET;
  }
  headersLine += bold(styleMutedFg + midHeader);
  if (rightWidth > 0) {
    headersLine += styleMutedFg + '│' + RESET + bold(styleMutedFg + rightHeader) + styleMutedFg + '│' + RESET;
  } else {
    headersLine += styleMutedFg + '│' + RESET;
  }
  output += `${headersLine}${CLEAR_LINE}\n`;

  // --- Gather Left column content (Ancestors) ---
  const ancestors: string[] = [];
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
          if (item) {
            const isLast = i === previewItems.length - 1 || i === visibleHeight - 1;
            const branch = isLast ? '└─ ' : '├─ ';
            const suffix = item.isDirectory ? '/' : '';
            previewLines.push(` ${branch}${item.name}${suffix}`);
          }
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
      let cellText = '';
      if (i < parentsToShow.length) {
        const parentPath = parentsToShow[i]!;
        const isLast = i === parentsToShow.length - 1;
        const branch = isLast ? '└─ ' : '├─ ';
        const dirName = path.basename(parentPath) || '/';
        const rawContent = ` ${branch}${dirName}/`;
        if (rawContent.length <= leftWidth) {
          const spaces = ' '.repeat(leftWidth - rawContent.length);
          cellText = ` ${styleMutedFg}${branch}${styleFrostFg}${dirName}/${RESET}${spaces}`;
        } else {
          // Truncate directory name if too long
          const availableDirWidth = leftWidth - 5; // space + branch (3) + slash
          if (availableDirWidth >= 3) {
            const truncatedDir = `${dirName.substring(0, availableDirWidth - 3)}...`;
            cellText = ` ${styleMutedFg}${branch}${styleFrostFg}${truncatedDir}/${RESET}`;
          } else {
            cellText = ' '.repeat(leftWidth);
          }
        }
      } else {
        cellText = ' '.repeat(leftWidth);
      }
      rowLine += cellText + styleMutedFg + '│' + RESET;
    }

    // 2. Middle column cell
    let midCellText = '';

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
          if (item) {
            const isSelected = itemIdx === selectedIndex;
            const prefix = isSelected ? iconCursor : '   ';
            const plainIcon = item.isDirectory ? iconFolder : iconFile;
            const plainName = item.isDirectory ? `${item.name}/` : item.name;
            const cellContent = prefix + plainIcon + plainName;
            const cellVisualLen = visualLength(cellContent);

            let displayContent = '';
            if (cellVisualLen <= hudWidth - 4) {
              const spaces = ' '.repeat(hudWidth - 4 - cellVisualLen);
              displayContent = cellContent + spaces;
            } else {
              // Truncate name
              const availableNameWidth = hudWidth - 4 - visualLength(prefix + plainIcon);
              if (availableNameWidth >= 3) {
                const truncatedName = `${plainName.substring(0, availableNameWidth - 3)}...`;
                displayContent = prefix + plainIcon + truncatedName;
              } else {
                displayContent = padOrTruncate(cellContent, hudWidth - 4);
              }
            }

            if (isSelected) {
              const styleItem = item.isDirectory
                ? `\u001b[1m${styleAccentBg}${styleIvoryFg}`
                : `\u001b[1m${hexToBg(COLOR_FG_IVORY)}${hexToFg(COLOR_BG_DARK)}`;
              hudLineText = styleAccentFg + '│ ' + styleItem + displayContent + RESET + styleAccentFg + ' │' + RESET;
            } else {
              const styleItem = item.isDirectory ? styleFrostFg : styleMutedFg;
              // Only color the icon & name, prefix (spaces) is standard
              const formattedPrefix = displayContent.substring(0, prefix.length);
              const formattedRest = displayContent.substring(prefix.length);
              hudLineText = styleAccentFg + '│' + formattedPrefix + styleItem + formattedRest + RESET + styleAccentFg + '│' + RESET;
            }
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
        if (item) {
          const isSelected = itemIndex === selectedIndex;
          const prefix = isSelected ? iconCursor : '   ';
          const plainIcon = item.isDirectory ? iconFolder : iconFile;
          const plainName = item.isDirectory ? `${item.name}/` : item.name;
          const cellContent = prefix + plainIcon + plainName;
          const cellVisualLen = visualLength(cellContent);

          let displayContent = '';
          if (cellVisualLen <= midWidth) {
            const spaces = ' '.repeat(midWidth - cellVisualLen);
            displayContent = cellContent + spaces;
          } else {
            // Truncate name
            const availableNameWidth = midWidth - visualLength(prefix + plainIcon);
            if (availableNameWidth >= 3) {
              const truncatedName = `${plainName.substring(0, availableNameWidth - 3)}...`;
              displayContent = prefix + plainIcon + truncatedName;
            } else {
              displayContent = padOrTruncate(cellContent, midWidth);
            }
          }

          if (isSelected) {
            const styleItem = item.isDirectory
              ? `\u001b[1m${styleAccentBg}${styleIvoryFg}`
              : `\u001b[1m${hexToBg(COLOR_FG_IVORY)}${hexToFg(COLOR_BG_DARK)}`;
            midCellText = styleItem + displayContent + RESET;
          } else {
            const styleItem = item.isDirectory ? styleFrostFg : styleMutedFg;
            const formattedPrefix = displayContent.substring(0, prefix.length);
            const formattedRest = displayContent.substring(prefix.length);
            midCellText = formattedPrefix + styleItem + formattedRest + RESET;
          }
        }
      } else {
        midCellText = ' '.repeat(midWidth);
      }
    }

    rowLine += midCellText;

    // 3. Right column cell
    if (rightWidth > 0) {
      let rightCellText = '';
      if (i < previewLines.length) {
        const pLine = previewLines[i]!;
        if (pLine.startsWith(' ├─ ') || pLine.startsWith(' └─ ')) {
          const branch = pLine.substring(0, 4);
          const name = pLine.substring(4);
          const rawLength = 4 + name.length;
          if (rawLength <= rightWidth) {
            const spaces = ' '.repeat(rightWidth - rawLength);
            const styleName = name.endsWith('/') ? styleFrostFg : styleMutedFg;
            rightCellText = `${styleMutedFg}${branch}${RESET}${styleName}${name}${RESET}${spaces}`;
          } else {
            // Truncate preview name
            const availablePreviewNameWidth = rightWidth - 4;
            if (availablePreviewNameWidth >= 3) {
              const truncatedPreview = `${name.substring(0, availablePreviewNameWidth - 3)}...`;
              const styleName = name.endsWith('/') ? styleFrostFg : styleMutedFg;
              rightCellText = `${styleMutedFg}${branch}${RESET}${styleName}${truncatedPreview}${RESET}`;
            } else {
              rightCellText = ' '.repeat(rightWidth);
            }
          }
        } else {
          // Regular text preview (metadata or messages)
          if (pLine.length <= rightWidth) {
            const spaces = ' '.repeat(rightWidth - pLine.length);
            rightCellText = styleMutedFg + pLine + RESET + spaces;
          } else {
            rightCellText = styleMutedFg + pLine.substring(0, rightWidth - 3) + '...' + RESET;
          }
        }
      } else {
        rightCellText = ' '.repeat(rightWidth);
      }
      rowLine += styleMutedFg + '│' + RESET + rightCellText + styleMutedFg + '│' + RESET;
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
