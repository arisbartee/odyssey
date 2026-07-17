import type { CliCommand } from '../types.ts';

/**
 * Parses process.argv into a typed CLI command.
 * Returns a discriminated union so the caller can switch cleanly.
 */
export function parseArgs(argv: string[]): CliCommand {
  const args = argv.slice(2);

  // Check if --ascii flag is present anywhere
  const asciiMode = args.includes('--ascii');
  const cleanArgs = args.filter((arg) => arg !== '--ascii');
  const first = cleanArgs[0];

  if (first === 'init') {
    const shell = cleanArgs[1];
    if (!shell) {
      // Missing shell argument — we still return the init command with empty string
      // so the caller can produce the appropriate error message
      return { type: 'init', shell: '' };
    }
    return { type: 'init', shell };
  }

  if (first === '--help' || first === '-h') {
    return { type: 'help' };
  }

  if (first === '--version' || first === '-v') {
    return { type: 'version' };
  }

  return { type: 'tui', asciiMode };
}
