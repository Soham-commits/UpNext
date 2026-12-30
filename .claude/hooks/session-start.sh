#!/bin/bash
# Cloud sessions only: install dependencies and a pinned ripwire, enable the pre-push check, print a code map.
set -euo pipefail
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}"

hashes=node_modules/.session-start.sha256
if ! sha256sum --check --status "$hashes" 2>/dev/null; then
  rm -f "$hashes"
  npm install --no-save --no-audit --no-fund >&2
  sha256sum .claude/hooks/session-start.sh package.json package-lock.json > "$hashes"
fi

git config core.hooksPath .githooks

# ripwire is a helper: if it cannot be installed, say so and let the session start.
export PATH="$HOME/.local/bin:$PATH"
install_ripwire() (
  set -e
  [ "$(uname -m)" = x86_64 ]
  name=ripwire-0.7.3-linux-x64
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL -o "$tmp/a.tar.gz" "https://github.com/redhat-et/ripwire/releases/download/v0.7.3/$name.tar.gz"
  echo "96d9d14467af645f0d1183a19b52b71292d02b59e28fbcac1cd6c508c07df14b  $tmp/a.tar.gz" | sha256sum --check --status
  tar -xzf "$tmp/a.tar.gz" -C "$tmp"
  mkdir -p "$HOME/.local/bin" "$HOME/.local/share/ripwire"
  cp -r "$tmp/$name/skills" "$tmp/$name/hooks" "$HOME/.local/share/ripwire/"
  install -m 755 "$tmp/$name/ripwire" "$HOME/.local/bin/ripwire"
  bash "$HOME/.local/share/ripwire/skills/install.sh" --no-hook-workflow --no-locator-agent >&2
)
if ! command -v ripwire >/dev/null; then
  install_ripwire || { echo "ripwire could not be installed; search the code directly."; exit 0; }
fi
[ -z "${CLAUDE_ENV_FILE:-}" ] || echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$CLAUDE_ENV_FILE"

echo "Code map from ripwire (top symbols; see CLAUDE.md for queries):"
ripwire . --top-k=60 || echo "ripwire map failed."
