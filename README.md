# geonicdb-gis

日本の地方自治体オープンデータを GeonicDB (NGSI-LD) で公開・編集するための GIS Web アプリケーション。背景地図には Geolonia Maps を使用する。

## 主な特徴

- **Custom Data Models 駆動** — テナントごとに型・属性・バリデーションを定義し、フォームを完全自動生成
- **自動保存** — Google Spreadsheet のように編集即反映 (保存ボタンなし、500ms デバウンス)
- **ステータスワークフロー** — 下書き → レビュー待ち → 公開、差し戻し / アーカイブ、監査属性も自動刻印
- **リアルタイム共同編集** — WebSocket 経由でほかの職員の変更を即時反映 (`scopeQ` で `/OpenData` 配下のみ購読)
- **アクセス制御は GeonicDB の XACML に一任** — クライアントは権限判定を持たない、403 を受けて初めてロールバック
- **プログレッシブロード** — 100 件/ページ + `db.count` で進捗ピル表示
- **位置情報のない型もサポート** — `GeoProperty` が無い型は表ビューに自動切替
- **IME 対応** — 日本語入力中に外部更新で値が消えない controlled input
- **`/OpenData` スコープに限定** — 取得・作成・編集すべて NGSI-LD scope `/OpenData` 配下のみを対象 (定数は `src/config.ts`)

## 機能 (実装済 — Phase 1〜8)

- ログイン (email + password, JWT を localStorage に永続化、SDK の `tokenRefresh` で自動更新)
- エンティティ取得 → 地図 / 表ビューに描画 (型に `GeoProperty` が無ければ自動で表へ)
- Point / LineString / Polygon の描画 → 新規作成 (mapbox-gl-draw)
- 既存ジオメトリの再編集 (Draw direct_select + 500ms デバウンス PATCH)
- ステータスバッジ / フィルタタブ / 遷移ボタン
- 作成日 / 更新日表示
- リアルタイム同期 + 接続インジケータ
- 削除 → Undo トースト
- データモデル管理ページ (一覧 / 削除 / 属性追加 / JSON 直貼り作成 / テンプレ一括投入)
- 4 種の seed: AedLocation / PointOfInterest / EvacuationShelter / HazardZone (`status` mixin 自動マージ)

詳細な計画と未実装項目は [TODO.md](./TODO.md) と `CLAUDE.md` 参照。

## セットアップ

```bash
npm install
cp .env.example .env.local
# .env.local を編集して VITE_GEONICDB_URL / VITE_GEOLONIA_API_KEY を設定
npm run dev
```

ログイン画面ではテナント (自治体コード) + メールアドレス + パスワードを入力する。GeonicDB の `/auth/login` で JWT を発行し、SDK が `tokenRefresh` で自動更新する。

## 環境変数

| 変数 | 用途 | デフォルト |
|---|---|---|
| `VITE_GEONICDB_URL` | GeonicDB エンドポイント | `https://geonicdb.geolonia.com` |
| `VITE_GEOLONIA_API_KEY` | Geolonia Maps API キー | 必須 |
| `VITE_OPEN_DATA_SCOPE` | 作成時の scope | `/OpenData` |
| `VITE_OPEN_DATA_SCOPE_QUERY` | 取得時の scopeQ | `/OpenData;/OpenData/#` |

## スクリプト

| コマンド | 内容 |
|---|---|
| `npm run dev` | Vite 開発サーバ |
| `npm run build` | 型チェック + 本番ビルド |
| `npm run preview` | ビルド結果のプレビュー |
| `npm run lint` | ESLint |

## 技術スタック

- React 18 + TypeScript + Vite
- HashRouter (gh-pages サブパス配信を想定)
- [@geolonia/embed](https://docs.geolonia.com/) (Geolonia Maps / MapLibre GL JS)
- [@geolonia/geonicdb-sdk](https://www.npmjs.com/package/@geolonia/geonicdb-sdk) 0.8+ (REST + WebSocket + キャッシュ + scopeQ)
- [@mapbox/mapbox-gl-draw](https://github.com/mapbox/mapbox-gl-draw) (描画 UI、`displayControlsDefault: false` で自前 UI からモード操作)
- TanStack Query 5 / TailwindCSS

## デプロイ

GitHub Pages 想定。`vite.config.ts` の `base` をリポジトリ名に揃え、`.github/workflows/deploy.yml` で main push 時に自動配信する計画 (Phase 10)。

## 関連プロジェクト

- [geonicdb](https://github.com/geolonia/geonicdb) — Context Broker 本体
- [@geolonia/geonicdb-sdk](https://www.npmjs.com/package/@geolonia/geonicdb-sdk) — JS SDK
- [geonicdb-pulse](https://github.com/geolonia/geonicdb-pulse) — リアルタイム可視化サンプル

## License

AGPL-3.0-or-later (GeonicDB 本体と同等)
