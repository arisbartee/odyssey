import { VERSION, getHelpText, getInitUsageText, parseArgs } from './cli/index.ts';
import { generateInitScript } from './shell/index.ts';
import { Screen, decodeKeys } from './tui/index.ts';

// --- CLI Argument Handling ---
const command = parseArgs(process.argv);

switch (command.type) {
  case 'init': {
    const shell = command.shell;
    if (!shell) {
      process.stderr.write(getInitUsageText());
      process.exit(1);
    }

    try {
      // Use execPath to get the real on-disk binary path (not Bun's internal /$bunfs/ path)
      const binaryPath = process.execPath;
      process.stdout.write(generateInitScript(shell, binaryPath));
      process.exit(0);
    } catch (err) {
      if (err instanceof Error) {
        process.stderr.write(`Error: ${err.message}\n`);
      } else {
        process.stderr.write('An unknown error occurred during initialization\n');
      }
      process.exit(1);
    }
    break;
  }
  case 'help':
    process.stderr.write(getHelpText());
    process.exit(0);
    break;
  case 'version':
    process.stdout.write(`${VERSION}\n`);
    process.exit(0);
    break;
  case 'tui':
    runInteractiveTui();
    break;
}

// --- Interactive TUI Mode ---
function runInteractiveTui(): void {
  const initialDir = process.cwd();

  const screen = new Screen(
    initialDir,
    (confirmedPath) => {
      screen.cleanup();
      process.stdout.write(confirmedPath);
      process.exit(0);
    },
    () => {
      screen.cleanup();
      process.exit(0);
    },
  );

  // Initialize raw mode and render screen
  screen.init();

  // Configure stdin raw mode
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
  }
  process.stdin.resume();
  process.stdin.setEncoding('utf8');

  const onData = (keyBuffer: Buffer | string) => {
    for (const action of decodeKeys(keyBuffer)) {
      switch (action) {
        case 'UP':
          screen.navigateUp();
          break;
        case 'DOWN':
          screen.navigateDown();
          break;
        case 'LEFT':
          screen.navigateLeft();
          break;
        case 'RIGHT':
          screen.navigateRight();
          break;
        case 'ENTER':
          screen.confirm();
          break;
        case 'ESCAPE':
        case 'QUIT':
          screen.cancel();
          break;
        default:
          // Ignore other keys
          break;
      }
    }
  };

  process.stdin.on('data', onData);

  // Handle termination signals gracefully
  const onSignal = () => {
    screen.cleanup();
    process.exit(0);
  };

  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
}
