import { ALTERNATE_SCREEN_OFF, ALTERNATE_SCREEN_ON, CURSOR_HIDE, CURSOR_SHOW } from './ansi.ts';
import { Navigator } from './navigator.ts';
import { getVisibleHeight, renderFrame } from './renderer.ts';
import type { KeyEvent } from '../types.ts';

/**
 * Orchestrates the TUI lifecycle by composing Navigator (state) and Renderer (output).
 */
export class Screen {
  private navigator: Navigator;
  private terminalWidth = 80;
  private terminalHeight = 24;
  private onConfirmCallback: (dirPath: string) => void;
  private onCancelCallback: () => void;
  private asciiMode = false;

  constructor(
    initialDir: string,
    onConfirm: (dirPath: string) => void,
    onCancel: () => void,
    asciiMode = false
  ) {
    this.onConfirmCallback = onConfirm;
    this.onCancelCallback = onCancel;
    this.asciiMode = asciiMode;

    this.updateTerminalSize();
    this.navigator = new Navigator(initialDir);
    this.navigator.setVisibleHeight(getVisibleHeight(this.terminalHeight));
  }

  /**
   * Initializes the alternate screen buffer, hides the cursor,
   * binds the resize listener, and renders the first frame.
   */
  public init(): void {
    process.stderr.write(ALTERNATE_SCREEN_ON);
    process.stderr.write(CURSOR_HIDE);
    // Fill background with Slate Dark (#0B0F19)
    process.stderr.write('\u001b[48;2;11;15;25m\u001b[2J');
    process.stderr.on('resize', this.handleResize);
    this.render();
  }

  /**
   * Restores the terminal: shows cursor, exits alternate screen,
   * and removes the resize listener.
   */
  public cleanup(): void {
    process.stderr.removeListener('resize', this.handleResize);
    process.stderr.write(CURSOR_SHOW);
    process.stderr.write(ALTERNATE_SCREEN_OFF);
  }

  // --- Input Router ---

  public handleInput(event: KeyEvent): void {
    const state = this.navigator.state;
    if (state.searchActive) {
      switch (event.action) {
        case 'UP':
          this.navigator.moveUp();
          this.render();
          break;
        case 'DOWN':
          this.navigator.moveDown();
          this.render();
          break;
        case 'ENTER':
          this.confirm();
          break;
        case 'ESCAPE':
          this.navigator.exitSearch();
          this.render();
          break;
        case 'BACKSPACE':
          this.navigator.updateSearchQuery(state.searchQuery.slice(0, -1));
          this.render();
          break;
        case 'QUIT':
          this.cancel();
          break;
        case 'CHAR':
          if (event.char) {
            this.navigator.updateSearchQuery(state.searchQuery + event.char);
            this.render();
          }
          break;
      }
    } else {
      switch (event.action) {
        case 'UP':
          this.navigateUp();
          break;
        case 'DOWN':
          this.navigateDown();
          break;
        case 'LEFT':
          this.navigateLeft();
          break;
        case 'RIGHT':
          this.navigateRight();
          break;
        case 'ENTER':
          this.confirm();
          break;
        case 'ESCAPE':
        case 'QUIT':
          this.cancel();
          break;
        case 'CHAR':
          if (event.char === 'q' || event.char === 'Q') {
            this.cancel();
          } else if (event.char === '/') {
            this.navigator.enterSearch();
            this.render();
          }
          break;
      }
    }
  }

  // --- Navigation Commands ---

  public navigateUp(): void {
    if (this.navigator.moveUp()) {
      this.render();
    }
  }

  public navigateDown(): void {
    if (this.navigator.moveDown()) {
      this.render();
    }
  }

  public navigateLeft(): void {
    if (this.navigator.moveToParent()) {
      this.render();
    }
  }

  public navigateRight(): void {
    if (this.navigator.enterSelected()) {
      this.render();
    }
  }

  public confirm(): void {
    const state = this.navigator.state;
    // When confirming path in search mode, select the highlighted match path
    const selected = state.items[state.selectedIndex];
    if (selected) {
      this.onConfirmCallback(selected.absolutePath);
    } else {
      this.onConfirmCallback(this.navigator.getCurrentDir());
    }
  }

  public cancel(): void {
    this.onCancelCallback();
  }

  // --- Internal ---

  private updateTerminalSize(): void {
    this.terminalWidth = process.stderr.columns || 80;
    this.terminalHeight = process.stderr.rows || 24;
  }

  private handleResize = (): void => {
    this.updateTerminalSize();
    this.navigator.setVisibleHeight(getVisibleHeight(this.terminalHeight));
    this.render();
  };

  private render(): void {
    const frame = renderFrame(
      this.navigator.state,
      this.terminalWidth,
      this.terminalHeight,
      this.asciiMode
    );
    process.stderr.write(frame);
  }
}
