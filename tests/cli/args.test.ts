import { describe, expect, test } from 'bun:test';
import { parseArgs } from '../../src/cli/args.ts';

describe('cli argument parsing', () => {
  test('defaults to TUI mode with no arguments', () => {
    const cmd = parseArgs(['bun', 'main.ts']);
    expect(cmd.type).toBe('tui');
  });

  test('parses help command options', () => {
    expect(parseArgs(['bun', 'main.ts', '--help']).type).toBe('help');
    expect(parseArgs(['bun', 'main.ts', '-h']).type).toBe('help');
  });

  test('parses version command options', () => {
    expect(parseArgs(['bun', 'main.ts', '--version']).type).toBe('version');
    expect(parseArgs(['bun', 'main.ts', '-v']).type).toBe('version');
  });

  test('parses init script options', () => {
    const cmd1 = parseArgs(['bun', 'main.ts', 'init', 'zsh']);
    expect(cmd1.type).toBe('init');
    if (cmd1.type === 'init') {
      expect(cmd1.shell).toBe('zsh');
    }

    const cmd2 = parseArgs(['bun', 'main.ts', 'init']);
    expect(cmd2.type).toBe('init');
    if (cmd2.type === 'init') {
      expect(cmd2.shell).toBe('');
    }
  });

  test('treats arbitrary unknown arguments as TUI mode', () => {
    expect(parseArgs(['bun', 'main.ts', 'some-path']).type).toBe('tui');
  });
});
