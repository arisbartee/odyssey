# Odyssey 📂

A lightweight, full-screen Terminal User Interface (TUI) directory navigator implemented in TypeScript and powered by the Bun runtime. Compiled to a single, zero-dependency standalone binary for rapid startup and execution.

Odyssey is designed specifically as an interactive, visual replacement for the native `cd` command. Unlike traditional file managers, it doesn't support file manipulation, deletion, metadata viewing, or rendering. It focuses solely on helping you "teleport" your shell to target folders instantly.

![Odyssey UI Mockup](hero.png)

## Features

- **Blazing Fast Startup**: Starts rendering in `< 5ms` with zero-dependency native implementation.
- **Strict Visual Scope**: Displays only folder trees and files.
- **Context Isolation**: File details and contents are hidden. Pressing enter on a file selects its containing directory.
- **Spatial Awareness**: Remembers navigation history; going back highlights the folder you just exited.
- **Zero-Dependency Core**: Uses standard ANSI escape codes for drawing, meaning no bloated rendering libraries.
- **Self-Contained Binary**: A single `odyssey` executable with built-in shell integration — no wrapper scripts needed.

## Keybindings

| Key | Action |
| --- | --- |
| `Up / Down` | Move selection cursor vertically |
| `Left Arrow` | Navigate up to the parent directory (`..`) |
| `Right Arrow` | Open the currently highlighted directory |
| `Enter` | **Accept & Execute**: Exit and `cd` to the directory you're currently viewing |
| `Esc / q` | **Abort**: Exit immediately without changing directory |

## Installation

### 1. Build

```bash
bun install
bun run build
```

This produces a self-contained macOS binary at `dist/odyssey`.

### 2. Install

Copy the binary to your local bin directory:

```bash
cp dist/odyssey ~/bin/
```

> Make sure `~/bin` is on your `$PATH` (e.g. add `export PATH="$HOME/bin:$PATH"` to your shell config if it isn't).

### 3. Shell Setup

Add **one line** to your shell configuration. The binary generates the integration code itself:

**Zsh** (`~/.zshrc`):
```bash
eval "$(odyssey init zsh)"
```

**Bash** (`~/.bashrc`):
```bash
eval "$(odyssey init bash)"
```

**Fish** (`~/.config/fish/config.fish`):
```fish
odyssey init fish | source
```



### 4. Use

Open a new terminal (or `source` your config), then:

```bash
ody
```

That's it. Navigate with arrow keys, press `Enter` to teleport, `Esc` to cancel.

## CLI Reference

```
odyssey              Launch the interactive navigator
odyssey init <shell> Print shell integration code (zsh, bash, fish)
odyssey --help       Show help
odyssey --version    Show version
```

## Development

Run from source:

```bash
bun run dev
```

Run tests:

```bash
bun test
```

Clean build artifacts:

```bash
bun run clean
```
