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

const AUDIENCE_IMAGES: Record<AudienceId, string> = {
  salaried: '/landing/audiences/salaried.webp',
  freelancers: '/landing/audiences/freelancers.webp',
  families: '/landing/audiences/families.webp',
  students: '/landing/audiences/students.webp',
  retirees: '/landing/audiences/retirees.webp',
  fresh_start: '/landing/audiences/fresh-start.webp',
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
              className="fm-gradient-border group flex h-full flex-col rounded-[26px] border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-4 transition-colors duration-200 sm:p-5"
            >
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                <img
                  src={AUDIENCE_IMAGES[card.id]}
                  alt=""
                  width={640}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full origin-top object-cover object-[50%_0%] transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute top-3 left-3 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-[#102328]/80 text-[#F6F8F2] shadow-[0_6px_18px_-10px_rgba(0,0,0,0.65)] backdrop-blur-md">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span
                  aria-hidden="true"
                  className="absolute top-3 right-3 inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-[#102328]/80 px-2.5 font-mono text-[10px] tracking-[0.12em] text-[#F6F8F2] shadow-[0_6px_18px_-10px_rgba(0,0,0,0.65)] backdrop-blur-md"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF8176]" />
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
