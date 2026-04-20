#!/bin/bash
set -e

APP_NAME="autonova"
APP_DIR="/opt/autonova"

usage() {
  echo ""
  echo "AutoNova Server Control"
  echo "========================"
  echo ""
  echo "Usage: $0 <command>"
  echo ""
  echo "Commands:"
  echo "  start       Start the application (first-time setup if needed)"
  echo "  stop        Stop the application"
  echo "  restart     Restart the application"
  echo "  status      Show application status"
  echo "  logs        Tail application logs (Ctrl+C to exit)"
  echo "  deploy      Pull latest code, rebuild, and restart"
  echo "  setup       Initial server setup (install deps, build, configure PM2)"
  echo ""
}

cd "$APP_DIR" 2>/dev/null || { echo "Error: $APP_DIR does not exist. Clone the repo there first."; exit 1; }

case "$1" in
  start)
    echo "Starting $APP_NAME..."
    pm2 start "pnpm" --name "$APP_NAME" -- start
    pm2 save
    echo "$APP_NAME started."
    ;;

  stop)
    echo "Stopping $APP_NAME..."
    pm2 stop "$APP_NAME"
    echo "$APP_NAME stopped."
    ;;

  restart)
    echo "Restarting $APP_NAME..."
    pm2 restart "$APP_NAME"
    echo "$APP_NAME restarted."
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
    git pull origin "$(git rev-parse --abbrev-ref HEAD)"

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
    if pm2 describe "$APP_NAME" > /dev/null 2>&1; then
      pm2 restart "$APP_NAME"
    else
      pm2 start "pnpm" --name "$APP_NAME" -- start
    fi
    pm2 save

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
      npm install -g pnpm
    fi

    if ! command -v pm2 &> /dev/null; then
      echo "Installing PM2..."
      npm install -g pm2
    fi

    if ! dpkg -l | grep -q 'python3\|make\|g++'; then
      echo "Installing build dependencies..."
      sudo apt update
      sudo apt install -y python3 make g++
    fi

    echo "Allowing Node to bind to port 80..."
    sudo setcap cap_net_bind_service=+ep "$(readlink -f "$(which node)")"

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

    echo "Starting $APP_NAME..."
    pm2 start "pnpm" --name "$APP_NAME" -- start
    pm2 save
    pm2 startup

    echo ""
    echo "=== Setup complete! ==="
    echo "Run the command PM2 printed above to enable auto-start on boot."
    ;;

  *)
    usage
    exit 1
    ;;
esac