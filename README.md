# HITL (Human-in-the-Loop) チャットアプリケーション

Mastra AI SDK と Next.js を使用した、ツール実行前にユーザー承認を要求する HITL 機能の実装サンプルです。

## プロジェクト概要

このプロジェクトは、削除エージェントがデータベースレコードを削除する前にユーザーの承認を求める機能を実装しています。2つの異なるアプローチで実装されており、それぞれの長所と制約を比較できます。

## 🚨 重要な技術的制約

### AI SDK形式での条件付き承認の制約

Mastraの条件付き承認パターン（`suspend()`/`resumeData`）は、現時点では**AI SDK形式では動作しません**。

- **Issue**: [mastra-ai/mastra#10205](https://github.com/mastra-ai/mastra/pull/10205)
- **状況**: このPRで`tool-call-suspended`と`tool-call-approval`イベントのサポートが追加されましたが、まだマージされていません
- **影響**: `toAISdkFormat()`と`useChat`を使用する場合、条件付き承認（例: 10件以下は承認不要）は実装できません

このため、本プロジェクトでは2つの実装を用意しています。

## 📁 プロジェクト構成

### 実装1: AI SDK形式（`/`）

**パス**: `/` (メインページ)
**使用技術**: AI SDK v5 + `useChat` + `toAISdkFormat()`

#### 特徴
- ✅ AI SDKの`useChat`フックで簡潔な実装
- ✅ UIMessage形式で型安全
- ❌ 条件付き承認は不可（全ツール実行で承認が必要）
- ❌ `tool-call-suspended`イベント未対応（PR#10205待ち）

#### ファイル構成
```
/app/page.tsx              # フロントエンド (useChat使用)
/app/api/chat/route.ts     # API (toAISdkFormat使用)
/app/api/chat/approve/route.ts  # 承認処理
/app/actions.ts            # サーバーアクション
```

### 実装2: Mastraネイティブ形式（`/hitl-native`）

**パス**: `/hitl-native`
**使用技術**: Mastra fullStream + カスタムストリーム処理

#### 特徴
- ✅ 条件付き承認が可能（10件以下は承認不要、11件以上で承認）
- ✅ `tool-call-suspended`イベントを直接処理
- ✅ Mastraの全機能をフル活用
- ❌ カスタムストリーム処理が必要（実装が複雑）
- ❌ `useChat`フック不使用

#### ファイル構成
```
/app/hitl-native/page.tsx           # フロントエンド (カスタムストリーム)
/app/api/hitl-native/route.ts       # API (fullStream使用)
/app/api/hitl-native/resume/route.ts # 承認処理
/app/hitl-native/actions.ts         # サーバーアクション
```

## 🚀 Getting Started

### 開発サーバー起動

```bash
npm run dev
```

### 各実装へのアクセス

- **AI SDK形式**: http://localhost:3000
- **Mastraネイティブ形式**: http://localhost:3000/hitl-native

### 動作確認

#### AI SDK形式 (`/`)
1. "usersテーブルから5件削除して" と送信
2. → すべての削除で承認UIが表示される
3. "承認する" または "拒否する" をクリック

#### Mastraネイティブ形式 (`/hitl-native`)
1. "usersテーブルから5件削除して" と送信
2. → 承認なしで即実行される（10件以下）
3. "usersテーブルから15件削除して" と送信
4. → 承認UIが表示される（11件以上）
5. "承認する" または "拒否する" をクリック

## 🔧 主要な技術スタック

- **Next.js 15.x** - Reactフレームワーク
- **Mastra AI SDK** - AIエージェントフレームワーク
- **AI SDK v5** - Vercel AI SDK
- **LibSQL** - ローカルストレージ（メモリ機能用）
- **TypeScript** - 型安全性
- **Tailwind CSS + shadcn/ui** - UIコンポーネント

## 📊 実装比較表

| 項目 | AI SDK形式 (`/`) | Mastraネイティブ (`/hitl-native`) |
|------|------------------|-----------------------------------|
| ストリーム形式 | AI SDK (`toAISdkFormat`) | Mastra fullStream |
| `useChat`使用 | ✅ | ❌ |
| 承認パターン | グローバル（全ツール） | 条件付き（11件以上） |
| 実装の複雑さ | シンプル | 複雑 |
| PR#10205依存 | ✅（条件付き承認に必要） | ❌ |
| 推奨用途 | シンプルな全承認フロー | 柔軟な条件付き承認 |

## 🛠️ ツール実装

### conditionalDeleteTool

条件付き承認ロジックを持つ削除ツール:

```typescript
// 10件以下: 承認不要で即実行
// 11件以上: suspend()で承認待ち
if (count > 10 && !resumeData) {
  return await suspend({
    count,
    table,
    message: "⚠️ この操作は取り消すことができません。"
  });
}
```

### 承認処理の違い

**AI SDK形式**:
```typescript
// approveToolCall() / declineToolCall()
await deleteAgent.approveToolCall({ runId, toolCallId });
```

**Mastraネイティブ形式**:
```typescript
// resumeStream() with resumeData
await deleteAgent.resumeStream(
  { approved: true },
  { runId, toolCallId }
);
```

## 📖 関連リンク

- [Mastra公式ドキュメント](https://mastra.ai)
- [Mastra HITL機能ブログ](https://mastra.ai/blog/hitl)
- [AI SDK v5ドキュメント](https://sdk.vercel.ai/docs)
- [GitHub Issue #10205](https://github.com/mastra-ai/mastra/pull/10205) - AI SDK条件付き承認サポート

## 🤝 共通機能

両実装で以下の機能を共有:

- ✅ ユーザーID管理（LocalStorage）
- ✅ セッション管理
- ✅ スレッド履歴（左サイドバー）
- ✅ メモリ機能（LibSQL）
- ✅ 過去の会話読み込み
- ✅ レスポンシブUI

## 📝 ライセンス

MIT

