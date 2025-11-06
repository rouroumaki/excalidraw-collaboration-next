# 多阶段构建 Dockerfile
# 平台: linux/amd64

# 阶段1: 依赖安装和构建
FROM --platform=linux/amd64 node:22-alpine AS builder

WORKDIR /app

# 复制 package 文件
COPY package.json package-lock.json ./

# 安装依赖
RUN npm ci

# 复制源代码
COPY . .

# 构建 Next.js 应用
# 设置假的 DATABASE_URL 用于构建（构建时不需要真实数据库连接）
# Next.js 在构建时会收集页面数据，但 API 路由只在运行时执行
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npm run build

# 阶段2: 生产运行环境
FROM --platform=linux/amd64 node:22-alpine AS runner

WORKDIR /app

# 安装 PostgreSQL 客户端（用于健康检查）
RUN apk add --no-cache postgresql-client

# 设置生产环境
ENV NODE_ENV=production

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# 复制 standalone 构建产物
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# 复制 package.json 和 node_modules（用于运行 WebSocket 服务器和数据库迁移）
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/package-lock.json ./package-lock.json
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/server ./server
COPY --from=builder --chown=nextjs:nodejs /app/lib ./lib
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json

# 复制启动脚本
COPY --chown=nextjs:nodejs scripts/start.sh ./scripts/start.sh
RUN chmod +x ./scripts/start.sh

# 设置用户
USER nextjs

# 暴露端口
EXPOSE 3000 1234

# 启动应用
CMD ["./scripts/start.sh"]

