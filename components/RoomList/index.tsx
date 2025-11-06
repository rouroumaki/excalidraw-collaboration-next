'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Room {
  id: string;
  name: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
}

interface RoomListProps {
  onRoomSelect?: (roomId: string) => void;
}

export function RoomList({ onRoomSelect }: RoomListProps) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRooms();
    // 每30秒刷新一次
    const interval = setInterval(fetchRooms, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchRooms = async () => {
    try {
      const response = await fetch('/api/rooms');
      if (response.ok) {
        const data = await response.json();
        setRooms(data);
      }
    } catch (error) {
      console.error('Error fetching rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-4">加载中...</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <h2 className="text-xl font-semibold p-4 border-b">房间列表</h2>
      {rooms.length === 0 ? (
        <div className="p-8 text-center text-gray-500">
          还没有房间
        </div>
      ) : (
        <div className="divide-y">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="p-4 hover:bg-gray-50 transition cursor-pointer"
              onClick={() => onRoomSelect?.(room.id)}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium">{room.name}</h3>
                  <p className="text-sm text-gray-500">ID: {room.id}</p>
                </div>
                <Link
                  href={`/room/${room.id}`}
                  className="text-blue-500 hover:underline"
                >
                  进入
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

