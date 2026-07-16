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
    expect(parseKey('q')).toBe('QUIT');
    expect(parseKey('Q')).toBe('QUIT');
    expect(parseKey('\u0003')).toBe('QUIT');
  });

  test('decodes unknown keys', () => {
    expect(parseKey('x')).toBe('UNKNOWN');
    expect(parseKey('123')).toBe('UNKNOWN');
  });

  test('decodes multiple coalesced keys', () => {
    const keys = Array.from(decodeKeys('\u001b[A\u001b[B\r'));
    expect(keys).toEqual(['UP', 'DOWN', 'ENTER']);
  });
});
