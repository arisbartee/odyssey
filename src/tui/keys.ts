import type { KeyAction } from '../types.ts';

/**
 * Decodes a raw terminal input buffer/string, yielding individual KeyActions.
 * This handles coalesced keys correctly when multiple keys are sent in a single chunk.
 */
export function* decodeKeys(buffer: Buffer | string): Generator<KeyAction> {
  const str = typeof buffer === 'string' ? buffer : buffer.toString('utf-8');

  let i = 0;
  while (i < str.length) {
    if (str.charCodeAt(i) === 27) {
      // '\u001b' (Escape)
      // Check for arrow keys: Esc + '[' + 'A'/'B'/'C'/'D'
      if (i + 2 < str.length && str[i + 1] === '[') {
        const code = str[i + 2];
        if (code === 'A') {
          yield 'UP';
          i += 3;
          continue;
        }
        if (code === 'B') {
          yield 'DOWN';
          i += 3;
          continue;
        }
        if (code === 'C') {
          yield 'RIGHT';
          i += 3;
          continue;
        }
        if (code === 'D') {
          yield 'LEFT';
          i += 3;
          continue;
        }
      }
      // If it's a standalone Esc key
      yield 'ESCAPE';
      i++;
    } else {
      const char = str[i];
      if (char === '\r' || char === '\n') {
        yield 'ENTER';
      } else if (char === 'q' || char === 'Q' || char === '\u0003') {
        // q, Q, or Ctrl+C
        yield 'QUIT';
      } else {
        yield 'UNKNOWN';
      }
      i++;
    }
  }
}

/**
 * Legacy compatibility wrapper for parsing a single key.
 */
export function parseKey(buffer: Buffer | string): KeyAction {
  const generator = decodeKeys(buffer);
  const result = generator.next();
  return result.done ? 'UNKNOWN' : result.value;
}
