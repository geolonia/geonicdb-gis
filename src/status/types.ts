import { extractAttrValue } from '@/entities/attr';
import type { NgsiLdEntity } from '@/entities/types';

export const STATUSES = [
  'draft',
  'in_review',
  'published',
  'rejected',
  'archived',
] as const;

export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  draft: '下書き',
  in_review: 'レビュー待ち',
  published: '公開中',
  rejected: '差し戻し',
  archived: 'アーカイブ',
};

/** マーカー / バッジ色 (Tailwind と整合する HEX) */
export const STATUS_COLOR: Record<Status, string> = {
  draft: '#94a3b8', // slate-400
  in_review: '#f59e0b', // amber-500
  published: '#10b981', // emerald-500
  rejected: '#ef4444', // red-500
  archived: '#cbd5e1', // slate-300
};

export const STATUS_BADGE_CLASS: Record<Status, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-300',
  in_review: 'bg-amber-50 text-amber-800 border-amber-300',
  published: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  rejected: 'bg-red-50 text-red-700 border-red-300',
  archived: 'bg-slate-50 text-slate-500 border-slate-200',
};

export const isStatus = (v: unknown): v is Status =>
  typeof v === 'string' && (STATUSES as readonly string[]).includes(v);

/** Entity の status 属性 (Property: { type, value }) を取り出す。未設定なら null */
export const getEntityStatus = (entity: NgsiLdEntity | null | undefined): Status | null => {
  if (!entity) return null;
  const v = extractAttrValue(entity.status);
  return isStatus(v) ? v : null;
};

/** 許可される遷移 (UI 上はすべて表示するが、これ以外は actionable でない) */
export const STATUS_TRANSITIONS: Array<{
  from: Status | null;
  to: Status;
  label: string;
  /** Confirmation コメント入力を必須にするか (差し戻しのみ) */
  requiresComment?: boolean;
}> = [
  { from: 'draft', to: 'in_review', label: 'レビューを依頼' },
  { from: 'in_review', to: 'published', label: '公開する' },
  { from: 'in_review', to: 'rejected', label: '差し戻す', requiresComment: true },
  { from: 'rejected', to: 'draft', label: '下書きに戻す' },
  { from: 'published', to: 'archived', label: '公開停止' },
  { from: 'archived', to: 'draft', label: '下書きに戻す' },
  // status が未設定のエンティティ向け: draft で開始
  { from: null, to: 'draft', label: '下書きにする' },
];

export const transitionsFrom = (current: Status | null) =>
  STATUS_TRANSITIONS.filter((t) => t.from === current);
