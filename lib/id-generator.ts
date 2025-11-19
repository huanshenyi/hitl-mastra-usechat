import { v4 as uuidv4 } from 'uuid';

/**
 * UUID v4を生成する
 *
 * @description
 * システム全体で使用する一意IDを生成します。
 *
 * UUID v4の特徴:
 * - RFC 4122準拠
 * - 暗号学的にランダム
 * - グローバル一意性保証（衝突確率: 2^-122）
 * - 36文字形式 (例: 550e8400-e29b-41d4-a716-446655440000)
 *
 * @returns UUID v4文字列
 */
export function generateId(): string {
  return uuidv4();
}
