#!/usr/bin/env node
/**
 * 既存 NGSI-LD エンティティの scope 配列に `/OpenData` を追加するマイグレーション。
 *
 * GeonicDB は scope の更新を merge / replace いずれの upsert でも silently drop
 * するため (memory および実機で確認済み)、本スクリプトは
 * **DELETE → POST (再作成)** で書き換える。属性は GET 結果をそのまま再 POST
 * することで保持する。createdAt / modifiedAt / version は再生成される (※ 破壊的)。
 *
 * 使い方:
 *   node scripts/migrate-add-opendata-scope.mjs \
 *     --base https://geonicdb.geolonia.com \
 *     --tenant <tenant> \
 *     --email <email> \
 *     --password <password> \
 *     --types AedLocation,PublicToilet \
 *     [--scope /OpenData] \
 *     [--dry-run]
 *
 * 環境変数でも指定可: GEONICDB_URL / GEONICDB_TENANT / GEONICDB_EMAIL / GEONICDB_PASSWORD
 *
 * 関連:
 * - geolonia/geonicdb (memory): scope is create-only on existing entities
 * - 本リポジトリ phase3 で /OpenData スコープに限定する設計に揃えるため
 */

const args = parseArgs(process.argv.slice(2));

const baseUrl = args.base ?? process.env.GEONICDB_URL ?? 'https://geonicdb.geolonia.com';
const tenant = args.tenant ?? process.env.GEONICDB_TENANT;
const email = args.email ?? process.env.GEONICDB_EMAIL;
const password = args.password ?? process.env.GEONICDB_PASSWORD;
const targetScope = args.scope ?? '/OpenData';
const types = (args.types ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const concurrency = Number(args.concurrency ?? 8);
const dryRun = Boolean(args['dry-run']);

if (!tenant || !email || !password || types.length === 0) {
  console.error('Missing required args. See header docblock for usage.');
  process.exit(1);
}

const log = (...m) => console.log('[migrate]', ...m);

const login = async () => {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'NGSILD-Tenant': tenant },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`login failed ${res.status}: ${await res.text()}`);
  const { accessToken } = await res.json();
  return accessToken;
};

const chunked = (arr, n) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};

const main = async () => {
  log('config', { baseUrl, tenant, types, targetScope, concurrency, dryRun });

  const token = await login();
  const headers = {
    Authorization: `Bearer ${token}`,
    'NGSILD-Tenant': tenant,
    'Content-Type': 'application/ld+json',
  };

  const total = { ok: 0, skipped: 0, failed: 0 };

  for (const type of types) {
    log(`fetching ${type}...`);
    const list = await fetch(`${baseUrl}/ngsi-ld/v1/entities?type=${type}&limit=1000`, { headers })
      .then((r) => r.json());
    log(`  ${list.length} entities`);

    const counts = { ok: 0, skipped: 0, failed: 0 };
    for (const chunk of chunked(list, concurrency)) {
      const out = await Promise.all(chunk.map((entity) => migrateOne(entity, headers, dryRun)));
      for (const r of out) {
        if (r === 'ok') counts.ok++;
        else if (r === 'skipped') counts.skipped++;
        else counts.failed++;
      }
    }
    log(`  ${type}: ok=${counts.ok}, skipped=${counts.skipped}, failed=${counts.failed}`);
    total.ok += counts.ok;
    total.skipped += counts.skipped;
    total.failed += counts.failed;
  }

  log('done', total);
};

async function migrateOne(entity, headers, dryRun) {
  const scope = entity.scope ?? [];
  if (scope.includes(targetScope)) return 'skipped';
  const newScope = [...scope, targetScope];
  if (dryRun) return 'ok';

  const { createdAt, modifiedAt, version, ...rest } = entity;
  const recreated = { ...rest, scope: newScope };

  const delRes = await fetch(
    `${baseUrl}/ngsi-ld/v1/entities/${encodeURIComponent(entity.id)}`,
    { method: 'DELETE', headers },
  );
  if (!delRes.ok) return `delete-${delRes.status}`;
  const postRes = await fetch(`${baseUrl}/ngsi-ld/v1/entities`, {
    method: 'POST', headers, body: JSON.stringify(recreated),
  });
  return postRes.status === 201 ? 'ok' : `post-${postRes.status}`;
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) continue;
    const key = k.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      out[key] = true;
    } else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
