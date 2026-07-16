/**
 * Generates shell integration code for the given shell.
 * The generated code defines an `ody` function that invokes the odyssey binary,
 * captures its stdout, and performs `cd` in the parent shell context.
 */
export function generateInitScript(shell: string, binaryPath: string): string {
  switch (shell) {
    case 'zsh':
    case 'bash':
      return generatePosixInit(binaryPath);
    case 'fish':
      return generateFishInit(binaryPath);
    default:
      throw new Error(`Unsupported shell "${shell}".\nSupported shells: zsh, bash, fish`);
  }
}

function generatePosixInit(binaryPath: string): string {
  return `# Odyssey shell integration
# Add this to your shell config: eval "$(${binaryPath} init zsh)"

ody() {
  local dest
  dest="$("${binaryPath}")"
  if [ -n "$dest" ]; then
    cd "$dest" || return
  fi
}
`;
}

function generateFishInit(binaryPath: string): string {
  return `# Odyssey shell integration
# Add this to your shell config: ${binaryPath} init fish | source

function ody
  set -l dest ("${binaryPath}")
  if test -n "$dest"
    cd "$dest"
  end
end
`;
}
