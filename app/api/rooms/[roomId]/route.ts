import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/server/database/db';
import { rooms } from '@/server/database/schema';
import { eq } from 'drizzle-orm';
import { ensureUser } from '@/server/utils/user-utils';

/**
 * 获取单个房间，如果不存在则自动创建
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> | { roomId: string } }
) {
  try {
    // 处理 params 可能是 Promise 的情况（Next.js 15+）
    const resolvedParams = await Promise.resolve(params);
    let roomId = resolvedParams.roomId;
    
    // 如果 roomId 仍然是 undefined，从 URL 路径中提取
    if (!roomId) {
      const url = new URL(request.url);
      const pathParts = url.pathname.split('/');
      const roomIdIndex = pathParts.indexOf('rooms') + 1;
      if (roomIdIndex > 0 && pathParts[roomIdIndex]) {
        roomId = pathParts[roomIdIndex];
      }
    }
    
    if (!roomId) {
      return NextResponse.json(
        { error: 'Room ID is required' },
        { status: 400 }
      );
    }
    
    const { searchParams } = new URL(request.url);
    const userName = searchParams.get('userName');
    const userId = searchParams.get('userId');

    // 检查房间是否存在
    let room = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, roomId))
      .limit(1);
    

    // 如果房间不存在，自动创建
    if (room.length === 0) {
      const now = new Date();
      const newRoom = await db
        .insert(rooms)
        .values({
          id: roomId,
          name: roomId, // 使用 roomId 作为房间名称
          ownerId: userId || 'anonymous',
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      
      room = newRoom;
      console.log(`Auto-created room ${roomId}`);
    }

    // 如果提供了 userName 和 userId，确保用户存在
    if (userName && userId) {
      try {
        await ensureUser(userId, userName);
      } catch (error) {
        console.error('Error ensuring user:', error);
        // 用户创建失败不影响房间返回
      }
    }

    return NextResponse.json(room[0]);
  } catch (error) {
    console.error('Error fetching room:', error);
    return NextResponse.json(
      { error: 'Failed to fetch room' },
      { status: 500 }
    );
  }
}

/**
 * 更新房间
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> | { roomId: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const roomId = resolvedParams.roomId;
    
    const body = await request.json();
    const { name } = body;

    const updatedRoom = await db
      .update(rooms)
      .set({
        name,
        updatedAt: new Date(),
      })
      .where(eq(rooms.id, roomId))
      .returning();

    if (updatedRoom.length === 0) {
      return NextResponse.json(
        { error: 'Room not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(updatedRoom[0]);
  } catch (error) {
    console.error('Error updating room:', error);
    return NextResponse.json(
      { error: 'Failed to update room' },
      { status: 500 }
    );
  }
}

/**
 * 删除房间
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> | { roomId: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const roomId = resolvedParams.roomId;
    
    await db.delete(rooms).where(eq(rooms.id, roomId));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting room:', error);
    return NextResponse.json(
      { error: 'Failed to delete room' },
      { status: 500 }
    );
  }
}

