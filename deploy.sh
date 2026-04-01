#!/bin/bash
set -e

cd /opt/autonova

echo "Pulling latest changes from git@github.com:aazanabili/autonova-nextjs.git..."
git pull origin main

echo "Rebuilding container..."
docker compose build

echo "Restarting service..."
docker compose down
docker compose up -d

echo "Cleaning up..."
docker image prune -f

echo "Deployment complete!"
echo "Site is live at http://autonova.work"
