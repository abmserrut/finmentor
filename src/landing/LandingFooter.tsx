import React from 'react';
import {ArrowUp} from 'lucide-react';
import {FinMentorLockup} from '../components/BrandLogo';
import type {LandingCopy} from './landingCopy';

interface LandingFooterProps {
  copy: LandingCopy;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({copy}) => (
  <footer className="border-t border-[var(--border-hairline)] px-4 pt-12 pb-8 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-sm">
          <FinMentorLockup
            variant="bare"
            iconSize={34}
            interactive={false}
            wordmarkClassName="text-[19px] leading-none"
          />
          <p className="mt-3 text-sm leading-relaxed text-[var(--fm-secundario)]">
            {copy.footer.tagline}
          </p>
        </div>

        <nav aria-label={copy.footer.navLabel}>
          <ul className="grid grid-cols-2 gap-x-10 gap-y-2.5 text-sm sm:text-right">
            {copy.footer.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="rounded-md text-[var(--fm-secundario)] transition-colors hover:text-[var(--fm-accion)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--fm-accion)]"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mt-10 flex flex-col gap-4 border-t border-[var(--border-hairline)] pt-6 text-xs leading-relaxed text-[var(--fm-secundario)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="font-semibold text-[var(--fm-texto)]">
            {copy.footer.disclaimer}
          </p>
          <p>{copy.footer.sourceNote}</p>
        </div>
        <a
          href="#top"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-full border border-[var(--fm-borde)] px-3.5 text-[11px] font-semibold text-[var(--fm-texto)] transition-colors hover:border-[var(--fm-accion)] hover:text-[var(--fm-accion)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] sm:self-auto"
        >
          {copy.footer.backToTop}
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  </footer>
);
