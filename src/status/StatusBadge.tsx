import { STATUS_BADGE_CLASS, STATUS_LABEL, type Status } from './types';

interface StatusBadgeProps {
  status: Status | null;
  size?: 'sm' | 'xs';
}

export const StatusBadge = ({ status, size = 'sm' }: StatusBadgeProps) => {
  const sizeClass = size === 'xs' ? 'text-[10px] px-1.5 py-0' : 'text-[11px] px-2 py-0.5';
  if (!status) {
    return (
      <span
        className={`inline-flex items-center rounded-full border border-slate-200 bg-white text-slate-400 ${sizeClass}`}
      >
        未設定
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border ${STATUS_BADGE_CLASS[status]} ${sizeClass}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
};
