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
    expect(getVisibleHeight(4)).toBe(1); // Min value is 1
  });

  test('renders frames correctly', () => {
    const dummyState: NavigatorState = {
      currentDir: '/home/user/project',
      items: [
        { name: '..', absolutePath: '/home/user', isDirectory: true },
        { name: 'src', absolutePath: '/home/user/project/src', isDirectory: true },
        { name: 'README.md', absolutePath: '/home/user/project/README.md', isDirectory: false },
      ],
      selectedIndex: 1, // 'src' is selected
      scrollOffset: 0,
    };

    const frame = renderFrame(dummyState, 80, 10);

    // Verify ANSI sequences or content features
    expect(frame).toContain('ODYSSEY');
    expect(frame).toContain('/home/user/project');

    // Contains folder listings
    expect(frame).toContain('📁 ..');
    expect(frame).toContain('📁 src');
    expect(frame).toContain('📄 README.md');

    // 'src' is selected, so it should have the cursor '▸'
    expect(frame).toContain('▸ 📁 src');

    // '..' is not selected, so it should have normal listing spaces
    expect(frame).toContain('   📁 ../');

    // Status bar is present
    expect(frame).toContain('Navigate');
    expect(frame).toContain('Parent');
    expect(frame).toContain('Open');
    expect(frame).toContain('Select');
    expect(frame).toContain('Quit');
  });
});
