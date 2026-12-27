import React from 'react';
import {AlertTriangle, CheckCircle2, Info} from 'lucide-react';

export type InlineNoticeTone = 'info' | 'warning' | 'error' | 'success';

interface InlineNoticeProps {
  children: React.ReactNode;
  tone?: InlineNoticeTone;
  role?: 'status' | 'alert';
  className?: string;
}

const TONE_STYLES: Record<InlineNoticeTone, string> = {
  info: 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  warning:
    'border-[var(--accent-terracotta)]/25 bg-[var(--accent-terracotta-soft)] text-[var(--accent-terracotta)]',
  error:
    'border-[var(--accent-terracotta)]/35 bg-[var(--accent-terracotta-soft)] text-[var(--accent-terracotta)]',
  success:
    'border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]',
};

const TONE_ICONS: Record<InlineNoticeTone, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  error: AlertTriangle,
  success: CheckCircle2,
};

export const InlineNotice: React.FC<InlineNoticeProps> = ({
  children,
  tone = 'info',
  role,
  className = '',
}) => {
  const Icon = TONE_ICONS[tone];
  return (
    <div
      role={role}
      className={`flex min-w-0 items-start gap-2 rounded-xl border px-3 py-2 text-[11px] leading-snug ${TONE_STYLES[tone]} ${className}`}
    >
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
};
