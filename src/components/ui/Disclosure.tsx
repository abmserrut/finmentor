import React, {useId, useState} from 'react';
import {ChevronDown} from 'lucide-react';

interface DisclosureProps {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  panelClassName?: string;
}

export const Disclosure: React.FC<DisclosureProps> = ({
  title,
  children,
  defaultOpen = false,
  className = '',
  panelClassName = '',
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div
      className={`min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${className}`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-[36px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
      >
        <span className="min-w-0 truncate">{title}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={`border-t border-[var(--border-hairline)] px-3 py-2.5 ${panelClassName}`}
      >
        {open ? children : null}
      </div>
    </div>
  );
};
