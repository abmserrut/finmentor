import React from 'react';
import {
  Briefcase,
  GraduationCap,
  HeartPulse,
  Sprout,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type {AudienceId, LandingCopy} from './landingCopy';
import {RevealTitle} from './RevealTitle';

interface AudienceCardsProps {
  copy: LandingCopy;
}

const AUDIENCE_ICONS: Record<AudienceId, LucideIcon> = {
  salaried: Briefcase,
  freelancers: Wallet,
  families: Users,
  students: GraduationCap,
  retirees: HeartPulse,
  fresh_start: Sprout,
};

/**
 * Step A shot list for optional future editorial photography:
 * 01 payslip and calendar on a kitchen table, 02 laptop and paper invoices,
 * 03 shared grocery list on a counter, 04 study notebook and calculator,
 * 05 morning walk with a simple budget card, 06 blank notebook and seedling.
 * Until approved assets exist, cards use code-drawn Ritmo abstract art.
 */
const AudienceArt: React.FC<{id: AudienceId}> = ({id}) => {
  const shared = {
    viewBox: '0 0 320 112',
    preserveAspectRatio: 'xMidYMid slice' as const,
    className: 'absolute inset-0 h-full w-full',
    'aria-hidden': true,
    focusable: 'false' as const,
  };

  switch (id) {
    case 'salaried':
      return (
        <svg {...shared}>
          <rect width="320" height="112" fill="var(--bg-subtle)" />
          <rect x="36" y="58" width="22" height="36" rx="11" fill="var(--fm-accion)" fillOpacity="0.35" />
          <rect x="72" y="40" width="22" height="54" rx="11" fill="var(--fm-accion)" fillOpacity="0.55" />
          <rect x="108" y="24" width="22" height="70" rx="11" fill="var(--fm-accion)" />
          <rect x="144" y="40" width="22" height="54" rx="11" fill="var(--fm-mint)" />
          <rect x="180" y="24" width="22" height="70" rx="11" fill="var(--fm-accion)" />
          <rect x="216" y="40" width="22" height="54" rx="11" fill="var(--fm-accion)" fillOpacity="0.55" />
          <rect x="252" y="58" width="22" height="36" rx="11" fill="var(--fm-accion)" fillOpacity="0.35" />
          <circle cx="155" cy="18" r="5" fill="var(--fm-coral)" />
          <path d="M32 102 H288" stroke="var(--border-control)" strokeOpacity="0.45" strokeLinecap="round" />
        </svg>
      );

    case 'freelancers':
      return (
        <svg {...shared}>
          <rect width="320" height="112" fill="var(--bg-subtle)" />
          <path
            d="M24 84 C92 36 140 96 208 48 C242 24 274 30 300 44"
            fill="none"
            stroke="var(--fm-accion)"
            strokeWidth="2"
            strokeDasharray="2 7"
            strokeLinecap="round"
            opacity="0.8"
          />
          <rect x="68" y="30" width="68" height="58" rx="14" fill="var(--fm-superficie)" stroke="var(--fm-accion)" strokeOpacity="0.45" />
          <rect x="82" y="44" width="30" height="6" rx="3" fill="var(--fm-accion)" fillOpacity="0.65" />
          <rect x="82" y="58" width="40" height="5" rx="2.5" fill="var(--border-control)" fillOpacity="0.55" />
          <rect x="82" y="70" width="24" height="5" rx="2.5" fill="var(--border-control)" fillOpacity="0.35" />
          <rect x="146" y="22" width="74" height="64" rx="16" fill="var(--fm-superficie)" stroke="var(--fm-mint)" strokeOpacity="0.65" />
          <rect x="162" y="38" width="34" height="7" rx="3.5" fill="var(--fm-mint)" fillOpacity="0.8" />
          <rect x="162" y="54" width="44" height="5" rx="2.5" fill="var(--border-control)" fillOpacity="0.55" />
          <rect x="162" y="66" width="26" height="5" rx="2.5" fill="var(--border-control)" fillOpacity="0.35" />
          <circle cx="244" cy="72" r="14" fill="var(--fm-coral)" fillOpacity="0.22" />
          <circle cx="244" cy="72" r="5" fill="var(--fm-coral)" />
        </svg>
      );

    case 'families':
      return (
        <svg {...shared}>
          <rect width="320" height="112" fill="var(--bg-subtle)" />
          <path d="M48 92 V58 C48 38 64 24 86 24 C108 24 124 38 124 58 V92" fill="none" stroke="var(--fm-accion)" strokeWidth="2.5" opacity="0.55" />
          <path d="M122 92 V44 C122 28 136 16 154 16 C172 16 186 28 186 44 V92" fill="none" stroke="var(--fm-mint)" strokeWidth="2.5" />
          <path d="M184 92 V58 C184 38 200 24 222 24 C244 24 260 38 260 58 V92" fill="none" stroke="var(--fm-cautela)" strokeWidth="2.5" opacity="0.75" />
          <circle cx="154" cy="80" r="8" fill="var(--fm-coral)" />
          <path d="M40 96 H280" stroke="var(--border-control)" strokeOpacity="0.45" strokeLinecap="round" />
        </svg>
      );

    case 'students':
      return (
        <svg {...shared}>
          <rect width="320" height="112" fill="var(--bg-subtle)" />
          <path d="M48 80 C96 54 136 54 184 80" fill="none" stroke="var(--fm-accion)" strokeWidth="2.5" opacity="0.7" />
          <path d="M136 80 C184 54 224 54 272 80" fill="none" stroke="var(--fm-mint)" strokeWidth="2.5" />
          <line x1="160" y1="64" x2="160" y2="96" stroke="var(--fm-coral)" strokeWidth="3" strokeLinecap="round" />
          <rect x="74" y="34" width="86" height="5" rx="2.5" fill="var(--fm-accion)" fillOpacity="0.6" />
          <rect x="86" y="46" width="62" height="4" rx="2" fill="var(--border-control)" fillOpacity="0.5" />
          <rect x="160" y="34" width="86" height="5" rx="2.5" fill="var(--fm-mint)" fillOpacity="0.65" />
          <rect x="172" y="46" width="62" height="4" rx="2" fill="var(--border-control)" fillOpacity="0.5" />
          <circle cx="58" cy="28" r="4" fill="var(--fm-cautela)" />
        </svg>
      );

    case 'retirees':
      return (
        <svg {...shared}>
          <rect width="320" height="112" fill="var(--bg-subtle)" />
          <circle cx="228" cy="54" r="24" fill="var(--fm-cautela)" fillOpacity="0.24" />
          <circle cx="228" cy="54" r="10" fill="var(--fm-cautela)" fillOpacity="0.82" />
          <path d="M0 88 C64 66 128 66 192 88 C224 99 266 99 320 80" fill="none" stroke="var(--fm-accion)" strokeWidth="2.5" opacity="0.8" />
          <path d="M0 100 C72 82 144 82 216 100 C246 108 280 106 320 94" fill="none" stroke="var(--fm-mint)" strokeWidth="2" opacity="0.65" />
          <path d="M52 58 C74 42 100 42 122 58" fill="none" stroke="var(--fm-accion)" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          <path d="M68 70 C84 58 104 58 120 70" fill="none" stroke="var(--fm-accion)" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        </svg>
      );

    case 'fresh_start':
    default:
      return (
        <svg {...shared}>
          <rect width="320" height="112" fill="var(--bg-subtle)" />
          <rect x="52" y="76" width="42" height="18" rx="9" fill="var(--fm-accion)" fillOpacity="0.3" />
          <rect x="106" y="62" width="42" height="32" rx="10" fill="var(--fm-accion)" fillOpacity="0.5" />
          <rect x="160" y="46" width="42" height="48" rx="12" fill="var(--fm-accion)" fillOpacity="0.75" />
          <rect x="214" y="30" width="42" height="64" rx="14" fill="var(--fm-mint)" fillOpacity="0.9" />
          <path d="M235 32 C232 20 236 12 246 8" fill="none" stroke="var(--fm-mint)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M238 20 C246 18 250 22 252 28 C244 30 239 26 238 20Z" fill="var(--fm-mint)" />
          <circle cx="286" cy="26" r="4" fill="var(--fm-coral)" />
        </svg>
      );
  }
};

export const AudienceCards: React.FC<AudienceCardsProps> = ({copy}) => (
  <section
    id="who-its-for"
    className="relative border-t border-[var(--border-hairline)] px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
  >
    <div className="mx-auto max-w-6xl">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--fm-accion)] uppercase">
          {copy.audiences.kicker}
        </p>
        <RevealTitle className="font-display mt-3 text-3xl leading-tight tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
          {copy.audiences.title}
        </RevealTitle>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--fm-secundario)] sm:text-base">
          {copy.audiences.description}
        </p>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {copy.audiences.cards.map((card, index) => {
          const Icon = AUDIENCE_ICONS[card.id];
          return (
            <article
              key={card.id}
              className="group flex h-full flex-col overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-4 transition-colors duration-200 hover:border-[var(--fm-borde)] sm:p-5"
            >
              <div className="relative h-28 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                <AudienceArt id={card.id} />
                <span className="absolute top-3 left-3 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--fm-borde)] bg-[var(--fm-superficie)]/85 text-[var(--fm-accion)] backdrop-blur-sm">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span
                  aria-hidden="true"
                  className="absolute top-3 right-3 font-mono text-[10px] tracking-[0.12em] text-[var(--fm-secundario)]"
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <h3 className="font-display mt-4 text-lg leading-snug font-bold tracking-[-0.02em] text-[var(--fm-texto)]">
                {card.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--fm-secundario)]">
                {card.body}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  </section>
);
