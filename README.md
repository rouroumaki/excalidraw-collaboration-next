# Excalidraw 协同编辑项目

基于 Next.js 和 Yjs 的实时协同绘图应用，支持单人和多人协同工作。

## 功能特性

- ✅ **实时协同编辑**: 使用 Yjs (CRDT) 实现多人实时协同绘图
- ✅ **增量同步**: 智能 diff 算法，只同步变更的元素
- ✅ **冲突合并**: 基于 CRDT 的自动冲突解决
- ✅ **多房间支持**: 支持创建多个独立的绘图房间
- ✅ **持久化存储**: 文档状态自动保存到数据库
- ✅ **WebSocket 实时通信**: 低延迟的实时同步

## 技术栈

- **前端**: Next.js 14 (App Router), React, TypeScript
- **绘图库**: @excalidraw/excalidraw
- **协同协议**: Yjs (CRDT)
- **WebSocket**: y-websocket (客户端) + 自定义 WebSocket 服务器
- **数据库**: PostgreSQL
- **认证**: NextAuth.js

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.local.example` 为 `.env.local` 并配置：

```bash
cp .env.local.example .env.local
```

编辑 `.env.local`：

```env
# PostgreSQL 数据库连接
DATABASE_URL=postgresql://user:password@localhost:5432/excalidraw

# WebSocket 服务器配置
WS_PORT=1234
NEXT_PUBLIC_WS_URL=ws://localhost:1234

# NextAuth 配置
NEXTAUTH_URL=http://localhost:3002
NEXTAUTH_SECRET=your-secret-key-here
```

### 3. 设置 PostgreSQL 数据库

确保 PostgreSQL 已安装并运行，然后创建数据库：

```bash
# 创建数据库（如果还没有）
createdb excalidraw

# 或者使用 psql
psql -U postgres
CREATE DATABASE excalidraw;
```

### 4. 初始化数据库

```bash
# 生成迁移文件
npm run db:generate

# 运行迁移（会创建表结构）
npm run db:migrate

# 或者直接推送（开发环境，推荐）
npm run db:push
```

### 5. 启动开发服务器

启动 Next.js 和 WebSocket 服务器：

```bash
npm run dev:all
```

或者分别启动：

```bash
# 终端 1: Next.js 开发服务器
npm run dev

# 终端 2: WebSocket 服务器
npm run dev:ws
```

### 6. 访问应用

打开浏览器访问 [http://localhost:3002](http://localhost:3002)

## 项目结构

```
excalidraw/
├── app/                          # Next.js App Router
│   ├── page.tsx                  # 首页（房间列表）
│   ├── room/[roomId]/
│   │   └── page.tsx              # 协同绘图页面
│   └── api/
│       ├── auth/                 # 认证相关
│       ├── rooms/                # 房间管理
│       └── websocket/            # WebSocket 端点
├── components/
│   ├── CollaborativeExcalidraw/ # 核心协同组件
│   ├── RoomList/                 # 房间列表组件
│   └── UserAvatar/               # 用户头像显示
├── server/
│   ├── websocket/
│   │   ├── server.ts             # WebSocket 服务器主文件
│   │   ├── yjs-handler.ts        # Yjs 消息处理
│   │   └── room-manager.ts       # 房间管理
│   ├── database/
│   │   ├── schema.ts             # 数据库 schema
│   │   └── migrations/           # 数据库迁移
│   └── persistence/
│       └── yjs-persistence.ts    # Yjs 文档持久化
├── lib/
│   ├── yjs/
│   │   ├── excalidraw-adapter.ts # Excalidraw ↔ Yjs 适配器
│   │   └── patch-sync.ts         # 增量同步优化
│   └── utils/
│       └── types.ts              # TypeScript 类型定义
└── package.json
```

## 核心功能说明

### 增量同步

项目实现了智能 diff 算法，只同步变更的元素，而非全量替换。这大大减少了网络传输和延迟。

### 冲突合并

使用 Yjs 的 CRDT 特性自动处理冲突，无需手动合并策略。

### 持久化存储

文档状态会自动保存到数据库，支持从数据库恢复文档状态。

## 开发指南

### 添加新功能

1. 前端组件放在 `components/` 目录
2. API 路由放在 `app/api/` 目录
3. 服务器端逻辑放在 `server/` 目录
4. 共享工具函数放在 `lib/` 目录

### 数据库迁移

```bash
# 生成迁移文件
npm run db:generate

# 运行迁移
npm run db:migrate

# 或直接推送（开发环境）
npm run db:push
```

## 生产部署

1. 配置生产环境变量（包括 `DATABASE_URL`）
2. 配置 WebSocket 服务器（建议使用独立服务器或 Redis）
3. 配置 NextAuth 的 OAuth providers
4. 运行数据库迁移：`npm run db:migrate`
5. 确保 PostgreSQL 数据库已备份和监控

## 许可证

MIT
