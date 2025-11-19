'use server';

import { mastra } from '@/src/mastra';
import type { UIMessage } from 'ai';

/**
 * Thread情報の型定義
 */
export interface ThreadInfo {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * リソース（ユーザー）とスレッドIDでメッセージを取得
 *
 * @param resourceId - リソースID（ユーザーID）
 * @param threadId - スレッドID（オプション）
 * @returns UIMessage配列
 */
export async function getMessages(
  resourceId: string,
  threadId?: string,
): Promise<UIMessage[]> {
  try {
    const deleteAgent = mastra.getAgent('deleteAgent');
    const memory = await deleteAgent.getMemory();

    if (!memory) {
      return [];
    }

    // threadIdがある場合はそれを使用、なければresourceIdのみ
    const queryArgs = threadId
      ? { resourceId, threadId }
      : { resourceId };

    const result = await memory.query(queryArgs as any);

    // uiMessagesが存在すればフィルタリングして返す
    if (result && 'uiMessages' in result && Array.isArray(result.uiMessages)) {
      // data roleを除外
      return result.uiMessages.filter((msg: any) => msg.role !== 'data') as UIMessage[];
    }

    return [];
  } catch (error) {
    console.error('Error fetching messages:', error);
    return [];
  }
}

/**
 * 後方互換性のため、getMessagesByResourceも残す
 */
export async function getMessagesByResource(resourceId: string): Promise<UIMessage[]> {
  return getMessages(resourceId);
}

/**
 * ユーザーの全スレッド一覧を取得
 *
 * @param resourceId - リソースID（ユーザーID）
 * @returns スレッド情報の配列（更新日時の降順）
 */
export async function getUserThreads(resourceId: string): Promise<ThreadInfo[]> {
  try {
    const deleteAgent = mastra.getAgent('deleteAgent');
    const memory = await deleteAgent.getMemory();

    if (!memory) {
      return [];
    }

    const threads = await memory.getThreadsByResourceId({
      resourceId,
      orderBy: 'updatedAt',
      sortDirection: 'DESC',
    });

    // スレッド情報を整形して返す
    return threads.map((thread) => ({
      id: thread.id,
      title: thread.title || '新しい会話',
      createdAt: thread.createdAt,
      updatedAt: thread.updatedAt,
    }));
  } catch (error) {
    console.error('Error fetching user threads:', error);
    return [];
  }
}
