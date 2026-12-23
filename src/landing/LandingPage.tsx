import {handleClientLinkClick} from '../navigation';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowRight, ShieldCheck} from 'lucide-react';
import {AudienceCards} from './AudienceCards';
import {FaqAccordion} from './FaqAccordion';
import {HeroPrompt} from './HeroPrompt';
import {HowItWorks} from './HowItWorks';
import {LandingFooter} from './LandingFooter';
import {LandingHeader} from './LandingHeader';
import {LiveFlows} from './LiveFlows';
import {Manifesto} from './Manifesto';
import {PrivacyTrust} from './PrivacyTrust';
import {RevealTitle} from './RevealTitle';
import {WalkthroughVideo} from './WalkthroughVideo';
import {
  LANDING_COPY,
  LANDING_DEFAULT_THEME,
  LANDING_LANGUAGE_STORAGE_KEY,
  LANDING_LINKS,
  LANDING_THEME_STORAGE_KEY,
  type LandingLang,
  type LandingTheme,
} from './landingCopy';
import './landing.css';

function readInitialLanguage(): LandingLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const stored = window.localStorage.getItem(LANDING_LANGUAGE_STORAGE_KEY);
    if (stored === 'es' || stored === 'en') return stored;
  } catch {
    // Storage can be unavailable in private contexts; English remains default.
  }
  return 'en';
}

function readInitialTheme(): LandingTheme {
  if (typeof window === 'undefined') return LANDING_DEFAULT_THEME;
  try {
    const stored = window.localStorage.getItem(LANDING_THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Storage can be unavailable in private contexts; dark remains default.
  }
  return LANDING_DEFAULT_THEME;
}

export const LandingPage: React.FC = () => {
  const [lang, setLang] = useState<LandingLang>(readInitialLanguage);
  const [theme, setTheme] = useState<LandingTheme>(readInitialTheme);
  const copy = LANDING_COPY[lang];
  const originalRef = useRef<{
    title: string;
    htmlLang: string;
    meta: Element | null;
    description: string | null;
  } | null>(null);

  useEffect(() => {
    const existingMeta = document.querySelector('meta[name="description"]');
    originalRef.current = {
      title: document.title,
      htmlLang: document.documentElement.lang,
      meta: existingMeta,
      description: existingMeta?.getAttribute('content') ?? null,
    };
    return () => {
      const original = originalRef.current;
      if (!original) return;
      document.title = original.title;
      document.documentElement.lang = original.htmlLang;
      if (original.meta) {
        if (original.description === null) {
          original.meta.removeAttribute('content');
        } else {
          original.meta.setAttribute('content', original.description);
        }
      } else {
        document.querySelector('meta[name="description"]')?.remove();
      }
    };
  }, []);

  useEffect(() => {
    document.title = copy.meta.title;
    document.documentElement.lang = lang;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', copy.meta.description);
  }, [copy, lang]);

  const handleLanguageChange = useCallback((nextLang: LandingLang) => {
    setLang(nextLang);
    try {
      window.localStorage.setItem(LANDING_LANGUAGE_STORAGE_KEY, nextLang);
    } catch {
      // The toggle still works for this session if storage is unavailable.
    }
  }, []);

  const handleThemeChange = useCallback((nextTheme: LandingTheme) => {
    setTheme(nextTheme);
    try {
      window.localStorage.setItem(LANDING_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // The toggle still works for this session if storage is unavailable.
    }
  }, []);

  return (
    <div
      className={`fm-landing min-h-screen bg-[var(--fm-canvas)] text-[var(--fm-texto)] antialiased ${
        theme === 'light' ? 'fm-landing--light' : ''
      }`}
      data-landing-theme={theme}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-full focus:bg-[var(--fm-accion)] focus:px-4 focus:text-sm focus:font-semibold focus:text-[var(--fm-tinta-accion)] focus:outline-2 focus:outline-offset-2 focus:outline-[var(--fm-texto)]"
      >
        {copy.skipLink}
      </a>

      <LandingHeader
        lang={lang}
        theme={theme}
        copy={copy}
        onLanguageChange={handleLanguageChange}
        onThemeChange={handleThemeChange}
      />

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <HeroPrompt lang={lang} copy={copy} />
        <WalkthroughVideo lang={lang} copy={copy} />
        <Manifesto copy={copy} />
        <LiveFlows lang={lang} copy={copy} />
        <HowItWorks copy={copy} />
        <AudienceCards copy={copy} />
        <PrivacyTrust copy={copy} />
        <FaqAccordion copy={copy} theme={theme} />

        <section className="relative overflow-hidden border-t border-[var(--border-hairline)] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="fm-landing-glow-layer" aria-hidden="true">
            <span className="fm-landing-glow fm-landing-glow--teal" />
            <span className="fm-landing-glow fm-landing-glow--amber" />
          </div>
          <div className="fm-gradient-border relative mx-auto max-w-5xl overflow-hidden rounded-[32px] border border-[var(--fm-borde)] bg-[var(--fm-superficie)] px-6 py-10 text-center shadow-[0_32px_90px_-48px_rgba(0,0,0,0.95)] sm:px-10 sm:py-12">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--fm-accion)] uppercase">
              {copy.cta.kicker}
            </p>
            <RevealTitle className="font-display mx-auto mt-3 max-w-2xl text-3xl leading-[1.05] font-bold tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
              {copy.cta.title}
            </RevealTitle>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--fm-secundario)] sm:text-base">
              {copy.cta.description}
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={LANDING_LINKS.demo}
                onClick={(event) => handleClientLinkClick(event, LANDING_LINKS.demo)}
                className="fm-btn-gradient fm-gradient-border inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] sm:w-auto"
              >
                {copy.cta.demo}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={LANDING_LINKS.openApp}
                onClick={(event) => handleClientLinkClick(event, LANDING_LINKS.openApp)}
                className="fm-btn-secondary fm-gradient-border inline-flex min-h-[48px] w-full items-center justify-center rounded-full px-6 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] sm:w-auto"
              >
                {copy.cta.openApp}
              </a>
            </div>
            <a
              href={LANDING_LINKS.privacy}
              onClick={(event) => handleClientLinkClick(event, LANDING_LINKS.privacy)}
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[var(--fm-secundario)] underline decoration-[var(--fm-borde)] underline-offset-4 transition-colors hover:text-[var(--fm-accion)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.cta.privacy}
            </a>
          </div>
        </section>
      </main>

      <LandingFooter copy={copy} />
    </div>
  );
};

export default LandingPage;
