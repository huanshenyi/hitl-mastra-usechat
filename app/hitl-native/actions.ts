'use server';

import { mastra } from '@/src/mastra';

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
 * Mastraメッセージの型定義
 */
export interface MastraMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  metadata?: any;
}

/**
 * リソース（ユーザー）とスレッドIDでメッセージを取得
 *
 * @param resourceId - リソースID（ユーザーID）
 * @param threadId - スレッドID（オプション）
 * @returns Mastraメッセージ配列
 */
export async function getMessagesByResource(
  resourceId: string,
  threadId?: string,
): Promise<MastraMessage[]> {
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

    // messagesが存在すれば変換して返す
    if (result && 'messages' in result && Array.isArray(result.messages)) {
      return result.messages.map((msg: any) => ({
        id: msg.id || String(Math.random()),
        role: msg.role,
        content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
        metadata: msg.metadata,
      }));
    }

    return [];
  } catch (error) {
    console.error('Error fetching messages:', error);
    return [];
  }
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
