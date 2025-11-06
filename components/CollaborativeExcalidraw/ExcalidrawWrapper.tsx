'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { AppState as ExcalidrawAppState } from '@excalidraw/excalidraw/types';
import { ExcalidrawYjsAdapter } from '@/lib/yjs/excalidraw-adapter';
import * as Y from 'yjs';
import dynamic from 'next/dynamic';
import '@excalidraw/excalidraw/index.css';

// 动态导入 Excalidraw，禁用 SSR
// 注意：CSS 需要在 globals.css 中导入或使用其他方式加载
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((mod) => mod.Excalidraw),
  {
    ssr: false,
    loading: () => (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        height: '100vh',
        fontSize: '16px',
        color: '#666'
      }}>
        加载中...
      </div>
    ),
  }
);

interface ExcalidrawWrapperProps {
  ydoc: Y.Doc;
  roomId: string;
  userId?: string;
  userName?: string;
}

/**
 * Excalidraw 包装组件
 * 集成 Excalidraw 和 Yjs 同步
 */
export function ExcalidrawWrapper({ ydoc, roomId, userId, userName }: ExcalidrawWrapperProps) {
  const adapterRef = useRef<ExcalidrawYjsAdapter | null>(null);
  const [isReady, setIsReady] = useState(false);
  const isUpdatingFromRemote = useRef(false);
  const excalidrawAPI = useRef<any>(null);
  const updateTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastElementsRef = useRef<readonly ExcalidrawElement[]>([]);

  // 使用节流来限制 UI 更新频率（远程更新）
  const remoteUpdateLastAppliedRef = useRef<number>(0);
  const remoteUpdatePendingRef = useRef<{ elements: readonly ExcalidrawElement[]; appState?: Partial<ExcalidrawAppState> } | null>(null);
  const handleRemoteUpdate = useCallback((elements: readonly ExcalidrawElement[], appState?: Partial<ExcalidrawAppState>) => {
    if (!isReady || !excalidrawAPI.current) {
      return;
    }

    // 保存待应用的数据
    remoteUpdatePendingRef.current = { elements, appState };

    // 检查元素是否真的变化了
    const elementsChanged = 
      elements.length !== lastElementsRef.current.length ||
      elements.some((el, idx) => {
        const lastEl = lastElementsRef.current[idx];
        return !lastEl || el.id !== lastEl.id || el.versionNonce !== lastEl.versionNonce;
      });

    if (!elementsChanged && elements.length === lastElementsRef.current.length) {
      // 元素没有变化，跳过更新
      return;
    }

    // 节流：固定间隔（100ms）应用一次更新到 UI
    const now = Date.now();
    const timeSinceLastApplied = now - remoteUpdateLastAppliedRef.current;
    const throttleInterval = 100; // 100ms 节流间隔

    if (timeSinceLastApplied >= throttleInterval) {
      // 立即应用
      const pending = remoteUpdatePendingRef.current;
      if (pending) {
        remoteUpdateLastAppliedRef.current = now;
        
        try {
          isUpdatingFromRemote.current = true;
          
          excalidrawAPI.current.updateScene({
            elements: pending.elements,
            appState: pending.appState,
          });
          
          lastElementsRef.current = pending.elements;
          remoteUpdatePendingRef.current = null;
          
          setTimeout(() => {
            isUpdatingFromRemote.current = false;
          }, 50);
        } catch (error) {
          console.error('Error updating Excalidraw scene:', error);
          isUpdatingFromRemote.current = false;
        }
      }
    } else {
      // 延迟应用，确保在节流间隔后应用最新的数据
      const remainingTime = throttleInterval - timeSinceLastApplied;
      if (updateTimeoutRef.current) {
        clearTimeout(updateTimeoutRef.current);
      }
      
      updateTimeoutRef.current = setTimeout(() => {
        const pending = remoteUpdatePendingRef.current;
        if (pending && excalidrawAPI.current) {
          remoteUpdateLastAppliedRef.current = Date.now();
          
          try {
            isUpdatingFromRemote.current = true;
            
            excalidrawAPI.current.updateScene({
              elements: pending.elements,
              appState: pending.appState,
            });
            
            lastElementsRef.current = pending.elements;
            remoteUpdatePendingRef.current = null;
            
            setTimeout(() => {
              isUpdatingFromRemote.current = false;
            }, 50);
          } catch (error) {
            console.error('Error updating Excalidraw scene:', error);
            isUpdatingFromRemote.current = false;
          }
        }
      }, remainingTime);
    }
  }, [isReady]);

  useEffect(() => {
    // 创建适配器
    const adapter = new ExcalidrawYjsAdapter(ydoc);
    adapterRef.current = adapter;

    // 设置回调：当 Yjs 文档变化时，更新 Excalidraw
    adapter.setCallbacks(handleRemoteUpdate, (error) => {
      console.error('Yjs adapter error:', error);
    });

    // 清理函数
    return () => {
      adapter.destroy();
      if (updateTimeoutRef.current) {
        clearTimeout(updateTimeoutRef.current);
      }
    };
  }, [ydoc, handleRemoteUpdate]);

  // 处理 Excalidraw API 回调
  const handleExcalidrawAPI = useCallback((api: any) => {
    excalidrawAPI.current = api;
    setIsReady(true);
    
    // 加载初始场景
    if (adapterRef.current) {
      const initialScene = adapterRef.current.getScene();
      if (initialScene.elements.length > 0) {
        // 延迟加载，确保组件完全就绪
        setTimeout(() => {
          if (api && api.updateScene) {
            api.updateScene({
              elements: initialScene.elements,
              appState: initialScene.appState,
            });
            lastElementsRef.current = initialScene.elements;
          }
        }, 100);
      }
    }
  }, []);

  // 处理 Excalidraw 变化（节流优化 - 持续编辑时定期发送更新）
  const handleChangeLastSentRef = useRef<number>(0);
  const handleChangePendingRef = useRef<{ elements: readonly ExcalidrawElement[]; appState: ExcalidrawAppState } | null>(null);
  const handleChange = useCallback((
    elements: readonly ExcalidrawElement[],
    appState: ExcalidrawAppState
  ) => {
    // 如果是远程更新触发的，不处理
    if (isUpdatingFromRemote.current) {
      return;
    }
    
    if (!adapterRef.current || !isReady) {
      return;
    }

    // 保存待发送的数据
    handleChangePendingRef.current = { elements, appState };

    // 节流：固定间隔（100ms）发送一次更新
    const now = Date.now();
    const timeSinceLastSent = now - handleChangeLastSentRef.current;
    const throttleInterval = 100; // 100ms 节流间隔

    if (timeSinceLastSent >= throttleInterval) {
      // 立即发送
      const pending = handleChangePendingRef.current;
      if (pending) {
        handleChangeLastSentRef.current = now;
        
        // 只同步应用状态的关键字段（避免同步选择状态等临时状态）
        const syncAppState: Partial<ExcalidrawAppState> = {
          viewBackgroundColor: pending.appState.viewBackgroundColor,
          currentItemStrokeColor: pending.appState.currentItemStrokeColor,
          currentItemBackgroundColor: pending.appState.currentItemBackgroundColor,
          currentItemFillStyle: pending.appState.currentItemFillStyle,
          currentItemStrokeWidth: pending.appState.currentItemStrokeWidth,
          currentItemRoughness: pending.appState.currentItemRoughness,
          currentItemOpacity: pending.appState.currentItemOpacity,
          currentItemFontFamily: pending.appState.currentItemFontFamily,
          currentItemFontSize: pending.appState.currentItemFontSize,
          currentItemTextAlign: pending.appState.currentItemTextAlign,
          gridSize: pending.appState.gridSize,
        };

        adapterRef.current.updateFromExcalidraw(pending.elements, syncAppState);
        handleChangePendingRef.current = null;
      }
    } else {
      // 延迟发送，确保在节流间隔后发送最新的数据
      const remainingTime = throttleInterval - timeSinceLastSent;
      setTimeout(() => {
        const pending = handleChangePendingRef.current;
        if (pending && !isUpdatingFromRemote.current && adapterRef.current && isReady) {
          handleChangeLastSentRef.current = Date.now();
          
          const syncAppState: Partial<ExcalidrawAppState> = {
            viewBackgroundColor: pending.appState.viewBackgroundColor,
            currentItemStrokeColor: pending.appState.currentItemStrokeColor,
            currentItemBackgroundColor: pending.appState.currentItemBackgroundColor,
            currentItemFillStyle: pending.appState.currentItemFillStyle,
            currentItemStrokeWidth: pending.appState.currentItemStrokeWidth,
            currentItemRoughness: pending.appState.currentItemRoughness,
            currentItemOpacity: pending.appState.currentItemOpacity,
            currentItemFontFamily: pending.appState.currentItemFontFamily,
            currentItemFontSize: pending.appState.currentItemFontSize,
            currentItemTextAlign: pending.appState.currentItemTextAlign,
            gridSize: pending.appState.gridSize,
          };

          adapterRef.current.updateFromExcalidraw(pending.elements, syncAppState);
          handleChangePendingRef.current = null;
        }
      }, remainingTime);
    }
  }, [isReady]);

  return (
    <div style={{ height: '100vh', width: '100%' }} className="excalidraw-root">
      <Excalidraw
        excalidrawAPI={handleExcalidrawAPI}
        onChange={handleChange}
        UIOptions={{
          canvasActions: {
            saveToActiveFile: false,
            loadScene: false,
          },
        }}
      />
    </div>
  );
}

