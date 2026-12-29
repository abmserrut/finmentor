import {handleClientLinkClick} from '../navigation';
import React from 'react';
import {ArrowUpRight, Moon, Sun} from 'lucide-react';
import {FinMentorLockup, PWAInstallButton} from '../components/BrandLogo';
import {
  LANDING_LINKS,
  type LandingCopy,
  type LandingLang,
  type LandingTheme,
} from './landingCopy';

interface LandingHeaderProps {
  lang: LandingLang;
  theme: LandingTheme;
  copy: LandingCopy;
  onLanguageChange: (nextLang: LandingLang) => void;
  onThemeChange: (nextTheme: LandingTheme) => void;
}

const NAV_ITEMS: {href: string; key: keyof LandingCopy['header']['nav']}[] = [
  {href: '#walkthrough', key: 'walkthrough'},
  {href: '#how-it-works', key: 'howItWorks'},
  {href: '#who-its-for', key: 'audiences'},
  {href: '#privacy', key: 'privacy'},
  {href: '#faq', key: 'faq'},
];

export const LandingHeader: React.FC<LandingHeaderProps> = ({
  lang,
  theme,
  copy,
  onLanguageChange,
  onThemeChange,
}) => {
  const languageCodes: LandingLang[] = ['es', 'en'];
  const isLight = theme === 'light';

  return (
    <header className="fm-landing-header sticky top-0 z-50">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <a
          href="#top"
          aria-label="FinMentor"
          className="inline-flex shrink-0 items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--fm-accion)]"
        >
          <FinMentorLockup
            variant="bare"
            iconSize={32}
            wordmarkClassName="hidden text-[19px] leading-none sm:inline"
          />
        </a>

        <nav
          aria-label={copy.header.navLabel}
          className="hidden items-center gap-6 lg:flex"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-md text-xs font-semibold text-[var(--fm-secundario)] transition-colors hover:text-[var(--fm-texto)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--fm-accion)]"
            >
              {copy.header.nav[item.key]}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <div
            role="group"
            aria-label={copy.header.languageLabel}
            className="inline-flex items-center"
          >
            {languageCodes.map((code, index) => {
              const active = lang === code;
              return (
                <React.Fragment key={code}>
                  {index > 0 && (
                    <span
                      aria-hidden="true"
                      className="px-0.5 text-[11px] text-[var(--fm-borde)]"
                    >
                      |
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onLanguageChange(code)}
                    aria-pressed={active}
                    className={`h-9 min-w-[30px] rounded-lg px-1 text-[11px] font-bold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] ${
                      active
                        ? 'text-[var(--fm-accion)]'
                        : 'text-[var(--fm-secundario)] hover:text-[var(--fm-texto)]'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onThemeChange(isLight ? 'dark' : 'light')}
            aria-label={copy.header.themeLabel}
            aria-pressed={isLight}
            title={copy.header.themeLabel}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--fm-borde)] bg-transparent text-[var(--fm-secundario)] transition-colors hover:border-[var(--fm-accion)] hover:bg-[var(--fm-superficie)]/70 hover:text-[var(--fm-accion)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
          >
            {isLight ? (
              <Moon
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : (
              <Sun
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
          </button>

          <a
            href={LANDING_LINKS.demo}
            onClick={(event) => handleClientLinkClick(event, LANDING_LINKS.demo)}
            className="fm-btn-secondary fm-gradient-border hidden min-h-[40px] items-center rounded-full px-4 text-xs font-semibold sm:inline-flex"
          >
            {copy.header.demo}
          </a>

          <PWAInstallButton
            label={copy.header.installApp}
            lang={lang}
            variant="header"
            alwaysShow
          />

          <a
            href={LANDING_LINKS.openApp}
            onClick={(event) => handleClientLinkClick(event, LANDING_LINKS.openApp)}
            className="fm-btn-gradient fm-gradient-border inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 text-xs font-semibold sm:gap-1.5 sm:px-4"
          >
            <span className="sm:hidden">{copy.header.openAppShort}</span>
            <span className="hidden sm:inline">{copy.header.openApp}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
};
