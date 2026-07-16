/**
 * ANSI escape code constants and helper functions.
 *
 * Centralizes all terminal control sequences so that rendering code
 * reads as named operations rather than opaque escape strings.
 */

// --- Terminal Mode Controls ---

export const ALTERNATE_SCREEN_ON = '\u001b[?1049h';
export const ALTERNATE_SCREEN_OFF = '\u001b[?1049l';
export const CURSOR_HIDE = '\u001b[?25l';
export const CURSOR_SHOW = '\u001b[?25h';
export const CURSOR_HOME = '\u001b[H';
export const CLEAR_LINE = '\u001b[K';

// --- Text Style Codes ---

export const RESET = '\u001b[0m';
export const BOLD = '\u001b[1m';
export const DIM = '\u001b[2m';
export const INVERTED = '\u001b[7m';

// --- Color Codes ---

export const CYAN = '\u001b[36m';
export const WHITE = '\u001b[37m';

// --- Composite Style Helpers ---

/** Bold + inverted + cyan (used for selected directory rows and the title badge). */
export function boldInvertedCyan(text: string): string {
  return `\u001b[1;7;36m${text}${RESET}`;
}

/** Bold + inverted + white (used for selected file rows). */
export function boldInvertedWhite(text: string): string {
  return `\u001b[1;7;37m${text}${RESET}`;
}

/** Bold + cyan (used for unselected directory names). */
export function boldCyan(text: string): string {
  return `\u001b[1;36m${text}${RESET}`;
}

/** Dim (used for unselected file names). */
export function dim(text: string): string {
  return `${DIM}${text}${RESET}`;
}

/** Bold (used for the directory path in the header). */
export function bold(text: string): string {
  return `${BOLD}${text}${RESET}`;
}

/** Inverted dim (used for the footer status bar). */
export function invertedDim(text: string): string {
  return `\u001b[7;90m${text}${RESET}`;
}
