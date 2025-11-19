'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, User } from 'lucide-react';

interface SessionControlPanelProps {
  userId: string;
  sessionId: string;
  threadId?: string;
  onUserIdChange: (userId: string) => void;
  onNewSession: () => void;
}

/**
 * Session Control Panel コンポーネント（コンパクト版）
 *
 * HITLチャットのセッション管理UIを提供（ヘッダー用）
 * - ユーザーID/スレッドIDの表示
 * - ユーザーIDの編集
 * - 新しいセッションの作成
 *
 * @param props - コンポーネントプロパティ
 */
export function SessionControlPanel({ userId, sessionId, threadId, onUserIdChange, onNewSession }: SessionControlPanelProps) {
  const [isEditingUserId, setIsEditingUserId] = useState(false);
  const [tempUserId, setTempUserId] = useState(userId);

  const handleUserIdSave = () => {
    if (tempUserId.trim()) {
      onUserIdChange(tempUserId.trim());
      setIsEditingUserId(false);
    }
  };

  const handleUserIdCancel = () => {
    setTempUserId(userId);
    setIsEditingUserId(false);
  };

  return (
    <div className="border-b bg-background px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        {/* 左側: タイトルとセッション情報 */}
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-bold">削除エージェント（HITL対応）</h1>

          {/* ユーザーID */}
          <div className="flex items-center gap-2">
            <User className="size-4 text-muted-foreground" />
            {isEditingUserId ? (
              <div className="flex gap-2">
                <Input
                  value={tempUserId}
                  onChange={(e) => setTempUserId(e.target.value)}
                  placeholder="ユーザーIDを入力"
                  className="h-8 w-40"
                  size={1}
                />
                <Button size="sm" onClick={handleUserIdSave}>
                  保存
                </Button>
                <Button size="sm" variant="ghost" onClick={handleUserIdCancel}>
                  キャンセル
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-muted-foreground">{userId}</span>
                <Button size="sm" variant="ghost" onClick={() => setIsEditingUserId(true)}>
                  編集
                </Button>
              </div>
            )}
          </div>

          {/* スレッドID */}
          {threadId && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>スレッド:</span>
              <span className="font-mono">{threadId.slice(0, 8)}...</span>
            </div>
          )}
        </div>

        {/* 右側: 新規セッションボタン */}
        <Button size="sm" variant="outline" onClick={onNewSession}>
          <Plus className="mr-1 size-4" />
          新しいセッション
        </Button>
      </div>
    </div>
  );
}
