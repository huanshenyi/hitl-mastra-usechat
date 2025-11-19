# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

Mastra AI SDK と @ai-sdk/react を使用した Next.js チャットアプリケーションです。Human-in-the-Loop (HITL) 機能を実装しており、AI エージェントがツール実行前にユーザー承認を要求できる仕組みを提供します。

## 開発コマンド

```bash
# 開発サーバー起動 (Turbopack使用)
npm run dev

# 本番ビルド
npm build

# 本番サーバー起動
npm start

# Lint実行
npm run lint
```

開発サーバーは http://localhost:3000 で起動します。

## アーキテクチャ

### Mastra エージェント構造

Mastraフレームワークは以下の構造で構成されます:

- **Mastraインスタンス** (`src/mastra/index.ts`): エージェント、ロガーを統合する中央管理クラス
- **Agent** (`src/mastra/agents/index.ts`): インストラクション、ツール、メモリ、LLMモデルを含むエージェント定義
- **Tool** (`src/mastra/tools/index.ts`): エージェントが使用する実行可能なツール。`requireApproval: true`でHITL機能を有効化

### データフロー

1. **クライアント** (`app/page.tsx`): `useChat()`フックでメッセージ送信
2. **API Route** (`app/api/chat/route.ts`): エージェントストリーミングを開始し、Mastraストリームを AI SDK形式に変換
3. **エージェント実行**: ツールが `requireApproval: true` の場合、実行前にクライアントに承認リクエストを送信
4. **ストリーミングレスポンス**: `createUIMessageStream` と `toAISdkFormat` で変換されたストリームがクライアントに返される

### 重要な統合ポイント

**Mastra → AI SDK変換**:
```typescript
const stream = await myAgent.stream(messages);
const uiMessageStream = createUIMessageStream({
  execute: async ({ writer }) => {
    writer.merge(toAISdkFormat(stream, { from: 'agent' })!);
  },
});
```

`toAISdkFormat()` は Mastra の出力ストリームを AI SDK 互換形式に変換します。

### AWS Bedrock統合

`lib/bedrock-providers.ts` でAWS Bedrockプロバイダーを設定:
- ローカル開発: 環境変数から認証情報を取得 (`IS_LOCAL=TRUE`)
- 本番環境: `fromNodeProviderChain()` でIAMロールベースの認証を使用

### メモリとストレージ

LibSQLを使用したローカルストレージ (`mastra.db`):
```typescript
new Memory({
  storage: new LibSQLStore({
    url: `file:./mastra.db`,
  }),
  options: {
    lastMessages: 5,  // 最新5メッセージを保持
  },
});
```

### UIコンポーネント構造

**AI Elements** (`src/components/ai-elements/`): チャットUI専用のコンポーネント群
- `conversation.tsx`: メッセージリストとスクロール管理
- `message.tsx`: 個別メッセージ表示とアクション
- `prompt-input.tsx`: ファイル添付、モデル選択、送信機能を持つ入力フォーム
- `reasoning.tsx`, `sources.tsx`: 思考過程や情報源の表示
- `confirmation.tsx`: HITL承認ダイアログ

**UI Components** (`components/ui/`): shadcn/ui ベースの汎用UIコンポーネント

### Next.js設定

`next.config.ts` で Mastra パッケージを外部化:
```typescript
serverExternalPackages: ['@mastra/*']
```

これによりサーバー側でのMastraパッケージの適切なバンドリングを保証します。

## 開発時の注意点

### 新しいエージェント追加

1. `src/mastra/agents/` に新エージェント定義を作成
2. `src/mastra/index.ts` の `agents` オブジェクトに登録
3. API Route で `mastra.getAgent('agent-name')` を使用

### 新しいツール追加

1. `src/mastra/tools/index.ts` で `createTool()` を使用
2. `requireApproval: true` を設定すると実行前に承認が必要
3. エージェント定義の `tools` オブジェクトに追加

### 日本語対応

このプロジェクトは日本語に対応しています:
- エージェントインストラクションは日本語で記述
- ツールのログやメッセージも日本語対応
- タイムスタンプは `toLocaleString('ja-JP')` で日本形式

### TypeScript パス解決

`tsconfig.json` で `@/*` を `./*` にマッピングしているため、インポートは以下の形式を使用:
```typescript
import { mastra } from '@/src/mastra';
import { Message } from '@/src/components/ai-elements/message';
```
