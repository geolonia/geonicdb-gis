# geonicdb-gis — 続きの作業

ローカル管理の TODO。GitHub 起票するときはこのファイルを各 issue の body 雛形として流用する。

参照: `/Users/miya/.claude/plans/geonicdb-gis-clever-honey.md` (全体計画)

完了状況: Phase 1〜7 完了 (`CLAUDE.md` の表を参照)。残るのは Phase 8〜10 と細かいフォローアップ。

---

## Phase 8: WebSocket リアルタイム同期

### 目的

別ブラウザ / 別ユーザーで行った編集を、開いている地図に WebSocket 経由で即時反映させる。レビュー依頼の遷移なども同期される。

### 実装方針

- ログイン直後に `db.connect()` → `db.subscribe({ entityTypes: ['*'], scopeQ: OPEN_DATA_SCOPE_QUERY })` で接続
- SDK 0.8.0 で `subscribe()` に `scopeQ` を渡せるので `/OpenData` 配下のみを受信
- `db.on('entityCreated' | 'entityUpdated' | 'entityDeleted', handler)` で React Query キャッシュへ反映
  - created/updated → `queryClient.setQueryData(['entity', tenant, id], ...)` で楽観反映 + `invalidateQueries(['entities'])`
  - deleted → 該当 id の cache を `removeQueries` + entities リストから除外
- 再接続: SDK の自動再接続 (指数バックオフ・最大 10 回) を利用。`db.on('reconnecting', ...)` を購読してヘッダに「再接続中…」インジケータを出す
- 自分の編集中エンティティに他者の変更が来たら警告 (Toast)
  - 編集中エンティティ id を `useRef` で保持し、entityUpdated イベントの id と一致したら warning

### 新規ファイル

- `src/realtime/useEntitySubscription.ts` — SDK の subscribe を React lifecycle に紐付け、React Query キャッシュへ反映
- `src/realtime/ConnectionIndicator.tsx` — ヘッダ右側に表示する接続状態 (connected / reconnecting / disconnected)

### 変更ファイル

- `src/App.tsx` — 認証済みツリーで useEntitySubscription を呼ぶ。
- `src/pages/AppPage.tsx` — ConnectionIndicator をヘッダに配置。

### 完了基準

- 2 つのブラウザ (同テナント / 異ユーザー) でログイン
- 片方で AED を作成 → もう片方の地図に WebSocket 経由で 1 秒以内に teal マーカーが現れる
- 片方でステータスを `in_review` → もう片方のマーカー色が amber に切り替わる
- ネットワーク切断 → 「再接続中…」表示が出る、復旧後に元の表示に戻る

### 検証手順

```
A: ブラウザ A (係長ロール) でログイン
B: ブラウザ B (一般職員ロール) で同テナントにログイン
A 側で AED を 1 個作成 → B 側に追加が見えること
B 側で属性を編集 → A 側にも反映
B 側で「レビューを依頼」 → A 側のフィルタ「レビュー待ち」に件数 +1
```

---

## Phase 9: Temporal 履歴 + Undo

### 目的

NGSI-LD Temporal API で過去状態を取得し、属性の変遷を時系列で見れる + 任意時点の状態に戻せるようにする。セッション内 Undo (Cmd+Z) も含む。

### 実装方針

- `EntityDetailPanel` に「履歴」タブを追加 (既存「scope / system fields」セクションを `details` に並べる)
- `db.getTemporalEntity(id, { timeproperty: 'modifiedAt', timeAt, endTimeAt })` で過去 24h 等を取得 (SDK 0.8.0 で対応済)
- 履歴は属性ごとの timestamp / value のテーブルで表示
- 「この状態に戻す」 → 該当時点の属性で `db.updateEntity(id, attrs)` を実行
- セッション内 Undo は `useReducer` の履歴スタック (直近 20 件) で対応
  - `useAutoSave` / `useUpdateGeometry` / `useStatusTransition` の各箇所でスタックに push
  - Cmd+Z / Ctrl+Z (HotKey listener) で pop → 逆操作を発火

### 新規ファイル

- `src/history/HistoryPanel.tsx` — temporal table 表示
- `src/history/useUndoStack.ts` — 履歴スタック
- `src/history/useTemporalEntity.ts` — React Query ラッパ
- `src/history/keyboard.ts` — Cmd+Z handler

### 変更ファイル

- `src/entities/EntityDetailPanel.tsx` — タブ切替: 「属性」/「履歴」
- 各 mutation 呼び出し箇所 — 履歴スタックへの記録

### 完了基準

- エンティティの属性を 3 回編集 → 履歴タブに 3 件表示
- 1 つ前の状態に「戻す」 → 地図 / フォームに反映
- Cmd+Z で直前の属性編集 / 削除を取り消し可能

### 検証手順

```
PointOfInterest を 1 件選び name を 3 回変更
→ 履歴タブに 3 エントリ
→ 中央のエントリの「戻す」 → name が当時の値に
→ Cmd+Z → 戻す直前 (= 最新) の name へ
```

---

## Phase 10: XACML 403 ハンドリング + gh-pages デプロイ

### 目的

権限の無い遷移操作を 403 で弾かれたときの UI 表現を整える + 静的ホスティング (gh-pages) で公開する。

### 実装方針 (XACML)

- SDK の `AuthorizationError` を `try/catch` で受けて、トースト or インライン表示
  - 自動保存中に 403 → SaveIndicator が `error` + 「権限がありません (XACML deny)」を表示
  - ステータス遷移ボタンで 403 → StatusTransitionButtons の error 表示 (現状実装済 — メッセージを 403 専用に分岐)
  - 削除で 403 → UndoToast を出さず、エラートーストを表示
- `AuthenticationError` (401) → ログイン画面へ誘導 (リフレッシュ失敗時)
- `ValidationError` (422) / 400 → 該当属性のフィールド下にインライン (Phase 4 で対応済の延長)
- 「クライアントは権限分岐ロジックを持たない」原則を守る — エラーコードに反応するだけ

### 実装方針 (gh-pages)

- `vite.config.ts`: `base: '/geonicdb-gis/'` (リポジトリ作成名に合わせる)
- `public/404.html`: HashRouter 用フォールバック (`index.html` と同じ内容)
- `.github/workflows/deploy.yml`:
  - main push → `npm ci && npm run build` → `peaceiris/actions-gh-pages` で `dist/` を gh-pages ブランチへ
  - 環境変数 (`VITE_GEONICDB_URL`, `VITE_GEOLONIA_API_KEY`) は GitHub Secrets から渡す
- 公開時の Geolonia API キーは公開鍵で問題ない (CORS / referrer ホワイトリスト前提)

### 新規ファイル

- `.github/workflows/deploy.yml`
- `public/404.html`
- `src/errors/AuthzErrorToast.tsx` (or 既存 UndoToast にエラーバリアントを追加)
- `src/errors/useAuthErrorBoundary.ts` — グローバルに 401 を捕捉してログアウト誘導

### 変更ファイル

- `vite.config.ts` — base
- `src/save/useAutoSave.ts` / `src/entities/useUpdateGeometry.ts` / `src/status/useStatusTransition.ts` — 403 を AuthorizationError として識別
- `src/data-models/DataModelAdminPage.tsx` — 削除 / 属性追加で 403 → 「権限がありません」表示

### 完了基準

- 一般職員ロールで「公開する」を押す → 自動保存が 403、SaveIndicator に「権限がないため保存できませんでした」と表示、UI は元に戻る
- 係長ロールで同じ操作 → 成功して `published` に
- クライアントコードに権限分岐ロジックが無いことをレビューで確認 (ボタン非表示等をロールでやっていない)
- main にマージ → GitHub Actions が走る
- `https://<org>.github.io/geonicdb-gis/` でログイン〜自動保存編集〜レビュー〜公開が動作

---

## フォローアップ (Phase 連動以外)

### F-1. 属性編集 UI のフル化

- 現状の AddAttrDialog は name / ngsiType / valueType / required / description のみ
- 不足: validation.minimum / maximum / minLength / maxLength / pattern / enum、defaultValue、indexed フラグ、既存属性の編集 / 削除
- これらは Custom Data Model 運用で必要 (Phase 7 完了基準の最小ラインは満たしたが、運用フェーズで追加)

### F-2. GeoField の form 内編集トリガー

- 現状: EntityDetailPanel ヘッダの「地図で編集」ボタンで location を編集
- 追加: SchemaDrivenForm 内の `geo` 種別フィールドに同じトリガーを生やす (複数の GeoProperty を持つモデルでは location 以外も編集可能に)
- `useAutoSave` が今は素の値しか受け取らないので、kind=geo の場合は GeoJsonGeometry をそのまま `{ type: 'GeoProperty', value }` で投げるロジックを差し込む

### F-3. JSON-LD context の自治体別運用

- `public/contexts/<tenant>.jsonld` を gh-pages 経由で配信、`CustomDataModel.contextUrl` に指定する運用テンプレを seeds に追加

### F-4. アクセシビリティ + キーボードショートカット

- Cmd+S を no-op に (自動保存なので)
- Esc で各種ダイアログを閉じる
- Tab フォーカス順の整備

### F-5. テスト整備

- Vitest 導入: status/types.ts の helper / seeds/index の merge 結果 / modelToFields の各 valueType 変換
- Playwright で smoke test (ログイン → 地図表示 → 1 件作成 → 保存 → 削除)
- gh-pages 公開後の e2e

---

## 開発ワークフロー覚書

- 各 Phase は別ワークツリー (`.worktrees/geonicdb-gis-phase<N>-<topic>`) で進める
- main へのマージは fast-forward で。コミットメッセージは `feat(scope): ...` で統一
- リモート未設定 — GitHub 起票する場合はまず `gh repo create geolonia/geonicdb-gis` から
- SDK upgrade が必要になったら `npm install @geolonia/geonicdb-sdk@^X.Y.Z` の後、`CLAUDE.md` の scope 運用説明も同期する
