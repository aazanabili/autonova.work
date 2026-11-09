#!/bin/bash
set -e

APP_NAME="autonova"
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# The port the app listens on. The production VPS uses 80, which needs
# CAP_NET_BIND_SERVICE (granted to the node binary by `setup`). A desktop or
# WSL box can run the same app unprivileged with:  PORT=3000 ./server.sh start
PORT="${PORT:-80}"

# Never let git wait on a password prompt: without this, a missing SSH key
# turns `deploy` into a silent hang.
export GIT_TERMINAL_PROMPT=0
export GIT_SSH_COMMAND="${GIT_SSH_COMMAND:-ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new}"

usage() {
  echo ""
  echo "AutoNova Server Control"
  echo "========================"
  echo ""
  echo "Usage: $0 <command>"
  echo ""
  echo "Commands:"
  echo "  start       Start the application"
  echo "  stop        Stop the application"
  echo "  restart     Restart the application"
  echo "  rebuild     Clean the build cache, rebuild from scratch, and restart"
  echo "  down        Stop and remove the running app (data is kept)"
  echo "  status      Show application status"
  echo "  logs        Tail application logs (Ctrl+C to exit)"
  echo "  deploy      Pull latest code, rebuild, and restart"
  echo "  setup       Initial server setup (install deps, build, configure PM2)"
  echo ""
  echo "Environment:"
  echo "  PORT        Listen port (default 80; use 3000 on WSL/desktop)"
  echo ""
}

cd "$SCRIPT_DIR"

# Windows (Git Bash / MSYS) has no init system and its port 80 needs an
# elevated shell — and it collides with the WSL relay that forwards port 80
# from a running distro.
is_windows() {
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*) return 0 ;;
    *) return 1 ;;
  esac
}

# `pm2 start` twice creates a SECOND entry with the same name — the old one
# then sits in "stopped" and every later restart/stop addresses both.
# `pm2 restart` also re-uses the ORIGINAL command line, so a changed PORT is
# invisible to it: the port is recorded next to the data and a mismatch
# recreates the process instead of silently restarting on the old port.
PORT_RECORD="$SCRIPT_DIR/data/.pm2-port"

start_app() {
  if is_windows && [ "$PORT" -lt 1024 ]; then
    echo "NOTE: binding port $PORT on Windows needs an elevated shell, and the port may"
    echo "      already be answered by WSL's relay while a distro is running."
    echo "      If the process shows 'online' but serves nothing: PORT=3000 ./server.sh start"
  fi

  local recorded=""
  [ -f "$PORT_RECORD" ] && recorded="$(cat "$PORT_RECORD" 2>/dev/null || true)"

  if pm2 describe "$APP_NAME" > /dev/null 2>&1 && [ "$recorded" = "$PORT" ]; then
    pm2 restart "$APP_NAME" --update-env
  else
    pm2 delete "$APP_NAME" > /dev/null 2>&1 || true
    pm2 start pnpm --name "$APP_NAME" -- exec next start -H 0.0.0.0 -p "$PORT"
    mkdir -p "$(dirname "$PORT_RECORD")"
    printf '%s' "$PORT" > "$PORT_RECORD"
  fi
  pm2 save
}

case "$1" in
  start)
    echo "Starting $APP_NAME on port $PORT..."
    start_app
    echo "$APP_NAME started."
    ;;

  stop)
    echo "Stopping $APP_NAME..."
    pm2 stop "$APP_NAME"
    echo "$APP_NAME stopped."
    ;;

  restart)
    echo "Restarting $APP_NAME..."
    pm2 restart "$APP_NAME" --update-env
    echo "$APP_NAME restarted."
    ;;

  rebuild)
    echo "=== Rebuilding $APP_NAME from scratch ==="
    echo ""
    echo "Cleaning build cache..."
    rm -rf .next

    echo "Installing dependencies..."
    pnpm install --frozen-lockfile

    echo "Building..."
    pnpm build

    echo "Restarting..."
    start_app

    echo ""
    echo "=== Rebuild complete! ==="
    ;;

  down)
    echo "=== Stopping $APP_NAME ==="
    if pm2 describe "$APP_NAME" > /dev/null 2>&1; then
      pm2 delete "$APP_NAME"
    else
      echo "$APP_NAME is not running."
    fi
    # Drop the persisted process registration and the port record (orphaned
    # state) so the next `start` recreates the app cleanly.
    pm2 save > /dev/null 2>&1 || true
    rm -f "$PORT_RECORD"
    echo "$APP_NAME stopped and removed."
    ;;

  status)
    pm2 status "$APP_NAME"
    ;;

  logs)
    pm2 logs "$APP_NAME"
    ;;

  deploy)
    echo "=== Deploying $APP_NAME ==="
    echo ""
    echo "Pulling latest changes..."
    if ! git pull --ff-only origin "$(git rev-parse --abbrev-ref HEAD)"; then
      echo ""
      echo "ERROR: git pull failed (no SSH key / no network / diverged branch)."
      echo "       Nothing was rebuilt or restarted."
      exit 1
    fi

    echo "Checking .env..."
    if [ ! -f .env ]; then
      echo "ERROR: .env not found! Create it from .env.example first."
      exit 1
    fi

    echo "Installing dependencies..."
    pnpm install --frozen-lockfile

    echo "Building..."
    pnpm build

    echo "Restarting..."
    start_app

    echo ""
    echo "=== Deployment complete! ==="
    ;;

  setup)
    echo "=== Setting up $APP_NAME ==="

    if ! command -v node &> /dev/null; then
      echo "Installing Node.js 20.x..."
      curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
      sudo apt-get install -y nodejs
    fi

    if ! command -v pnpm &> /dev/null; then
      echo "Installing pnpm..."
      # Global npm installs need root: the npm prefix shipped by the
      # NodeSource package is /usr/lib/node_modules (root-owned), so a plain
      # `npm install -g` fails with EACCES.
      sudo npm install -g pnpm
      command -v pnpm > /dev/null || { echo "ERROR: pnpm still not on PATH."; exit 1; }
    fi

    if ! command -v pm2 &> /dev/null; then
      echo "Installing PM2..."
      sudo npm install -g pm2
      command -v pm2 > /dev/null || { echo "ERROR: pm2 still not on PATH."; exit 1; }
    fi

    # Binding a port below 1024 needs a capability. Grant it to the node
    # binary instead of running the whole app as root. Skipped when it is
    # already granted, or when PORT is unprivileged (WSL/desktop).
    if [ "$PORT" -lt 1024 ]; then
      NODE_BIN="$(readlink -f "$(command -v node)")"
      if command -v getcap > /dev/null 2>&1 && getcap "$NODE_BIN" 2>/dev/null | grep -q cap_net_bind_service; then
        echo "Node can already bind to port $PORT."
      elif command -v setcap > /dev/null 2>&1; then
        if sudo -n setcap cap_net_bind_service=+ep "$NODE_BIN" 2>/dev/null; then
          echo "Node can now bind to port $PORT."
        else
          echo "WARNING: could not grant port $PORT (root needed, and sudo is not passwordless)."
          echo "         Either run as root, grant the capability once with:"
          echo "           sudo setcap cap_net_bind_service=+ep $NODE_BIN"
          echo "         or start the app unprivileged:  PORT=3000 ./server.sh start"
        fi
      else
        echo "WARNING: setcap is not available here. Use PORT=3000 or run as root."
      fi
    else
      echo "Port $PORT is unprivileged — no capability needed."
    fi

    echo "Installing app dependencies..."
    pnpm install

    echo "Building..."
    pnpm build

    if [ ! -f .env ]; then
      echo "Creating .env from .env.example (edit with your secrets!)..."
      cp .env.example .env
      echo ""
      echo "*** IMPORTANT: Edit .env with your real secrets before starting! ***"
      echo ""
    fi

    echo "Starting $APP_NAME on port $PORT..."
    start_app

    # `pm2 startup` is systemd-only. On Windows/WSL it used to print a stack
    # trace ("Init system not found") and look like a failure.
    if command -v systemctl > /dev/null 2>&1; then
      pm2 startup || true
      echo ""
      echo "If PM2 printed a command above, run it once to enable start on boot."
    fi

    echo ""
    echo "=== Setup complete! ==="
    ;;

  *)
    usage
    exit 1
    ;;
esac
