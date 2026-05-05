import { STATUSES, STATUS_LABEL, type Status } from './types';

export type StatusFilter = Status | 'all' | 'unset';

interface StatusFilterTabsProps {
  value: StatusFilter;
  onChange: (value: StatusFilter) => void;
  counts?: Partial<Record<StatusFilter, number>>;
}

const ORDER: StatusFilter[] = ['all', ...STATUSES, 'unset'];
const LABEL: Record<StatusFilter, string> = {
  all: 'すべて',
  unset: '未設定',
  draft: STATUS_LABEL.draft,
  in_review: STATUS_LABEL.in_review,
  published: STATUS_LABEL.published,
  rejected: STATUS_LABEL.rejected,
  archived: STATUS_LABEL.archived,
};

export const StatusFilterTabs = ({ value, onChange, counts }: StatusFilterTabsProps) => (
  <div className="flex items-center gap-1 overflow-x-auto rounded-md bg-white/95 p-1 text-xs shadow">
    {ORDER.map((k) => {
      const active = value === k;
      const count = counts?.[k];
      return (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          className={`whitespace-nowrap rounded-md border px-2 py-0.5 ${
            active
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          {LABEL[k]}
          {typeof count === 'number' && (
            <span
              className={`ml-1.5 inline-block min-w-[1.25rem] rounded-full px-1 text-center text-[10px] ${
                active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);
