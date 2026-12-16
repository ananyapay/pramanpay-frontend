#!/bin/bash
set -e

echo "🚀 [$(date)] Starting PramanPay Auto-Deploy..."
cd /var/www/codezen

echo "📥 Pulling latest changes from GitHub main branch..."
git fetch origin main
git reset --hard origin/main

echo "📦 Building Backend..."
cd /var/www/codezen/backend
npm install
npx prisma generate
npm run build
pm2 restart all --update-env

echo "🎨 Building Frontend..."
cd /var/www/codezen
npm install
npm run build

echo "🔄 Reloading Nginx..."
systemctl reload nginx 2>/dev/null || true

echo "✅ [$(date)] Deployment finished successfully!"
