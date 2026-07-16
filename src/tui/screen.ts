import { ALTERNATE_SCREEN_OFF, ALTERNATE_SCREEN_ON, CURSOR_HIDE, CURSOR_SHOW } from './ansi.ts';
import { Navigator } from './navigator.ts';
import { getVisibleHeight, renderFrame } from './renderer.ts';

/**
 * Orchestrates the TUI lifecycle by composing Navigator (state) and Renderer (output).
 *
 * Responsibilities:
 * - Manages the alternate screen buffer and cursor visibility
 * - Listens for terminal resize events
 * - Delegates navigation commands to Navigator
 * - Delegates rendering to the pure renderFrame function
 */
export class Screen {
  private navigator: Navigator;
  private terminalWidth = 80;
  private terminalHeight = 24;
  private onConfirmCallback: (dirPath: string) => void;
  private onCancelCallback: () => void;

  constructor(initialDir: string, onConfirm: (dirPath: string) => void, onCancel: () => void) {
    this.onConfirmCallback = onConfirm;
    this.onCancelCallback = onCancel;

    this.updateTerminalSize();
    this.navigator = new Navigator(initialDir);
    this.navigator.setVisibleHeight(getVisibleHeight(this.terminalHeight));
  }

  /**
   * Initializes the alternate screen buffer, hides the cursor,
   * binds the resize listener, and renders the first frame.
   *
   * Note: We write the UI to stderr because stdout is captured
   * by the shell wrapper function (e.g. `dest=$(ody)`).
   */
  public init(): void {
    process.stderr.write(ALTERNATE_SCREEN_ON);
    process.stderr.write(CURSOR_HIDE);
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
    this.onConfirmCallback(this.navigator.getCurrentDir());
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
    const frame = renderFrame(this.navigator.state, this.terminalWidth, this.terminalHeight);
    process.stderr.write(frame);
  }
}
