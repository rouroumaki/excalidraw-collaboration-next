import * as Y from 'yjs';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

/**
 * 增量同步优化工具
 * 实现智能 diff、冲突合并和操作批处理
 */
export class PatchSync {
  private batchQueue: Array<() => void> = [];
  private batchTimeout: NodeJS.Timeout | null = null;
  private readonly BATCH_DELAY = 50; // 50ms 批处理延迟

  /**
   * 批量执行操作
   */
  batchUpdate(ydoc: Y.Doc, updateFn: () => void) {
    this.batchQueue.push(updateFn);

    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
    }

    this.batchTimeout = setTimeout(() => {
      ydoc.transact(() => {
        for (const fn of this.batchQueue) {
          fn();
        }
      });
      this.batchQueue = [];
      this.batchTimeout = null;
    }, this.BATCH_DELAY);
  }

  /**
   * 计算元素差异（智能 diff）
   */
  computeElementDiff(
    oldElements: readonly ExcalidrawElement[],
    newElements: readonly ExcalidrawElement[]
  ): {
    added: ExcalidrawElement[];
    updated: ExcalidrawElement[];
    deleted: string[];
  } {
    const oldMap = new Map(oldElements.map(el => [el.id, el]));
    const newMap = new Map(newElements.map(el => [el.id, el]));

    const added: ExcalidrawElement[] = [];
    const updated: ExcalidrawElement[] = [];
    const deleted: string[] = [];

    // 查找新增和更新的元素
    for (const newElement of newElements) {
      const oldElement = oldMap.get(newElement.id);
      if (!oldElement) {
        added.push(newElement);
      } else if (!this.isElementEqual(oldElement, newElement)) {
        updated.push(newElement);
      }
    }

    // 查找删除的元素
    for (const oldElement of oldElements) {
      if (!newMap.has(oldElement.id)) {
        deleted.push(oldElement.id);
      }
    }

    return { added, updated, deleted };
  }

  /**
   * 比较两个元素是否相等
   */
  private isElementEqual(el1: ExcalidrawElement, el2: ExcalidrawElement): boolean {
    // 深度比较，但排除一些不需要比较的字段（如临时状态）
    const keys1 = Object.keys(el1).filter(
      key => !['version', 'versionNonce'].includes(key)
    );
    const keys2 = Object.keys(el2).filter(
      key => !['version', 'versionNonce'].includes(key)
    );

    if (keys1.length !== keys2.length) return false;

    for (const key of keys1) {
      const val1 = (el1 as any)[key];
      const val2 = (el2 as any)[key];

      if (typeof val1 === 'object' && val1 !== null) {
        if (JSON.stringify(val1) !== JSON.stringify(val2)) {
          return false;
        }
      } else if (val1 !== val2) {
        return false;
      }
    }

    return true;
  }

  /**
   * 应用增量更新到 Yjs
   */
  applyPatch(
    yElements: Y.Map<Y.Map<any>>,
    yElementIds: Y.Array<string>,
    diff: {
      added: ExcalidrawElement[];
      updated: ExcalidrawElement[];
      deleted: string[];
    }
  ) {
    // 删除元素
    for (const id of diff.deleted) {
      yElements.delete(id);
      const index = yElementIds.toArray().indexOf(id);
      if (index !== -1) {
        yElementIds.delete(index, 1);
      }
    }

    // 添加元素
    for (const element of diff.added) {
      const yElement = new Y.Map();
      for (const [key, value] of Object.entries(element)) {
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          const nestedMap = new Y.Map();
          for (const [nestedKey, nestedValue] of Object.entries(value)) {
            nestedMap.set(nestedKey, nestedValue);
          }
          yElement.set(key, nestedMap);
        } else {
          yElement.set(key, value);
        }
      }
      yElements.set(element.id, yElement);
      
      // 添加到 ID 数组末尾
      yElementIds.push([element.id]);
    }

    // 更新元素
    for (const element of diff.updated) {
      const yElement = yElements.get(element.id) as Y.Map<any> | undefined;
      if (yElement) {
        // 只更新变更的属性
        for (const [key, value] of Object.entries(element)) {
          const currentValue = yElement.get(key);
          if (JSON.stringify(currentValue) !== JSON.stringify(value)) {
            if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
              let nestedMap = yElement.get(key) as Y.Map<any>;
              if (!nestedMap || !(nestedMap instanceof Y.Map)) {
                nestedMap = new Y.Map();
                yElement.set(key, nestedMap);
              }
              for (const [nestedKey, nestedValue] of Object.entries(value)) {
                nestedMap.set(nestedKey, nestedValue);
              }
            } else {
              yElement.set(key, value);
            }
          }
        }
      }
    }
  }

  /**
   * 清理资源
   */
  destroy() {
    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
    }
    this.batchQueue = [];
  }
}

