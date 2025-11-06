'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { CollaborativeExcalidraw } from '@/components/CollaborativeExcalidraw';
import { useEffect } from 'react';

export default function RoomPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const roomId = params.roomId as string;
  
  // 直接从URL查询参数中读取
  const userNameParam = searchParams.get('userName');
  const userIdParam = searchParams.get('userId');
  const userName = userNameParam ? decodeURIComponent(userNameParam) : undefined;
  const userId = userIdParam ? decodeURIComponent(userIdParam) : undefined;

  // 页面加载时调用API，触发房间自动创建和用户创建
  useEffect(() => {
    const ensureRoom = async () => {
      try {
        const url = new URL(`/api/rooms/${roomId}`, window.location.origin);
        if (userName) url.searchParams.set('userName', userName);
        if (userId) url.searchParams.set('userId', userId);
        
        await fetch(url.toString());
      } catch (error) {
        console.error('Error ensuring room:', error);
      }
    };

    ensureRoom();
  }, [roomId, userName, userId]);

  return (
    <div style={{ height: '100vh', width: '100%' }}>
      <CollaborativeExcalidraw 
        roomId={roomId} 
        userId={userId}
        userName={userName}
      />
    </div>
  );
}

