#!/usr/bin/env bash
# Her deploy: bash deploy/deploy.sh
set -euo pipefail
git pull
npm ci
npm run build
pm2 restart app || pm2 start npm --name app -- start
pm2 save
