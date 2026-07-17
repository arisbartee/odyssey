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
