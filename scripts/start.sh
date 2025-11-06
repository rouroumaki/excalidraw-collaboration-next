#!/bin/sh
set -e

echo "🚀 Starting Excalidraw application..."

# 等待数据库就绪
echo "⏳ Waiting for database to be ready..."
until pg_isready -h db -p 5432 -U postgres > /dev/null 2>&1; do
  echo "Waiting for database..."
  sleep 2
done

echo "✅ Database is ready!"

# 运行数据库迁移
echo "📦 Running database migrations..."
# 使用 drizzle-kit push 直接推送 schema（不需要迁移文件）
# 这会在数据库中创建所有表
if npx drizzle-kit push; then
  echo "✅ Database schema pushed successfully"
else
  echo "⚠️  Database migration failed, but continuing..."
  echo "⚠️  You may need to manually run: npx drizzle-kit push"
fi

# 启动 WebSocket 服务器（后台运行）
echo "🔌 Starting WebSocket server..."
npx tsx server/websocket/server.ts &
WS_PID=$!

# 等待 WebSocket 服务器启动
sleep 2

# 启动 Next.js 应用（standalone 模式）
echo "🌐 Starting Next.js application..."
if [ -f "./server.js" ]; then
  # standalone 模式
  PORT=3000 node server.js
else
  # 回退到普通模式
  PORT=3000 npm run start
fi

# 捕获退出信号，清理进程
trap "kill $WS_PID 2>/dev/null; exit" INT TERM

