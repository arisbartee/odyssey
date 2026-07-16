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
export type KeyAction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'ENTER' | 'ESCAPE' | 'QUIT' | 'UNKNOWN';

/** Supported shell types for init script generation. */
export type ShellType = 'zsh' | 'bash' | 'fish';

/** Discriminated union for parsed CLI commands. */
export type CliCommand =
  | { type: 'tui' }
  | { type: 'init'; shell: string }
  | { type: 'help' }
  | { type: 'version' };
