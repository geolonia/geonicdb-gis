# CLAUDE.md

このプロジェクトは、日本の地方自治体オープンデータを GeonicDB に NGSI-LD 形式で公開・編集するための GIS Web アプリ。

## 設計の柱

1. **Custom Data Models をスキーマソースに** — `/custom-data-models` API の `propertyDetails` からフォームを完全自動生成する。ハードコードされた型コンポーネントは作らない。
2. **自動保存（Google Spreadsheet 方式）** — フィールド変更を debounce して即 PATCH。保存ボタンを置かない。
3. **アクセス制御は GeonicDB の XACML に一任** — クライアントはロールでの UI 分岐を一切持たない。403 を受け取って初めてロールバック。
4. **ステータスワークフロー** — `status` 属性で `draft` / `in_review` / `published` / `rejected` / `archived` を管理。遷移ボタンは常に出す（許可は XACML）。
5. **未認証ユーザーを想定しない** — 自治体職員専用。未認証は LoginPage に強制リダイレクト。
6. **対象データは `/OpenData` スコープに限定** — エンティティの取得時に `scopeQ=/OpenData;/OpenData/#` を必ず付与し、作成時は `scope: ['/OpenData']`（または `/OpenData/<自治体>` のような子孫）を必ず付ける。`OPEN_DATA_SCOPE` 定数は `src/config.ts` に集約。

## scope 運用

- 取得: `useEntities` フックが `db.request()` 経由で `/ngsi-ld/v1/entities?scopeQ=/OpenData;/OpenData/#` を呼ぶ（SDK の `getEntities()` は scopeQ 未対応 → upstream issue #1132）
- 作成: 自動保存ロジックでは `scope: ['/OpenData']` を初期値として付与（Phase 4 で実装）
- 既存データ: `/高松市オープンデータ` のように別スコープのデータは本アプリの対象外。マイグレーション (`/OpenData/Takamatsu/...` などへの付け替え) が必要

## 技術スタック

- React 18 + TypeScript + Vite
- HashRouter（gh-pages サブパス配信を前提）
- @geolonia/embed（地図描画は本パッケージに統一）
- @mapbox/mapbox-gl-draw（描画 UI、CSS は `src/map/draw-overrides.css` で `.maplibregl-*` 互換に上書き）
- @geolonia/geonicdb-sdk（`db.login(email, password)` で認証。SDK が `tokenRefresh` で自動リフレッシュ）
- TanStack Query 5 / zod / TailwindCSS

## ワークツリー運用

```bash
git worktree add .worktrees/geonicdb-gis-<branch> -b <branch>
cd .worktrees/geonicdb-gis-<branch>
npm install
```

- 編集は必ずワークツリー上で行う
- `dev` サーバーはワークツリーから起動する
- 認証情報・API キーは `.env.local` で各自設定（リポジトリにコミットしない）

## 認証

- `POST /auth/login` (email + password) で JWT を取得（SDK の `db.login()` を使用）
- ログインフォームは `tenant`（自治体コード）+ `email` + `password` の 3 入力（pulse と同じパターン）
- トークンは `localStorage` に永続化、SDK の `tokenRefresh` イベントで自動更新
- GeonicDB の `/oauth/token` は `client_credentials` 専用で SPA 用途には使えない（PKCE 未対応）。将来 IdP 連携が必要になった場合は別途検討

## Phase 1 完了状況

| Phase | 状態 |
|---|---|
| 1. リポジトリ初期化 + email/password 認証 + 地図表示 | ✅ 完了 |
| 2. Custom Data Models フェッチ | 未着手 |
| 3. エンティティ取得 → 地図描画 | 未着手 |
| 4. SchemaDrivenForm + 自動保存 | 未着手 |
| 5. Polygon 描画 + GeoField | 未着手 |
| 6. ステータスワークフロー | 未着手 |
| 7. Custom Data Model 管理 UI | 未着手 |
| 8. WebSocket リアルタイム同期 | 未着手 |
| 9. Temporal 履歴 + Undo | 未着手 |
| 10. XACML 403 ハンドリング + gh-pages デプロイ | 未着手 |

詳細は `/Users/miya/.claude/plans/geonicdb-gis-clever-honey.md` 参照。
