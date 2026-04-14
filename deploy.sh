#!/bin/bash
set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

echo "Pulling latest changes from git@github.com:aazanabili/autonova-nextjs.git..."
git pull origin $(git rev-parse --abbrev-ref HEAD)

echo "Rebuilding container..."
docker compose build

echo "Checking environment variables..."
if [ ! -f .env.local ]; then
  echo "Creating .env.local from .env.example..."
  cp .env.example .env.local
  echo "Please remember to update .env.local with your actual secrets!"
fi

echo "Restarting service..."
docker compose down
docker compose up -d

echo "Cleaning up..."
docker image prune -f

echo "Deployment complete!"
echo "Site is live at http://autonova.work"
