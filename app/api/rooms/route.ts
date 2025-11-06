import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/server/database/db';
import { rooms } from '@/server/database/schema';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';

/**
 * 获取所有房间
 */
export async function GET() {
  try {
    const allRooms = await db.select().from(rooms);
    return NextResponse.json(allRooms);
  } catch (error) {
    console.error('Error fetching rooms:', error);
    return NextResponse.json(
      { error: 'Failed to fetch rooms' },
      { status: 500 }
    );
  }
}

/**
 * 创建新房间
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, ownerId } = body;

    if (!name || !ownerId) {
      return NextResponse.json(
        { error: 'Name and ownerId are required' },
        { status: 400 }
      );
    }

    const roomId = nanoid();
    const now = new Date();

    const newRoom = await db
      .insert(rooms)
      .values({
        id: roomId,
        name,
        ownerId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json(newRoom[0], { status: 201 });
  } catch (error) {
    console.error('Error creating room:', error);
    return NextResponse.json(
      { error: 'Failed to create room' },
      { status: 500 }
    );
  }
}

