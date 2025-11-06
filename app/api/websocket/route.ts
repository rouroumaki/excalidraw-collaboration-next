import { NextRequest } from 'next/server';

/**
 * WebSocket API Route
 * 注意：Next.js API Routes 不支持 WebSocket 升级
 * 这个文件用于文档说明，实际 WebSocket 服务器需要单独运行
 * 
 * 使用方式：
 * 1. 在单独进程中运行 server/websocket/server.ts
 * 2. 或者使用 Next.js 自定义服务器（需要自定义 server.js）
 */

export async function GET(request: NextRequest) {
  return new Response(
    JSON.stringify({
      message: 'WebSocket server should be running on a separate port',
      wsUrl: process.env.WS_URL || 'ws://localhost:1234',
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

