import type { KeyEvent, KeyAction } from '../types.ts';

/**
 * Decodes a raw terminal input buffer/string, yielding individual KeyEvents.
 * This handles printable characters as well as control codes.
 */
export function* decodeKeys(buffer: Buffer | string): Generator<KeyEvent> {
  const str = typeof buffer === 'string' ? buffer : buffer.toString('utf-8');

  let i = 0;
  while (i < str.length) {
    const code = str.charCodeAt(i);

    if (code === 27) {
      // '\u001b' (Escape)
      // Check for arrow keys: Esc + '[' + 'A'/'B'/'C'/'D'
      if (i + 2 < str.length && str[i + 1] === '[') {
        const arrow = str[i + 2];
        if (arrow === 'A') {
          yield { action: 'UP' };
          i += 3;
          continue;
        }
        if (arrow === 'B') {
          yield { action: 'DOWN' };
          i += 3;
          continue;
        }
        if (arrow === 'C') {
          yield { action: 'RIGHT' };
          i += 3;
          continue;
        }
        if (arrow === 'D') {
          yield { action: 'LEFT' };
          i += 3;
          continue;
        }
      }
      // Standalone Esc key
      yield { action: 'ESCAPE' };
      i++;
    } else if (code === 13 || code === 10) {
      yield { action: 'ENTER' };
      i++;
    } else if (code === 127 || code === 8) {
      yield { action: 'BACKSPACE' };
      i++;
    } else if (code === 3) {
      yield { action: 'QUIT' };
      i++;
    } else {
      const char = str[i];
      if (code >= 32 && code <= 126) {
        yield { action: 'CHAR', char };
      } else {
        yield { action: 'UNKNOWN' };
      }
      i++;
    }
  }
}

/**
 * Legacy compatibility wrapper for parsing a single key action.
 */
export function parseKey(buffer: Buffer | string): KeyAction {
  const generator = decodeKeys(buffer);
  const result = generator.next();
  return result.done ? 'UNKNOWN' : result.value.action;
}
