import { describe, expect, test } from 'bun:test';
import type { NavigatorState } from '../../src/tui/navigator.ts';
import { getVisibleHeight, renderFrame, truncatePath } from '../../src/tui/renderer.ts';

describe('TUI Renderer', () => {
  test('truncatePath helper', () => {
    expect(truncatePath('/short/path', 20)).toBe('/short/path');
    expect(truncatePath('/very/long/path/name/exceeding/limit', 20)).toBe('...e/exceeding/limit');
  });

  test('getVisibleHeight helper', () => {
    expect(getVisibleHeight(24)).toBe(19);
    expect(getVisibleHeight(10)).toBe(5);
    expect(getVisibleHeight(4)).toBe(1);
  });

  test('renders 3-column frame correctly (Nerd Fonts)', () => {
    const dummyState: NavigatorState = {
      currentDir: '/home/user/project',
      items: [
        { name: '..', absolutePath: '/home/user', isDirectory: true },
        { name: 'src', absolutePath: '/home/user/project/src', isDirectory: true },
        { name: 'README.md', absolutePath: '/home/user/project/README.md', isDirectory: false },
      ],
      selectedIndex: 1, // 'src' is selected
      scrollOffset: 0,
      searchActive: false,
      searchQuery: '',
    };

    const frame = renderFrame(dummyState, 80, 10);

    expect(frame).toContain('ODYSSEY');
    expect(frame).toContain('/home/user/project');

    // Contains folder listing
    expect(frame).toContain('src');
    expect(frame).toContain('README.md');

    // Headers should contain columns
    expect(frame).toContain('PARENTS');
    expect(frame).toContain('CONTENTS');
    expect(frame).toContain('PREVIEW');
  });

  test('renders 3-column frame correctly (ASCII Fallback)', () => {
    const dummyState: NavigatorState = {
      currentDir: '/home/user/project',
      items: [
        { name: '..', absolutePath: '/home/user', isDirectory: true },
        { name: 'src', absolutePath: '/home/user/project/src', isDirectory: true },
        { name: 'README.md', absolutePath: '/home/user/project/README.md', isDirectory: false },
      ],
      selectedIndex: 1,
      scrollOffset: 0,
      searchActive: false,
      searchQuery: '',
    };

    const frame = renderFrame(dummyState, 80, 10, true);

    expect(frame).toContain('ODYSSEY');
    expect(frame).toContain('[D] src');
    expect(frame).toContain('[F] README.md');
  });

  test('renders search overlay correctly', () => {
    const dummyState: NavigatorState = {
      currentDir: '/home/user/project',
      items: [
        { name: 'README.md', absolutePath: '/home/user/project/README.md', isDirectory: false },
      ],
      selectedIndex: 0,
      scrollOffset: 0,
      searchActive: true,
      searchQuery: 'read',
    };

    const frame = renderFrame(dummyState, 80, 12);
    expect(frame).toContain('SEARCH: read');
  });
});
