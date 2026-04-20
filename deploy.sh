#!/bin/bash
set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

REPO_URL=$(git remote get-url origin 2>/dev/null || echo "")
if [ -n "$REPO_URL" ]; then
  echo "Pulling latest changes from $REPO_URL..."
  git pull origin $(git rev-parse --abbrev-ref HEAD)
else
  echo "Warning: Could not determine git remote URL"
fi

echo "Rebuilding container..."
docker compose build

echo "Checking environment variables..."
if [ ! -f .env.local ]; then
  echo "WARNING: .env.local does not exist!"
  echo "Please create .env.local with your actual secrets before deploying."
  echo "Required variables: ADMIN_PASSWORD, ADMIN_SECRET"
fi

echo "Restarting service..."
docker compose down
docker compose up -d

echo "Cleaning up..."
docker image prune -f

echo "Deployment complete!"