import { describe, expect, test } from 'bun:test';
import { decodeKeys, parseKey } from '../../src/tui/keys.ts';

describe('key parsing', () => {
  test('decodes arrow keys', () => {
    expect(parseKey('\u001b[A')).toBe('UP');
    expect(parseKey('\u001b[B')).toBe('DOWN');
    expect(parseKey('\u001b[C')).toBe('RIGHT');
    expect(parseKey('\u001b[D')).toBe('LEFT');
  });

  test('decodes action keys', () => {
    expect(parseKey('\r')).toBe('ENTER');
    expect(parseKey('\n')).toBe('ENTER');
    expect(parseKey('\u001b')).toBe('ESCAPE');
    expect(parseKey('\u0003')).toBe('QUIT');
    expect(parseKey('\u007f')).toBe('BACKSPACE');
    expect(parseKey('\b')).toBe('BACKSPACE');
  });

  test('decodes character keys', () => {
    const keys = Array.from(decodeKeys('aB/'));
    expect(keys).toEqual([
      { action: 'CHAR', char: 'a' },
      { action: 'CHAR', char: 'B' },
      { action: 'CHAR', char: '/' },
    ]);
  });

  test('decodes multiple coalesced keys', () => {
    const keys = Array.from(decodeKeys('\u001b[A\u001b[B\r'));
    expect(keys).toEqual([
      { action: 'UP' },
      { action: 'DOWN' },
      { action: 'ENTER' },
    ]);
  });
});
