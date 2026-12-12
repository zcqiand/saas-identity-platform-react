# SaaS マルチテナント・マルチアプリ ID プラットフォーム · React フロントエンド

[English](README.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | 日本語

SaaS マルチテナント・マルチアプリ ID プラットフォームの React フロントエンド —— Vite + shadcn/ui、env 駆動のシングル URL（ADR-0014）。

本リポジトリは『React 基礎から実プロジェクトまで』（Amazon 電子書籍）のケーススタディ2「SaaS マルチテナント・マルチアプリ ID プラットフォーム」（第39-42章）の実行可能な付属プロジェクトであり、書籍コードブロックの **source of truth** です。

## クイックスタート

```bash
npm install        # 依存関係のインストール
npm test           # 全量テスト（キーなし / Docker なし / ネットワークなしで実行可）
npm run dev        # ローカル開発（Vite）
npm run build      # 本番ビルド
```

上記はフロントエンド本リポジトリのものです。業務チェーン全体を通しで動かすには、各章の説明に従って対応するバックエンドとデータベースも起動してください（第39章参照）。

## 機能特性

- マルチテナント / マルチアプリ / ユーザー / ロール / メニュー / API キー / 監査イベントの管理画面
- orval が shared リポジトリの OpenAPI を読み込み `src/api/endpoints/` を生成（axios の名前付き関数）
- v0.3.0 からバックエンド設定は env に集約: `src/api/env.ts` を唯一のアダプタポイントとし、`backend-config.ts` に 3 つの getter

## 技術スタック

| 技術 | バージョン |
| :--- | :--- |
| React | ^19.0.0 |
| React Router DOM | ^7.0.0 |
| @tanstack/react-query | ^5.62.0 |
| orval（axios client） | ^7.5.0 |
| ajv | ^8.20.0 |
| TypeScript | 5.7 |
| Vite | ^6.0.0 |
| Vitest | ^2.1.0 |
| Tailwind CSS | ^4.3.3 |

> 依存バージョンは `version-lock.json` の `version_lock` と一致させ、lock 外のライブラリは導入しません。

## 関連書籍と章マッピング

> 同一ケーススタディリポジトリに他の書籍を後から紐付ける場合は、この節の下に書籍小節を追加します。

### 『React 基礎から実プロジェクトまで』（Amazon 電子書籍）

- 書籍ベースライン: タグ `v0.3.44-20260925`（凍結。本文のコードリストはこれを基準とします）
- 書籍の位置づけ: ケーススタディ2「SaaS マルチテナント・マルチアプリ ID プラットフォーム」。第39-42章をカバー

| 章 | 主題 | 対応ソースファイル |
| :--- | :--- | :--- |
| 39 | ケーススタディ2: SaaS アーキテクチャとマルチテナント | `src/pages/TenantListPage.tsx`、`src/components/tenant-switcher.tsx` |
| 40 | ケーススタディ2: ログイン認証と RBAC メニュー認可 | `src/pages/LoginPage.tsx`、`src/pages/RoleMenuGrantPage.tsx` |
| 41 | ケーススタディ2: ユーザー管理とアプリ統合 | `src/pages/UserListPage.tsx`、`src/pages/AppListPage.tsx` |
| 42 | フルスタックプロジェクトの総まとめとデプロイ | — |

## クイックリンク

- [CLAUDE.md](CLAUDE.md) — 開発規約とコーディング規範
- [システムアーキテクチャ](docs/ARCHITECTURE.md) — 構造 / 境界 / データフロー / 意思決定
- [機能仕様](docs/functions/function-tree.md) — 機能名・説明・受け入れ基準
- [今後の開発計画](PLAN.md) — TODO と反復の方向性
- [更新履歴](CHANGELOG.md) — バージョン変更履歴
