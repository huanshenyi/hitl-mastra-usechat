'use client';

import { useState, useCallback } from 'react';
import { generateId } from '@/lib/id-generator';

/**
 * useSessionManager フック
 *
 * HITLチャットのセッションIDを管理するカスタムフック
 * - セッションIDの生成と管理
 * - 新しいセッションの作成
 *
 * @returns セッションID管理機能
 */
export function useSessionManager() {
  const [sessionId, setSessionId] = useState<string>(() => `session-${generateId()}`);

  // 新しいセッションを作成
  const createNewSession = useCallback(() => {
    const newSessionId = `session-${generateId()}`;
    setSessionId(newSessionId);
    return newSessionId;
  }, []);

  return {
    sessionId,
    createNewSession,
  };
}
