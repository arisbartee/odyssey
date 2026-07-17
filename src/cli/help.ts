/** Application version — single source of truth. */
export const VERSION = '0.5.0';

/** Returns the help text for the CLI. */
export function getHelpText(): string {
  return (
    'Odyssey — a visual directory navigator for the terminal\n\n' +
    'Usage:\n' +
    '  odyssey              Launch the interactive navigator\n' +
    '  odyssey init <shell> Print shell integration code\n' +
    '  odyssey --help       Show this help message\n' +
    '  odyssey --version    Show version\n\n' +
    'Options:\n' +
    '  --ascii              Force ASCII iconography mode (no Nerd Fonts)\n\n' +
    'Shell setup:\n' +
    '  Add to ~/.zshrc:   eval "$(odyssey init zsh)"\n' +
    '  Add to ~/.bashrc:  eval "$(odyssey init bash)"\n' +
    '  Add to config.fish: odyssey init fish | source\n\n' +
    'Then use `ody` to navigate directories.\n'
  );
}

/** Returns the usage text shown when `odyssey init` is called without a shell argument. */
export function getInitUsageText(): string {
  return (
    'Usage: odyssey init <shell>\n\n' +
    'Supported shells:\n' +
    '  zsh    - eval "$(odyssey init zsh)"\n' +
    '  bash   - eval "$(odyssey init bash)"\n' +
    '  fish   - odyssey init fish | source\n'
  );
}
