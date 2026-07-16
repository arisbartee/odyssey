import {
  CLEAR_LINE,
  CURSOR_HOME,
  bold,
  boldCyan,
  boldInvertedCyan,
  boldInvertedWhite,
  dim,
  invertedDim,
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
 * Pure rendering function: produces a complete frame string from navigator state
 * and terminal dimensions. No I/O side effects.
 */
export function renderFrame(
  state: NavigatorState,
  terminalWidth: number,
  terminalHeight: number,
): string {
  const { currentDir, items, selectedIndex, scrollOffset } = state;
  const visibleHeight = getVisibleHeight(terminalHeight);

  let output = '';

  // Move cursor to top-left coordinate (1, 1)
  output += CURSOR_HOME;

  // --- Header ---
  const titleBadge = boldInvertedCyan(' ODYSSEY ');
  const maxPathLen = Math.max(10, terminalWidth - 12);
  const displayPath = truncatePath(currentDir, maxPathLen);
  const pathPart = `  ${bold(displayPath)}`;

  const headerVisibleText = ` ODYSSEY    ${displayPath}`;
  const headerPadding = ' '.repeat(Math.max(0, terminalWidth - headerVisibleText.length));
  output += `${titleBadge}${pathPart}${headerPadding}${CLEAR_LINE}\n`;

  // Empty divider
  output += `${CLEAR_LINE}\n`;

  // --- Body ---
  for (let i = 0; i < visibleHeight; i++) {
    const itemIndex = scrollOffset + i;
    const item = items[itemIndex];

    if (item) {
      const isSelected = itemIndex === selectedIndex;

      // Visual emoji indicators
      let nameStr = item.isDirectory ? `📁 ${item.name}/` : `📄 ${item.name}`;

      // Truncate item string if it exceeds terminal width
      const maxLen = terminalWidth - 6;
      if (nameStr.length > maxLen) {
        nameStr = `${nameStr.substring(0, maxLen - 3)}...`;
      }

      if (isSelected) {
        const lineText = ` ▸ ${nameStr}`;
        const padding = ' '.repeat(Math.max(0, terminalWidth - lineText.length));
        const fullLine = `${lineText}${padding}`;

        output += item.isDirectory
          ? `${boldInvertedCyan(fullLine)}\n`
          : `${boldInvertedWhite(fullLine)}\n`;
      } else {
        const lineText = `   ${nameStr}`;
        const padding = ' '.repeat(Math.max(0, terminalWidth - lineText.length));

        output += item.isDirectory
          ? `${boldCyan(lineText)}${padding}\n`
          : `${dim(lineText)}${padding}\n`;
      }
    } else {
      // Clear remaining empty lines
      output += `${' '.repeat(terminalWidth)}${CLEAR_LINE}\n`;
    }
  }

  // Divider line
  output += `${dim('─'.repeat(terminalWidth))}\n`;

  // --- Footer Status Bar ---
  const footerText = ' ↑↓ Navigate  │  ← Parent  │  → Open  │  ↵ Select  │  Esc/q Quit ';
  const footerPadding = ' '.repeat(Math.max(0, terminalWidth - footerText.length));
  output += `${invertedDim(`${footerText}${footerPadding}`)}`;

  return output;
}
