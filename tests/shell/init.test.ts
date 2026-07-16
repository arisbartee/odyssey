import { describe, expect, test } from 'bun:test';
import { generateInitScript } from '../../src/shell/init.ts';

describe('shell script generation', () => {
  const dummyPath = '/usr/local/bin/odyssey';

  test('generates valid zsh configuration', () => {
    const script = generateInitScript('zsh', dummyPath);
    expect(script).toContain('ody()');
    expect(script).toContain(dummyPath);
    expect(script).toContain('cd "$dest"');
  });

  test('generates valid bash configuration', () => {
    const script = generateInitScript('bash', dummyPath);
    expect(script).toContain('ody()');
    expect(script).toContain(dummyPath);
    expect(script).toContain('cd "$dest"');
  });

  test('generates valid fish configuration', () => {
    const script = generateInitScript('fish', dummyPath);
    expect(script).toContain('function ody');
    expect(script).toContain(dummyPath);
    expect(script).toContain('cd "$dest"');
  });

  test('throws error for unsupported shells', () => {
    expect(() => generateInitScript('powershell', dummyPath)).toThrow();
    expect(() => generateInitScript('', dummyPath)).toThrow();
  });
});
