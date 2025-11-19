'use client';

import { useEffect, useState } from 'react';
import { MessageSquare, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getUserThreads, type ThreadInfo } from '@/app/actions';
import { formatDistanceToNow } from 'date-fns';
import { ja } from 'date-fns/locale';

interface ThreadListProps {
  userId: string;
  currentThreadId?: string;
  onThreadSelect: (threadId: string) => void;
  onNewThread: () => void;
}

/**
 * Thread List コンポーネント
 *
 * ユーザーの過去スレッド一覧を表示
 * - スレッドタイトルと更新日時の表示
 * - スレッド選択機能
 * - 新規スレッド作成
 */
export function ThreadList({ userId, currentThreadId, onThreadSelect, onNewThread }: ThreadListProps) {
  const [threads, setThreads] = useState<ThreadInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // スレッド一覧を読み込む
  useEffect(() => {
    const fetchThreads = async () => {
      if (!userId) return;

      setIsLoading(true);
      try {
        const fetchedThreads = await getUserThreads(userId);
        setThreads(fetchedThreads);
      } catch (error) {
        console.error('Failed to fetch threads:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchThreads();
  }, [userId]);

  // 新規スレッド作成時にリストを更新
  const handleNewThread = () => {
    onNewThread();
    // リストを再読み込み（新しいスレッドが追加される可能性がある）
    getUserThreads(userId).then(setThreads);
  };

  // 相対時刻をフォーマット
  const formatRelativeTime = (date: Date) => {
    try {
      return formatDistanceToNow(new Date(date), { addSuffix: true, locale: ja });
    } catch {
      return '不明';
    }
  };

  return (
    <div className="flex h-full flex-col border-r bg-background">
      {/* ヘッダー */}
      <div className="border-b p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">会話履歴</h2>
          <Button size="sm" variant="ghost" onClick={handleNewThread} title="新しい会話">
            <Plus className="size-4" />
          </Button>
        </div>
      </div>

      {/* スレッドリスト */}
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="p-4 text-center text-sm text-muted-foreground">読み込み中...</div>
        ) : threads.length === 0 ? (
          <div className="p-4 text-center">
            <MessageSquare className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">まだ会話がありません</p>
            <Button size="sm" variant="outline" className="mt-4" onClick={handleNewThread}>
              新しい会話を始める
            </Button>
          </div>
        ) : (
          <div className="space-y-1 p-2">
            {threads.map((thread) => (
              <button
                key={thread.id}
                onClick={() => onThreadSelect(thread.id)}
                className={`w-full rounded-lg p-3 text-left transition-colors hover:bg-accent ${
                  currentThreadId === thread.id ? 'bg-accent' : ''
                }`}
              >
                <div className="flex items-start gap-2">
                  <MessageSquare className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{thread.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatRelativeTime(thread.updatedAt)}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
