export type SyncOperationType =
  | 'ADD_ROUTINE'
  | 'UPDATE_ROUTINE'
  | 'DELETE_ROUTINE'
  | 'SAVE_SESSION'
  | 'ADD_METRIC'
  | 'UPDATE_WEEKLY_GOAL';

export interface SyncQueueItem<T = unknown> {
  id: string;
  userId: string;
  type: SyncOperationType;
  payload: T;
  tempId?: string;
  createdAt: string;
  retries: number;
  lastError?: string;
}