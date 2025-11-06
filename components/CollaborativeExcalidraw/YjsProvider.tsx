'use client';

import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

interface YjsProviderProps {
  roomId: string;
  userId?: string;
  userName?: string;
  onStatusChange?: (status: 'connected' | 'disconnected') => void;
  children: (ydoc: Y.Doc, provider: WebsocketProvider) => React.ReactNode;
}

/**
 * Yjs Provider 组件
 * 管理 Yjs 文档和 WebSocket 连接
 */
export function YjsProvider({ roomId, userId, userName, onStatusChange, children }: YjsProviderProps) {
  const [ydoc, setYdoc] = useState<Y.Doc | null>(null);
  const [provider, setProvider] = useState<WebsocketProvider | null>(null);

  useEffect(() => {
    let mounted = true;
    let newProvider: WebsocketProvider | null = null;
    let newYdoc: Y.Doc | null = null;
    let statusHandler: ((event: { status: 'connected' | 'disconnected' | 'connecting' }) => void) | null = null;
    
    // 使用 setTimeout 将 setState 推迟到下一个事件循环，避免同步调用警告
    const timeoutId = setTimeout(() => {
      if (!mounted) return;
      
      // 创建 Yjs 文档
      newYdoc = new Y.Doc();
      setYdoc(newYdoc);

      // 创建 WebSocket Provider
      // 优先使用运行时环境变量（从 window.__ENV__ 或 process.env）
      // 如果都没有，则根据当前页面的协议和主机名推断
      const getWsUrl = () => {
        // 1. 尝试从 window.__ENV__ 获取（如果通过运行时注入）
        if (typeof window !== 'undefined' && (window as any).__ENV__?.NEXT_PUBLIC_WS_URL) {
          let url = (window as any).__ENV__.NEXT_PUBLIC_WS_URL;
          // 如果页面是 HTTPS，确保使用 WSS
          if (window.location.protocol === 'https:' && url.startsWith('ws://')) {
            url = url.replace('ws://', 'wss://');
          }
          return url;
        }
        // 2. 尝试从 process.env 获取（构建时或运行时）
        if (process.env.NEXT_PUBLIC_WS_URL) {
          let url = process.env.NEXT_PUBLIC_WS_URL;
          // 如果页面是 HTTPS，确保使用 WSS
          if (typeof window !== 'undefined' && window.location.protocol === 'https:' && url.startsWith('ws://')) {
            url = url.replace('ws://', 'wss://');
          }
          return url;
        }
        // 3. 根据当前页面协议和主机名推断
        if (typeof window !== 'undefined') {
          const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          const host = window.location.host;
          // 如果当前是主应用域名，使用 WebSocket 子域名（自动匹配协议）
          if (host.includes('excalidraw.kloud.cn')) {
            return `${protocol}//excalidrawws.kloud.cn`;
          }
          // 否则使用当前主机名，端口 1106
          return `${protocol}//${host.replace(/:\d+$/, '')}:1106`;
        }
        // 4. 默认值
        return 'ws://localhost:1234';
      };
      const wsUrl = getWsUrl();
      const params: Record<string, string> = {};
      if (userId) {
        params.userId = userId;
      }
      if (userName) {
        params.userName = userName;
      }
      
      newProvider = new WebsocketProvider(wsUrl, roomId, newYdoc, {
        params: Object.keys(params).length > 0 ? params : undefined,
      });

      if (mounted) {
        setProvider(newProvider);
      }

      // 监听连接状态
      statusHandler = (event: { status: 'connected' | 'disconnected' | 'connecting' }) => {
        if (event.status === 'connected' || event.status === 'disconnected') {
          onStatusChange?.(event.status);
        }
      };
      newProvider.on('status', statusHandler);
    }, 0);

    // 清理函数
    return () => {
      mounted = false;
      clearTimeout(timeoutId);
      if (newProvider && statusHandler) {
        newProvider.off('status', statusHandler);
        newProvider.destroy();
      }
      if (newYdoc) {
        newYdoc.destroy();
      }
    };
  }, [roomId, userId, userName, onStatusChange]);

  if (!ydoc || !provider) {
    return null;
  }

  return <>{children(ydoc, provider)}</>;
}

