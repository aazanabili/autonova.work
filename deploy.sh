#!/bin/bash
set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

echo "Pulling latest changes from git@github.com:aazanabili/autonova-nextjs.git..."
git pull origin master

echo "Rebuilding container..."
docker compose build

echo "Restarting service..."
docker compose down
docker compose up -d

echo "Cleaning up..."
docker image prune -f

echo "Deployment complete!"
echo "Site is live at http://autonova.work"
