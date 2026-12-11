#!/bin/bash
set -euo pipefail

KIT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
CAPTURE_DIR="$KIT_ROOT/feedback-capture"
ARTIFACTS_DIR="$CAPTURE_DIR/artifacts"
SIGNING_NOTICE="$ARTIFACTS_DIR/.pinpoint-signing-opened"
INSTALL_CONFIRMED="$ARTIFACTS_DIR/.pinpoint-install-confirmed"
INBOX_URL="http://127.0.0.1:4321/"
HEALTH_URL="${INBOX_URL}api/feedback?health=1"
OPEN_BROWSER_PID=""
SERVER_ENTRY="$CAPTURE_DIR/dist/server/entry.mjs"
force_build=0

if [[ "${1:-}" == "--help" ]]; then
  printf '%s\n' \
    "Double-click this file to prepare Pinpoint and start its Queue." \
    "The first run installs dependencies and packages the Firefox add-on." \
    "Firefox then asks you to load the add-on once; the steps are printed for you."
  exit 0
fi

if [[ -z "${FEEDBACK_PROJECT_ROOT:-}" ]]; then
  if ! FEEDBACK_PROJECT_ROOT="$(osascript -e 'POSIX path of (choose folder with prompt "Choose the website project you want Pinpoint to help with:")')"; then
    printf '%s\n' "No website project selected. Open Pinpoint again when you are ready."
    exit 1
  fi
  export FEEDBACK_PROJECT_ROOT
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  printf '%s\n' "Pinpoint requires Node.js 22.23.4 or newer and npm 9.6.5 or newer. Opening the Node.js download page."
  open "https://nodejs.org/"
  exit 1
fi
if ! node -e 'const { execFileSync } = require("node:child_process"); const meets = (actual, minimum) => { const version = actual.trim().split(".").map(Number); for (let i = 0; i < 3; i++) { if (version[i] !== minimum[i]) return version[i] > minimum[i]; } return true; }; process.exit(meets(process.versions.node, [22, 23, 4]) && meets(execFileSync("npm", ["--version"], { encoding: "utf8" }), [9, 6, 5]) ? 0 : 1);'; then
  printf '%s\n' "Your runtime is too old. Pinpoint requires Node.js 22.23.4 or newer and npm 9.6.5 or newer."
  open "https://nodejs.org/"
  exit 1
fi

cd "$KIT_ROOT"
if ! command -v code >/dev/null 2>&1 && [[ ! -x "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" ]]; then
  printf '%s\n' "Tip: Install VS Code with GitHub Copilot to process the Queue in your agent chat."
fi
PROJECT_ID="$(cd "$CAPTURE_DIR" && node -e 'const { createHash } = require("node:crypto"); const { resolve } = require("node:path"); console.log(createHash("sha256").update(resolve(process.env.FEEDBACK_PROJECT_ROOT ?? resolve(process.cwd(), ".."), "Pinpoint")).digest("hex"));')"

inbox_matches_project() {
  curl --silent --fail --max-time 2 "$HEALTH_URL" | node -e '
    let body = "";
    process.stdin.on("data", chunk => body += chunk);
    process.stdin.on("end", () => {
      try {
        const health = JSON.parse(body);
        process.exitCode = health?.app === process.argv[3] && health.extensionId === process.argv[4] && health.projectId === process.argv[1] && health.version === process.argv[2] ? 0 : 1;
      } catch {
        process.exitCode = 1;
      }
    });
  ' "$PROJECT_ID" "$EXTENSION_VERSION" "$EXTENSION_NAME" "$EXTENSION_ID"
}

EXTENSION_VERSION="$(node -p "require(process.argv[1]).version" "$CAPTURE_DIR/extension/manifest.json")"
EXTENSION_NAME="$(node -p "require(process.argv[1]).name" "$CAPTURE_DIR/extension/manifest.json")"
EXTENSION_ID="$(node -p "require(process.argv[1]).browser_specific_settings.gecko.id" "$CAPTURE_DIR/extension/manifest.json")"
PACKAGE_ZIP="$ARTIFACTS_DIR/Pinpoint_v$EXTENSION_VERSION.zip"
SIGNED_XPI="$ARTIFACTS_DIR/Pinpoint_v${EXTENSION_VERSION}_Firefox.xpi"
mkdir -p "$ARTIFACTS_DIR"

if [[ ! -x "$CAPTURE_DIR/node_modules/.bin/astro" || ! -x "$CAPTURE_DIR/node_modules/.bin/web-ext" ]]; then
  printf '\n%s\n' "Installing Pinpoint dependencies..."
  npm --prefix "$CAPTURE_DIR" ci
fi

package_needed=0
if [[ ! -f "$PACKAGE_ZIP" ]]; then
  package_needed=1
elif find "$CAPTURE_DIR/extension" -type f -newer "$PACKAGE_ZIP" -print -quit | grep -q .; then
  package_needed=1
fi

if [[ "$package_needed" == "1" ]]; then
  printf '\n%s\n' "Preparing the Firefox add-on package..."
  npm --prefix "$CAPTURE_DIR" run package:firefox
else
  npm --prefix "$CAPTURE_DIR" run name:firefox
fi

RELEASED_XPI="$KIT_ROOT/releases/Pinpoint_v${EXTENSION_VERSION}_Firefox.xpi"
if [[ ! -f "$SIGNED_XPI" && -f "$RELEASED_XPI" ]]; then
  cp "$RELEASED_XPI" "$SIGNED_XPI"
fi

signed_version=""
if [[ -f "$SIGNED_XPI" ]]; then
  if ! signed_version="$(unzip -p "$SIGNED_XPI" manifest.json | node -e 'let json = ""; process.stdin.on("data", chunk => json += chunk); process.stdin.on("end", () => { try { console.log(JSON.parse(json).version); } catch (error) { console.error("Could not read the signed add-on manifest.", error.message); process.exitCode = 1; } });')"; then
    printf '%s\n' "The signed add-on package could not be read. Replace it with a newly signed XPI."
  fi
fi
if [[ "$signed_version" != "$EXTENSION_VERSION" ]]; then
  MANIFEST_FILE="$CAPTURE_DIR/extension/manifest.json"
  printf '\n%s\n' \
    "Add Pinpoint to Firefox (about one minute):" \
    "  1. In the Firefox tab that opens, click 'Load Temporary Add-on...'" \
    "  2. Choose the file that Finder highlights (manifest.json)" \
    "  3. Click the puzzle icon in Firefox and pin Pinpoint to the toolbar" \
    "Firefox forgets temporary add-ons when it quits. Just run this launcher again, or see the README for a permanent install."
  if [[ ! -f "$SIGNING_NOTICE" ]] || [[ "$(cat "$SIGNING_NOTICE")" != "$EXTENSION_VERSION" ]]; then
    open -a Firefox "about:debugging#/runtime/this-firefox" || open "https://www.mozilla.org/firefox/"
    open -R "$MANIFEST_FILE"
    printf '%s\n' "$EXTENSION_VERSION" > "$SIGNING_NOTICE"
  fi
elif [[ ! -f "$INSTALL_CONFIRMED" ]] || [[ "$(cat "$INSTALL_CONFIRMED")" != "$EXTENSION_VERSION" ]]; then
  printf '\n%s\n' \
    "Install the signed Pinpoint add-on in Firefox:" \
    "Drag the revealed XPI into Firefox's Add-ons Manager, or use its gear menu > Install Add-on From File..."
  open -a Firefox "about:addons" || printf '%s\n' "Open Firefox's Add-ons Manager manually to install the XPI."
  open -R "$SIGNED_XPI"
  if osascript -e 'display dialog "Install Pinpoint in Firefox, then click Done." buttons {"Later", "Done"} default button "Done" cancel button "Later"'; then
    printf '%s\n' "$EXTENSION_VERSION" > "$INSTALL_CONFIRMED"
  fi
fi

if inbox_matches_project; then
  printf '\n%s\n' "Pinpoint is already running for this project. Opening the existing Queue."
  open -a Firefox "$INBOX_URL" || open "$INBOX_URL"
  exit 0
elif curl --silent --max-time 2 "$INBOX_URL" >/dev/null 2>&1; then
  health="$(curl --silent --fail --max-time 2 "$HEALTH_URL" || true)"
  if ! printf '%s' "$health" | node -e '
    let body = "";
    process.stdin.on("data", chunk => body += chunk);
    process.stdin.on("end", () => {
      try {
        const value = JSON.parse(body);
        process.exitCode = value.app === process.argv[1] && value.extensionId === process.argv[2] && typeof value.projectId === "string" && value.projectId ? 0 : 1;
      } catch { process.exitCode = 1; }
    });
  ' "$EXTENSION_NAME" "$EXTENSION_ID"; then
    printf '%s\n' "Another service is using Pinpoint's port. Stop the existing service before launching this project's Pinpoint."
    osascript -e 'display alert "Pinpoint could not start" message "Another service is using its local connection. Pinpoint did not stop it. Close that service and try again."'
    exit 1
  fi
  pid="$(lsof -nP -iTCP:4321 -sTCP:LISTEN -t 2>/dev/null || true)"
  process_command="$(ps -p "$pid" -o command= 2>/dev/null || true)"
  process_owner="$(ps -p "$pid" -o user= 2>/dev/null | xargs || true)"
  process_directory="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' || true)"
  node_binary="${process_command%" $CAPTURE_DIR/scripts/start.mjs"}"
  if [[ ! "$pid" =~ ^[0-9]+$ || "$process_owner" != "$(id -un)" || "$process_directory" != "$CAPTURE_DIR" || ( "$process_command" != "node scripts/start.mjs" && "$process_command" != "node $CAPTURE_DIR/scripts/start.mjs" && ( "$process_command" != *" $CAPTURE_DIR/scripts/start.mjs" || "$node_binary" != /* || "${node_binary##*/}" != "node" ) ) ]]; then
    printf '%s\n' "A different Pinpoint installation is running. Stop the existing service before launching this project's Pinpoint."
    osascript -e 'display alert "Another Pinpoint is running" message "Pinpoint could not safely identify its Queue. Close the other Pinpoint launcher and try again. Your saved fixes are safe."'
    exit 1
  fi
  if ! osascript -e 'display dialog "Pinpoint needs to restart its current Queue to use your chosen project and the latest version. Saved fixes will not be deleted." buttons {"Cancel", "Restart Queue"} default button "Restart Queue" cancel button "Cancel"'; then
    printf '%s\n' "The existing Queue was left running."
    exit 1
  fi
  current_pid="$(lsof -nP -iTCP:4321 -sTCP:LISTEN -t 2>/dev/null || true)"
  current_health="$(curl --silent --fail --max-time 2 "$HEALTH_URL" || true)"
  if [[ "$current_pid" != "$pid" || "$current_health" != "$health" || "$(ps -p "$pid" -o command= 2>/dev/null || true)" != "$process_command" || "$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' || true)" != "$CAPTURE_DIR" ]]; then
    printf '%s\n' "The Queue changed before it could be restarted. Nothing was stopped; open Pinpoint and try again."
    osascript -e 'display alert "Queue changed" message "Nothing was stopped. Open Pinpoint and try again."'
    exit 1
  fi
  if ! kill "$pid"; then
    printf '%s\n' "The existing Queue could not be stopped. Nothing was rebuilt."
    osascript -e 'display alert "Queue could not restart" message "The existing Queue could not be stopped. Nothing was rebuilt."'
    exit 1
  fi
  for ((attempt = 0; attempt < 30; attempt++)); do
    if ! lsof -nP -iTCP:4321 -sTCP:LISTEN -t >/dev/null 2>&1; then break; fi
    sleep 1
  done
  if lsof -nP -iTCP:4321 -sTCP:LISTEN -t >/dev/null 2>&1; then
    printf '%s\n' "The Queue did not stop. Nothing was rebuilt; try again after it has closed."
    osascript -e 'display alert "Queue is still closing" message "Nothing was rebuilt. Wait a moment, then open Pinpoint again."'
    exit 1
  fi
  force_build=1
fi

if [[ "$force_build" == "1" || ! -f "$SERVER_ENTRY" ]] || find "$CAPTURE_DIR/src" "$CAPTURE_DIR/extension" "$CAPTURE_DIR/astro.config.mjs" "$CAPTURE_DIR/tsconfig.json" "$CAPTURE_DIR/package.json" "$CAPTURE_DIR/package-lock.json" "$CAPTURE_DIR/scripts/start.mjs" -type f -newer "$SERVER_ENTRY" -print -quit | grep -q .; then
  printf '\n%s\n' "Building the production Pinpoint Queue..."
  npm --prefix "$CAPTURE_DIR" run build
fi

cleanup() {
  if [[ -n "$OPEN_BROWSER_PID" ]]; then
    kill "$OPEN_BROWSER_PID" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

(
  for ((attempt = 0; attempt < 30; attempt++)); do
    if inbox_matches_project; then
      open -a Firefox "$INBOX_URL" || open "$INBOX_URL"
      exit 0
    fi
    sleep 1
  done
  printf '%s\n' "Pinpoint did not become ready. Check this Terminal window for startup errors."
  exit 1
) &
OPEN_BROWSER_PID=$!

printf '\n%s\n' "Starting Pinpoint. Keep this Terminal window open while you use it." \
  "Press Ctrl+C here when you are finished."
PORT=4321 npm --prefix "$CAPTURE_DIR" start
