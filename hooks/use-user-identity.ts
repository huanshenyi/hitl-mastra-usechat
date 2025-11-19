'use client';

import { useState, useEffect, useCallback } from 'react';
import { generateId } from '@/lib/id-generator';

const USER_ID_STORAGE_KEY = 'hitl-chat-user-id';

/**
 * useUserIdentity フック
 *
 * HITLチャットのユーザーIDを管理するカスタムフック
 * - LocalStorageに永続化
 * - 初回アクセス時に自動生成
 * - カスタムユーザーIDの設定が可能
 *
 * @returns ユーザーID管理機能
 */
export function useUserIdentity() {
  const [userId, setUserIdState] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  // 初期化: LocalStorageからユーザーIDを読み込むか、新規生成
  useEffect(() => {
    try {
      const storedUserId = localStorage.getItem(USER_ID_STORAGE_KEY);

      if (storedUserId) {
        setUserIdState(storedUserId);
      } else {
        const newUserId = `user-${generateId()}`;
        localStorage.setItem(USER_ID_STORAGE_KEY, newUserId);
        setUserIdState(newUserId);
      }
    } catch (error) {
      console.error('Failed to initialize user ID:', error);
      // LocalStorageが使えない場合は、セッション限定のIDを生成
      setUserIdState(`temp-user-${generateId()}`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ユーザーIDを設定（カスタムIDの設定）
  const setUserId = useCallback((newUserId: string) => {
    if (!newUserId.trim()) {
      console.error('User ID cannot be empty');
      return;
    }

    try {
      localStorage.setItem(USER_ID_STORAGE_KEY, newUserId);
      setUserIdState(newUserId);
    } catch (error) {
      console.error('Failed to save user ID:', error);
    }
  }, []);

  // 新しいユーザーIDを生成
  const generateNewUserId = useCallback(() => {
    const newUserId = `user-${generateId()}`;
    setUserId(newUserId);
  }, [setUserId]);

  return {
    userId,
    setUserId,
    generateNewUserId,
    isLoading,
  };
}
