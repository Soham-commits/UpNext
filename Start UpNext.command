#!/bin/sh
# Run the project copy against the same local database as the live preview.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "Install Node.js 24 or newer from https://nodejs.org/ first."
elif [ -f start.mjs ]; then
  node start.mjs && exit 0
elif command -v npm >/dev/null && [ -f package-lock.json ]; then
  if [ -d node_modules ] || npm ci; then
    npm run local && exit 0
  fi
else
  echo "Open the complete project folder with npm installed, or use the extracted UpNext-local ZIP."
fi
echo "Press Return to close this window."
read -r answer
exit 1
