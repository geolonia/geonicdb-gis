# geonicdb-gis

日本の地方自治体オープンデータを GeonicDB（NGSI-LD）で公開・編集するための GIS Web アプリケーション。背景地図には Geolonia Maps を使用する。

## 主な特徴

- **Custom Data Models 駆動** — テナントごとに型・属性・バリデーションを定義し、フォームを完全自動生成
- **自動保存** — Google Spreadsheet のように編集即反映（保存ボタンなし）
- **ステータスワークフロー** — 下書き → レビュー待ち → 公開、差し戻し / アーカイブ
- **リアルタイム共同編集** — WebSocket 経由でほかの職員の変更を即時反映
- **アクセス制御は GeonicDB の XACML に一任** — クライアントは権限判定を持たない
- **GitHub Pages 配信** — 静的 SPA、email + password で GeonicDB に認証
- **`/OpenData` スコープに限定** — 取得・作成・編集すべて NGSI-LD scope `/OpenData` 配下のみを対象 (定数は `src/config.ts`)

## セットアップ

```bash
npm install
cp .env.example .env.local
# .env.local を編集して VITE_GEONICDB_URL / VITE_GEOLONIA_API_KEY を設定
npm run dev
```

ログイン画面ではテナント（自治体コード）+ メールアドレス + パスワードを入力する。GeonicDB の `/auth/login` で JWT を発行し、SDK が `tokenRefresh` で自動更新する。

## スクリプト

| コマンド | 内容 |
|---|---|
| `npm run dev` | Vite 開発サーバー (http://localhost:8080) |
| `npm run build` | 本番ビルド |
| `npm run preview` | ビルド結果のプレビュー |
| `npm run typecheck` | TypeScript 型チェック |
| `npm run lint` | ESLint |

## 技術スタック

- React 18 + TypeScript + Vite
- @geolonia/embed (Geolonia Maps / MapLibre GL)
- @geolonia/geonicdb-sdk (GeonicDB クライアント)
- @mapbox/mapbox-gl-draw (描画 UI、CSS クラス互換 override 対応)
- TanStack Query 5 / zod / TailwindCSS
- HashRouter (gh-pages 配信を想定)

## デプロイ

GitHub Pages もしくはカスタムドメインへ main push で自動デプロイ予定（`.github/workflows/deploy.yml`）。サブパス配信が必要になった場合は `vite.config.ts` の `base` を設定する。

## 関連プロジェクト

- [geonicdb](https://github.com/geolonia/geonicdb) — Context Broker 本体
- [@geolonia/geonicdb-sdk](https://www.npmjs.com/package/@geolonia/geonicdb-sdk) — JS SDK
- [geonicdb-pulse](https://github.com/geolonia/geonicdb-pulse) — リアルタイム可視化サンプル
