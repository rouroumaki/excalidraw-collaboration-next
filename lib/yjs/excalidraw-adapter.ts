import * as Y from 'yjs';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { AppState as ExcalidrawAppState } from '@excalidraw/excalidraw/types';
import type { ExcalidrawScene, ElementChange } from '@/lib/utils/types';

/**
 * Excalidraw ↔ Yjs 适配器
 * 实现双向同步和增量更新
 */
export class ExcalidrawYjsAdapter {
  private ydoc: Y.Doc;
  private yElements: Y.Map<Y.Map<any>>;
  private yAppState: Y.Map<any>;
  private elementIds: Y.Array<string>;
  
  private isApplyingRemoteUpdate = false;
  private pendingUpdates: Set<string> = new Set();
  private updateTimeout: NodeJS.Timeout | null = null;
  
  // 回调函数
  private onLocalChange?: (elements: readonly ExcalidrawElement[], appState?: Partial<ExcalidrawAppState>) => void;
  private onError?: (error: Error) => void;

  constructor(ydoc: Y.Doc) {
    this.ydoc = ydoc;
    this.yElements = ydoc.getMap('elements');
    this.yAppState = ydoc.getMap('appState');
    this.elementIds = ydoc.getArray('elementIds');

    // 监听 Yjs 文档的变化（远程更新）
    this.setupObservers();
  }

  /**
   * 设置回调函数
   */
  setCallbacks(
    onLocalChange?: (elements: readonly ExcalidrawElement[], appState?: Partial<ExcalidrawAppState>) => void,
    onError?: (error: Error) => void
  ) {
    this.onLocalChange = onLocalChange;
    this.onError = onError;
  }

  /**
   * 设置 Yjs 文档观察器
   */
  private setupObservers() {

    // 监听元素变化
    this.yElements.observe((event) => {
      if (this.isApplyingRemoteUpdate) return;
      
      this.handleYjsElementChanges(event);
    });

    // 监听元素 ID 数组变化
    this.elementIds.observe((event) => {
      if (this.isApplyingRemoteUpdate) return;
      
      this.handleYjsElementIdChanges(event);
    });

    // 监听应用状态变化
    this.yAppState.observe((event) => {
      if (this.isApplyingRemoteUpdate) return;
      
      this.handleYjsAppStateChanges();
    });
  }

  /**
   * 处理 Yjs 元素变化
   */
  private handleYjsElementChanges(event: Y.YMapEvent<any>) {
    const changes: ElementChange[] = [];

    console.log('handleYjsElementChanges', event);
    
    event.changes.keys.forEach((change, key) => {
      if (change.action === 'delete') {
        changes.push({ type: 'delete', elementId: key });
        this.pendingUpdates.delete(key);
      } else if (change.action === 'add' || change.action === 'update') {
        const yElement = this.yElements.get(key) as Y.Map<any>;
        if (yElement) {
          const element = this.yMapToElement(yElement);
          changes.push({
            type: change.action === 'add' ? 'add' : 'update',
            elementId: key,
            element,
          });
          this.pendingUpdates.add(key);
        }
      }
    });

    this.applyPendingUpdates();
  }

  /**
   * 处理 Yjs 元素 ID 数组变化
   */
  private handleYjsElementIdChanges(event: Y.YArrayEvent<string>) {
    // 当元素顺序变化时，重新构建元素数组
    this.applyPendingUpdates();
  }

  /**
   * 处理 Yjs 应用状态变化
   */
  private handleYjsAppStateChanges() {
    this.applyPendingUpdates();
  }

  /**
   * 应用待处理的更新
   */
  private lastUpdateTime = 0;
  private applyPendingUpdates() {
    // 节流：固定间隔（50ms）触发一次回调
    const now = Date.now();
    const timeSinceLastUpdate = now - this.lastUpdateTime;
    const throttleInterval = 50; // 50ms 节流间隔

    if (timeSinceLastUpdate >= throttleInterval) {
      // 立即触发
      this.lastUpdateTime = now;
      this.executeUpdate();
    } else {
      // 延迟触发，确保定期发送更新
      const remainingTime = throttleInterval - timeSinceLastUpdate;
      if (this.updateTimeout) {
        clearTimeout(this.updateTimeout);
      }
      
      this.updateTimeout = setTimeout(() => {
        this.lastUpdateTime = Date.now();
        this.executeUpdate();
      }, remainingTime);
    }
  }

  private executeUpdate() {
    try {
      const elements = this.getElementsFromYjs();
      const appState = this.getAppStateFromYjs();
      
      if (this.onLocalChange) {
        this.onLocalChange(elements, appState);
      }
    } catch (error) {
      if (this.onError) {
        this.onError(error as Error);
      }
    }
    
    this.pendingUpdates.clear();
    this.updateTimeout = null;
  }

  /**
   * 从 Yjs 获取元素数组
   */
  private getElementsFromYjs(): readonly ExcalidrawElement[] {
    const elementIds = this.elementIds.toArray();
    const elements: ExcalidrawElement[] = [];
    
    for (const id of elementIds) {
      const yElement = this.yElements.get(id) as Y.Map<any> | undefined;
      if (yElement) {
        const element = this.yMapToElement(yElement);
        elements.push(element);
      }
    }
    
    return elements;
  }

  /**
   * 从 Yjs 获取应用状态
   */
  private getAppStateFromYjs(): Partial<ExcalidrawAppState> | undefined {
    if (this.yAppState.size === 0) return undefined;
    
    const appState: Partial<ExcalidrawAppState> = {};
    this.yAppState.forEach((value, key) => {
      appState[key as keyof ExcalidrawAppState] = value;
    });
    
    return appState;
  }

  /**
   * 更新 Excalidraw 场景（本地 → Yjs）
   */
  updateFromExcalidraw(elements: readonly ExcalidrawElement[], appState?: Partial<ExcalidrawAppState>) {
    if (this.isApplyingRemoteUpdate) return;

    try {
      this.isApplyingRemoteUpdate = true;

      // 使用 transaction 批量更新
      this.ydoc.transact(() => {
        // 更新元素
        this.updateElementsInYjs(elements);
        
        // 更新应用状态
        if (appState) {
          this.updateAppStateInYjs(appState);
        }
      });

      this.isApplyingRemoteUpdate = false;
    } catch (error) {
      this.isApplyingRemoteUpdate = false;
      if (this.onError) {
        this.onError(error as Error);
      }
    }
  }

  /**
   * 更新 Yjs 中的元素
   */
  private updateElementsInYjs(elements: readonly ExcalidrawElement[]) {
    const currentIds = new Set(this.elementIds.toArray());
    const newIds = new Set(elements.map(el => el.id));
    
    // 删除不存在的元素
    for (const id of currentIds) {
      if (!newIds.has(id)) {
        this.yElements.delete(id);
        const index = this.elementIds.toArray().indexOf(id);
        if (index !== -1) {
          this.elementIds.delete(index, 1);
        }
      }
    }

    // 添加或更新元素
    const elementIdArray: string[] = [];
    for (const element of elements) {
      elementIdArray.push(element.id);
      
      let yElement = this.yElements.get(element.id) as Y.Map<any> | undefined;
      
      if (!yElement) {
        // 新元素
        yElement = new Y.Map();
        this.yElements.set(element.id, yElement);
      }

      // 更新元素属性（增量更新）
      this.updateElementMap(yElement, element);
    }

    // 更新元素 ID 数组（保持顺序）
    this.elementIds.delete(0, this.elementIds.length);
    this.elementIds.insert(0, elementIdArray);
  }

  /**
   * 更新单个元素的 Y.Map
   */
  private updateElementMap(yElement: Y.Map<any>, element: ExcalidrawElement) {
    // 只更新变更的属性，而非全量替换
    const currentKeys = new Set(yElement.keys());
    
    for (const [key, value] of Object.entries(element)) {
      const currentValue = yElement.get(key);
      
      // 深度比较对象
      if (JSON.stringify(currentValue) !== JSON.stringify(value)) {
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          // 嵌套对象，创建子 Map
          let yNested = yElement.get(key) as Y.Map<any>;
          if (!yNested || !(yNested instanceof Y.Map)) {
            yNested = new Y.Map();
            yElement.set(key, yNested);
          }
          
          for (const [nestedKey, nestedValue] of Object.entries(value)) {
            yNested.set(nestedKey, nestedValue);
          }
        } else {
          yElement.set(key, value);
        }
      }
    }

    // 删除不再存在的属性
    for (const key of currentKeys) {
      if (!(key in element)) {
        yElement.delete(key);
      }
    }
  }

  /**
   * 更新 Yjs 中的应用状态
   */
  private updateAppStateInYjs(appState: Partial<ExcalidrawAppState>) {
    for (const [key, value] of Object.entries(appState)) {
      const currentValue = this.yAppState.get(key);
      
      if (JSON.stringify(currentValue) !== JSON.stringify(value)) {
        if (value === undefined || value === null) {
          this.yAppState.delete(key);
        } else {
          this.yAppState.set(key, value);
        }
      }
    }
  }

  /**
   * 将 Y.Map 转换为 ExcalidrawElement
   */
  private yMapToElement(yMap: Y.Map<any>): ExcalidrawElement {
    const element: any = {};
    
    yMap.forEach((value, key) => {
      if (value instanceof Y.Map) {
        // 嵌套对象
        const nested: any = {};
        value.forEach((nestedValue, nestedKey) => {
          nested[nestedKey] = nestedValue;
        });
        element[key] = nested;
      } else {
        element[key] = value;
      }
    });
    
    return element as ExcalidrawElement;
  }

  /**
   * 获取当前场景
   */
  getScene(): ExcalidrawScene {
    return {
      elements: this.getElementsFromYjs(),
      appState: this.getAppStateFromYjs(),
    };
  }

  /**
   * 清理资源
   */
  destroy() {
    if (this.updateTimeout) {
      clearTimeout(this.updateTimeout);
    }
    this.pendingUpdates.clear();
  }
}

