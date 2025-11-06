import * as Y from 'yjs';
import { db } from '../database/db';
import { yjsDocuments } from '../database/schema';
import { eq } from 'drizzle-orm';

/**
 * 将 Yjs 文档持久化到数据库
 */
export async function saveYjsDocument(roomId: string, doc: Y.Doc): Promise<void> {
  try {
    // 将 Yjs 文档转换为二进制格式
    const state = Y.encodeStateAsUpdate(doc);
    const stateBase64 = Buffer.from(state).toString('base64');

    // 保存到数据库
    await db
      .insert(yjsDocuments)
      .values({
        roomId,
        document: stateBase64,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: yjsDocuments.roomId,
        set: {
          document: stateBase64,
          updatedAt: new Date(),
        },
      });

    console.log(`Saved Yjs document for room ${roomId}`);
  } catch (error) {
    console.error(`Error saving Yjs document for room ${roomId}:`, error);
    throw error;
  }
}

/**
 * 从数据库加载 Yjs 文档
 */
export async function loadYjsDocument(roomId: string, doc: Y.Doc): Promise<void> {
  try {
    const result = await db
      .select()
      .from(yjsDocuments)
      .where(eq(yjsDocuments.roomId, roomId))
      .limit(1);

    if (result.length > 0) {
      const stateBase64 = result[0].document;
      const state = Buffer.from(stateBase64, 'base64');
      
      // 应用状态到文档
      Y.applyUpdate(doc, state);
      console.log(`Loaded Yjs document for room ${roomId}`);
    } else {
      console.log(`No saved document found for room ${roomId}`);
    }
  } catch (error) {
    console.error(`Error loading Yjs document for room ${roomId}:`, error);
    throw error;
  }
}

/**
 * 设置文档自动保存
 */
export function setupAutoSave(roomId: string, doc: Y.Doc, interval: number = 5000): () => void {
  let saveTimeout: NodeJS.Timeout | null = null;

  const save = () => {
    saveYjsDocument(roomId, doc).catch(console.error);
  };

  // 监听文档更新
  const observer = () => {
    if (saveTimeout) {
      clearTimeout(saveTimeout);
    }
    saveTimeout = setTimeout(save, interval);
  };

  doc.on('update', observer);

  // 初始保存
  save();

  // 返回清理函数
  return () => {
    if (saveTimeout) {
      clearTimeout(saveTimeout);
    }
    doc.off('update', observer);
  };
}

