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
