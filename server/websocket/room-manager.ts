import type { WebSocket as WS } from 'ws';

/**
 * 房间管理器
 * 管理 WebSocket 连接和房间状态
 */
export class RoomManager {
  private rooms: Map<string, Set<WS>> = new Map();
  private userRooms: Map<string, string> = new Map(); // userId -> roomId

  /**
   * 将用户加入房间
   */
  joinRoom(roomId: string, ws: WS, userId?: string, userName?: string): void {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Set());
    }

    const room = this.rooms.get(roomId)!;
    room.add(ws);

    if (userId) {
      this.userRooms.set(userId, roomId);
    }

    // 当连接关闭时，从房间中移除
    ws.on('close', () => {
      this.leaveRoom(roomId, ws, userId);
    });

    const userLabel = userName ? `${userName} (${userId || 'anonymous'})` : (userId || 'anonymous');
    console.log(`User ${userLabel} joined room ${roomId}. Total connections: ${room.size}`);
  }

  /**
   * 将用户从房间中移除
   */
  leaveRoom(roomId: string, ws: WS, userId?: string): void {
    const room = this.rooms.get(roomId);
    if (room) {
      room.delete(ws);
      
      if (room.size === 0) {
        this.rooms.delete(roomId);
        console.log(`Room ${roomId} is now empty and removed.`);
      } else {
        console.log(`User ${userId || 'anonymous'} left room ${roomId}. Remaining connections: ${room.size}`);
      }
    }

    if (userId) {
      this.userRooms.delete(userId);
    }
  }

  /**
   * 获取房间中的所有连接
   */
  getRoomConnections(roomId: string): Set<WS> {
    return this.rooms.get(roomId) || new Set();
  }

  /**
   * 获取房间数量
   */
  getRoomCount(): number {
    return this.rooms.size;
  }

  /**
   * 获取房间中的连接数
   */
  getRoomConnectionCount(roomId: string): number {
    return this.rooms.get(roomId)?.size || 0;
  }

  /**
   * 检查房间是否存在
   */
  hasRoom(roomId: string): boolean {
    return this.rooms.has(roomId);
  }

  /**
   * 获取所有房间 ID
   */
  getAllRoomIds(): string[] {
    return Array.from(this.rooms.keys());
  }

  /**
   * 获取用户所在的房间
   */
  getUserRoom(userId: string): string | undefined {
    return this.userRooms.get(userId);
  }
}

// 单例实例
export const roomManager = new RoomManager();

