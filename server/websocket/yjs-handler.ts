import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import type { WebSocket as WS } from 'ws';
import { roomManager } from './room-manager';
import { loadYjsDocument, setupAutoSave } from '../persistence/yjs-persistence';

// 为每个房间维护一个 Yjs 文档与 Awareness 实例
const roomDocs = new Map<string, Y.Doc>();
const roomAwareness = new Map<string, awarenessProtocol.Awareness>();
const autoSaveCleanups = new Map<string, () => void>();

/**
 * 获取或创建房间的 Yjs 文档
 * 如果文档不存在，会从数据库加载已有数据
 */
async function getRoomDoc(roomId: string): Promise<Y.Doc> {
  if (!roomDocs.has(roomId)) {
    const doc = new Y.Doc();
    
    // 从数据库加载已有数据
    try {
      await loadYjsDocument(roomId, doc);
      console.log(`[yjs] Loaded persisted document for room ${roomId}`);
    } catch (error) {
      console.error(`[yjs] Failed to load document for room ${roomId}:`, error);
      // 继续使用空文档
    }
    
    roomDocs.set(roomId, doc);
    
    // 创建 Awareness 实例并与文档关联
    const awareness = new awarenessProtocol.Awareness(doc);
    roomAwareness.set(roomId, awareness);
    
    // 设置自动保存（每 5 秒保存一次，文档更新后 5 秒无更新才保存）
    const cleanup = setupAutoSave(roomId, doc, 5000);
    autoSaveCleanups.set(roomId, cleanup);
    
    console.log(`[yjs] Created document for room ${roomId} with auto-save enabled`);
  }
  return roomDocs.get(roomId)!;
}

/**
 * Yjs WebSocket 连接处理器
 */
export async function setupYjsConnection(ws: WS, roomId: string, userId?: string, userName?: string) {
  const doc = await getRoomDoc(roomId);
  let awareness = roomAwareness.get(roomId);
  if (!awareness) {
    awareness = new awarenessProtocol.Awareness(doc);
    roomAwareness.set(roomId, awareness);
  }

  // 将连接加入房间管理器
  roomManager.joinRoom(roomId, ws, userId, userName);

  let synced = false;

  // 文档更新时广播给房间内所有连接（包括发起者，以便保持一致）
  const updateListener = (update: Uint8Array) => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, 0); // messageSync
    syncProtocol.writeUpdate(encoder, update);
    const message = encoding.toUint8Array(encoder);
    const roomConnections = roomManager.getRoomConnections(roomId);
    for (const conn of roomConnections) {
      if (conn.readyState === 1) {
        conn.send(message);
      }
    }
  };
  doc.on('update', updateListener);

  // 处理接收到的消息
  ws.on('message', (message: Buffer) => {
    try {
      const decoder = decoding.createDecoder(message);
      const messageType = decoding.readVarUint(decoder);

      switch (messageType) {
        case 0: // sync
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, 0);
          const syncMessageType = syncProtocol.readSyncMessage(decoder, encoder, doc, null);
          
          if (syncMessageType === syncProtocol.messageYjsSyncStep2 && !synced) {
            synced = true;
          }
          
          // 如果有回复，发送给发起者
          if (encoding.length(encoder) > 1) {
            const out = encoding.toUint8Array(encoder);
            ws.send(out);
          }
          
          // 如果是 step=2（增量更新），需要广播给房间内其他客户端
          if (syncMessageType === syncProtocol.messageYjsSyncStep2) {
            // 重新读取原始消息中的更新数据
            const originalDecoder = decoding.createDecoder(message);
            decoding.readVarUint(originalDecoder); // 跳过消息类型 0
            const syncStep = decoding.readVarUint(originalDecoder); // 读取 sync step 类型
            if (syncStep === syncProtocol.messageYjsSyncStep2) {
              const update = decoding.readVarUint8Array(originalDecoder);
              
              // 广播更新给房间内其他客户端
              const broadcastEncoder = encoding.createEncoder();
              encoding.writeVarUint(broadcastEncoder, 0); // message type: sync
              syncProtocol.writeUpdate(broadcastEncoder, update);
              const broadcastMsg = encoding.toUint8Array(broadcastEncoder);
              
              const roomConnections = roomManager.getRoomConnections(roomId);
              for (const conn of roomConnections) {
                if (conn !== ws && conn.readyState === 1) {
                  conn.send(broadcastMsg);
                }
              }
            }
          }
          break;

        case 1: // awareness
          awarenessProtocol.applyAwarenessUpdate(
            awareness,
            decoding.readVarUint8Array(decoder),
            null
          );

          // 广播 awareness 更新给房间内其他客户端
          {
            const awarenessEncoder = encoding.createEncoder();
            encoding.writeVarUint(awarenessEncoder, 1);
            encoding.writeVarUint8Array(
              awarenessEncoder,
              awarenessProtocol.encodeAwarenessUpdate(
                awareness,
                Array.from(awareness.getStates().keys())
              )
            );

            const roomConnections = roomManager.getRoomConnections(roomId);
            for (const conn of roomConnections) {
              if (conn !== ws && conn.readyState === 1) {
                conn.send(encoding.toUint8Array(awarenessEncoder));
              }
            }
          }
          break;

        case 3: // query awareness
          {
            const queryEncoder = encoding.createEncoder();
            encoding.writeVarUint(queryEncoder, 1);
            encoding.writeVarUint8Array(
              queryEncoder,
              awarenessProtocol.encodeAwarenessUpdate(
                awareness,
                Array.from(awareness.getStates().keys())
              )
            );
            ws.send(encoding.toUint8Array(queryEncoder));
          }
          break;

        default:
          console.warn(`Unknown message type: ${messageType}`);
      }
    } catch (error) {
      console.error('Error processing Yjs message:', error);
    }
  });

  // 监听连接关闭
  ws.on('close', () => {
    roomManager.leaveRoom(roomId, ws, userId);
    doc.off('update', updateListener);
    
    // 如果房间为空，保存文档但不清理（保留在内存中以便快速恢复）
    if (roomManager.getRoomConnectionCount(roomId) === 0) {
      // 触发最后一次保存
      const cleanup = autoSaveCleanups.get(roomId);
      if (cleanup) {
        // 延迟清理，确保保存完成
        setTimeout(() => {
          // 可以选择保留文档用于持久化，或立即清理
          // 保留文档可以加速下次连接，但会占用内存
          // 如果内存紧张，可以取消注释下面的代码来清理
          // roomDocs.delete(roomId);
          // roomAwareness.delete(roomId);
          // cleanup();
          // autoSaveCleanups.delete(roomId);
        }, 1000);
      }
    }
  });

  // 发送初始同步消息
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, 0);
  syncProtocol.writeSyncStep1(encoder, doc);
  ws.send(encoding.toUint8Array(encoder));

  const userLabel = userName ? `${userName} (${userId || 'anonymous'})` : (userId || 'anonymous');
  console.log(`Yjs connection established for room ${roomId}, user ${userLabel}`);
}

/**
 * 获取房间文档（用于持久化）
 */
export function getRoomDocument(roomId: string): Y.Doc | undefined {
  return roomDocs.get(roomId);
}

/**
 * 清理房间文档
 */
export function cleanupRoom(roomId: string): void {
  const cleanup = autoSaveCleanups.get(roomId);
  if (cleanup) {
    cleanup();
    autoSaveCleanups.delete(roomId);
  }
  roomDocs.delete(roomId);
  roomAwareness.delete(roomId);
}

