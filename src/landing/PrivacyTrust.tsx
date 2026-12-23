import {handleClientLinkClick} from '../navigation';
import React from 'react';
import {
  ArrowUpRight,
  FileText,
  HardDrive,
  Info,
  Lock,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import {
  LANDING_LINKS,
  type LandingCopy,
  type PrivacyId,
} from './landingCopy';
import {RevealTitle} from './RevealTitle';

interface PrivacyTrustProps {
  copy: LandingCopy;
}

const PRIVACY_ICONS: Record<PrivacyId, LucideIcon> = {
  bank_free: Lock,
  local_only: ShieldCheck,
  statements: FileText,
  device_first: HardDrive,
};

export const PrivacyTrust: React.FC<PrivacyTrustProps> = ({copy}) => (
  <section
    id="privacy"
    className="relative border-t border-[var(--border-hairline)] px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
  >
    <div className="mx-auto max-w-6xl">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--fm-accion)] uppercase">
          {copy.privacy.kicker}
        </p>
        <RevealTitle className="font-display mt-3 text-3xl leading-tight tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
          {copy.privacy.title}
        </RevealTitle>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--fm-secundario)] sm:text-base">
          {copy.privacy.description}
        </p>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {copy.privacy.cards.map((card) => {
          const Icon = PRIVACY_ICONS[card.id];
          return (
            <a
              key={card.id}
              href={LANDING_LINKS.privacy}
              onClick={(event) => handleClientLinkClick(event, LANDING_LINKS.privacy)}
              className="fm-gradient-border group block rounded-[26px] border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-5 transition-colors focus-visible:outline-none sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--fm-accion)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="h-4 w-4 text-[var(--fm-secundario)] transition-colors group-hover:text-[var(--fm-accion)]"
                  aria-hidden="true"
                />
              </div>
              <h3 className="font-display mt-4 text-lg font-bold tracking-[-0.02em] text-[var(--fm-texto)]">
                {card.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--fm-secundario)]">
                {card.body}
              </p>
            </a>
          );
        })}
      </div>

      <p className="mx-auto mt-6 flex max-w-3xl items-start justify-center gap-2 text-center text-xs leading-relaxed text-[var(--fm-secundario)]">
        <Info
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fm-accion)]"
          aria-hidden="true"
        />
        <span>{copy.privacy.note}</span>
      </p>
    </div>
  </section>
);
