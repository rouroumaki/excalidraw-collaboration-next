// 在导入其他模块之前加载环境变量
import { config } from 'dotenv';
import { resolve } from 'path';

// 加载 .env 文件（支持 .env.local 优先）
config({ path: resolve(process.cwd(), '.env.local') });
config({ path: resolve(process.cwd(), '.env') });

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// 检测是否是构建阶段（Next.js build）
// 如果 DATABASE_URL 包含 "build" 或设置了 NEXT_PHASE，则认为是构建阶段
const isBuildTime = process.env.NEXT_PHASE === 'phase-production-build' || 
                     process.env.DATABASE_URL?.includes('build:build@localhost:5432/build') === true;

if (!process.env.DATABASE_URL) {
  // 在构建时，允许使用假的 DATABASE_URL
  if (isBuildTime) {
    // 使用一个假的连接字符串，不会真正连接
    process.env.DATABASE_URL = 'postgresql://build:build@localhost:5432/build';
  } else {
    const errorMessage = `
❌ DATABASE_URL 环境变量未设置

请创建 .env.local 文件并添加以下配置：

DATABASE_URL=postgresql://用户名:密码@localhost:5432/excalidraw

示例：
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/excalidraw

如果还没有创建 PostgreSQL 数据库，请先运行：
  createdb excalidraw

或者使用 psql：
  psql -U postgres
  CREATE DATABASE excalidraw;
`;
    console.error(errorMessage);
    throw new Error('DATABASE_URL environment variable is not set');
  }
}

// 创建 PostgreSQL 连接
// postgres 客户端默认使用延迟连接，只有在执行查询时才会连接
// 在构建时，即使连接失败也不会影响构建过程
const client = postgres(process.env.DATABASE_URL, {
  max: 10, // 最大连接数
  idle_timeout: 20,
  connect_timeout: isBuildTime ? 1 : 10, // 构建时使用很短的超时，快速失败
  // 在构建时禁用连接重试
  onnotice: isBuildTime ? () => {} : undefined,
});

export const db = drizzle(client, { schema });

// 注意：迁移需要使用 drizzle-kit 手动运行
// npm run db:generate 和 npm run db:migrate

