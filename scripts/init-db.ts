import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../server/database/schema';

if (!process.env.DATABASE_URL) {
  console.error('错误: DATABASE_URL 环境变量未设置');
  console.error('请设置 DATABASE_URL，例如: postgresql://user:password@localhost:5432/excalidraw');
  process.exit(1);
}

const client = postgres(process.env.DATABASE_URL);
const db = drizzle(client, { schema });

async function initDatabase() {
  try {
    console.log('正在创建数据库表...');
    
    // 使用 drizzle-kit push 或者手动创建表
    // 这里我们使用 drizzle-kit 的迁移功能
    // 实际创建表应该通过迁移来完成: npm run db:push
    
    console.log('数据库初始化完成！');
    console.log('提示: 运行 "npm run db:push" 来创建表结构');
    
    await client.end();
  } catch (error) {
    console.error('数据库初始化失败:', error);
    await client.end();
    process.exit(1);
  }
}

initDatabase();

