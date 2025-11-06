import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { AppState as ExcalidrawAppState } from '@excalidraw/excalidraw/types';

export interface ExcalidrawScene {
  elements: readonly ExcalidrawElement[];
  appState?: Partial<ExcalidrawAppState>;
}

export interface YjsExcalidrawState {
  elements: ExcalidrawElement[];
  appState?: Partial<ExcalidrawAppState>;
}

export interface SyncOptions {
  roomId: string;
  userId?: string;
  onSync?: (state: ExcalidrawScene) => void;
  onError?: (error: Error) => void;
}

export interface ElementChange {
  type: 'add' | 'update' | 'delete';
  elementId: string;
  element?: ExcalidrawElement;
}

