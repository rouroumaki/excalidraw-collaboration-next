'use client';

import { useState } from 'react';
import { YjsProvider } from './YjsProvider';
import { ExcalidrawWrapper } from './ExcalidrawWrapper';

interface CollaborativeExcalidrawProps {
  roomId: string;
  userId?: string;
  userName?: string;
}

/**
 * 协同 Excalidraw 主组件
 * 整合 Yjs Provider 和 Excalidraw
 */
export function CollaborativeExcalidraw({ roomId, userId, userName }: CollaborativeExcalidrawProps) {
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected'>('disconnected');

  return (
    <YjsProvider
      roomId={roomId}
      userId={userId}
      userName={userName}
      onStatusChange={setConnectionStatus}
    >
      {(ydoc, provider) => (
        <div style={{ position: 'relative', height: '100vh' }}>
          {/* 连接状态指示器 */}
          {/* <div
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              zIndex: 1000,
              padding: '8px 16px',
              backgroundColor: connectionStatus === 'connected' ? '#10b981' : '#ef4444',
              color: 'white',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 'bold',
            }}
          >
            {connectionStatus === 'connected' ? '● 已连接' : '● 未连接'}
          </div> */}

          <ExcalidrawWrapper ydoc={ydoc} roomId={roomId} userId={userId} userName={userName} />
        </div>
      )}
    </YjsProvider>
  );
}

