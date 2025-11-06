// 在导入其他模块之前加载环境变量
import { config } from 'dotenv';
import { resolve } from 'path';

// 加载 .env 文件（支持 .env.local 优先）
config({ path: resolve(process.cwd(), '.env.local') });
config({ path: resolve(process.cwd(), '.env') });

import { WebSocketServer, WebSocket as WS } from 'ws';
import { setupYjsConnection } from './yjs-handler';
import { roomManager } from './room-manager';

const PORT = process.env.WS_PORT ? parseInt(process.env.WS_PORT) : 1234;

/**
 * WebSocket 服务器
 * 处理 Yjs 协同编辑连接
 */
export class WSServer {
  private wss: WebSocketServer | null = null;

  start(port: number = PORT) {
    if (this.wss) {
      console.warn('WebSocket server is already running');
      return;
    }

    // 监听所有网络接口，确保可以从外部访问
    // 如果通过反向代理（如 Nginx）处理 SSL，这里使用普通 WS
    this.wss = new WebSocketServer({ 
      port,
      host: '0.0.0.0', // 监听所有网络接口，而不仅仅是 localhost
    });

    this.wss.on('connection', async (ws, req) => {
      // 从 URL 中提取房间 ID、用户 ID 和用户名称
      const url = new URL(req.url || '/', `http://${req.headers.host}`);
      const roomId = url.searchParams.get('room') || url.pathname.split('/').pop() || 'default';
      const userId = url.searchParams.get('userId') || undefined;
      const userName = url.searchParams.get('userName') || undefined;

      // 设置 Yjs 连接（异步，会加载持久化数据）
      try {
        await setupYjsConnection(ws, roomId, userId, userName);
      } catch (error) {
        console.error(`Failed to setup Yjs connection for room ${roomId}:`, error);
        ws.close();
        return;
      }

      // 处理错误
      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
      });
    });

    this.wss.on('listening', () => {
      console.log(`WebSocket server is running on port ${port}`);
    });

    this.wss.on('error', (error) => {
      console.error('WebSocket server error:', error);
    });
  }

  stop() {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
      console.log('WebSocket server stopped');
    }
  }

  getServer(): WebSocketServer | null {
    return this.wss;
  }
}

// 创建单例实例
export const wsServer = new WSServer();

// 如果直接运行此文件，启动服务器
if (require.main === module) {
  wsServer.start();
}

