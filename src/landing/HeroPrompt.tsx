import {navigateTo} from '../navigation';
import React, {useEffect, useState} from 'react';
import {
  ArrowRight,
  Bus,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  LineChart,
  ShieldCheck,
} from 'lucide-react';
import {
  LANDING_LINKS,
  type LandingCopy,
  type LandingLang,
} from './landingCopy';
import {usePrefersReducedMotion} from './useInView';

interface HeroPromptProps {
  lang: LandingLang;
  copy: LandingCopy;
}

const CHIP_META = {
  paycheck: {href: LANDING_LINKS.paycheck, Icon: Calculator},
  debts: {href: LANDING_LINKS.debts, Icon: LineChart},
  import: {href: LANDING_LINKS.importMovements, Icon: FileSpreadsheet},
  commute: {href: LANDING_LINKS.commute, Icon: Bus},
} as const;

function useTypewriterPlaceholder(
  phrases: readonly string[],
  enabled: boolean,
): string {
  const [text, setText] = useState(() => phrases[0] ?? '');

  useEffect(() => {
    if (!enabled || phrases.length === 0) {
      setText(phrases[0] ?? '');
      return;
    }

    let phraseIndex = 0;
    let charIndex = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      const phrase = phrases[phraseIndex] ?? '';
      if (!deleting) {
        charIndex += 1;
        setText(phrase.slice(0, charIndex));
        if (charIndex >= phrase.length) {
          deleting = true;
          timer = setTimeout(tick, 1900);
          return;
        }
        timer = setTimeout(tick, 42);
        return;
      }

      charIndex -= 1;
      setText(phrase.slice(0, Math.max(0, charIndex)));
      if (charIndex <= 0) {
        deleting = false;
        phraseIndex = (phraseIndex + 1) % phrases.length;
        timer = setTimeout(tick, 320);
        return;
      }
      timer = setTimeout(tick, 20);
    };

    setText('');
    timer = setTimeout(tick, 420);
    return () => clearTimeout(timer);
  }, [enabled, phrases]);

  return text || phrases[0] || '';
}

export const HeroPrompt: React.FC<HeroPromptProps> = ({lang, copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const [promptValue, setPromptValue] = useState('');
  const placeholder = useTypewriterPlaceholder(
    copy.hero.placeholders,
    !reducedMotion,
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Opens the Tutor workspace only. The typed text is never sent or stored.
    navigateTo(LANDING_LINKS.tutor);
  };

  return (
    <section
      id="top"
      className="relative overflow-hidden px-4 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8 lg:pt-24"
    >
      <div className="fm-landing-glow-layer" aria-hidden="true">
        <span className="fm-landing-glow fm-landing-glow--mint" />
        <span className="fm-landing-glow fm-landing-glow--amber" />
        <span className="fm-landing-glow fm-landing-glow--teal" />
      </div>

      <div className="relative mx-auto max-w-5xl text-center">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-[var(--fm-borde)] bg-[var(--fm-superficie)]/70 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[var(--fm-mint)]"
          />
          {copy.hero.eyebrow}
        </p>

        <h1
          aria-label={copy.hero.titleLines.join(' ')}
          className="font-display mx-auto mt-6 max-w-4xl text-[2.55rem] leading-[0.98] tracking-[-0.04em] text-balance sm:text-6xl lg:text-7xl"
        >
          {copy.hero.titleLines.map((line, index) => (
            <span
              key={line}
              className={`fm-hero-line block ${
                index === 1
                  ? 'text-[var(--fm-accion)]'
                  : 'text-[var(--fm-texto)]'
              }`}
              style={{animationDelay: `${index * 160}ms`}}
            >
              {line}
            </span>
          ))}
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[var(--fm-secundario)] sm:text-lg">
          {copy.hero.description}
        </p>

        <div className="fm-gradient-border mx-auto mt-8 max-w-3xl rounded-[28px] border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-2.5 text-left shadow-[0_24px_70px_-38px_rgba(0,0,0,0.85)] sm:p-3">
          <form
            action="/tutor"
            method="get"
            onSubmit={handleSubmit}
            className="flex flex-col gap-2"
          >
            <input type="hidden" name="autostart" value="1" />
            <label
              htmlFor="landing-prompt"
              className="flex items-center gap-2 px-3 pt-2 text-xs font-semibold tracking-[0.14em] text-[var(--fm-accion)] uppercase"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.hero.promptLabel}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                id="landing-prompt"
                type="text"
                value={promptValue}
                onChange={(event) => setPromptValue(event.target.value)}
                placeholder={placeholder}
                autoComplete="off"
                enterKeyHint="go"
                maxLength={200}
                aria-describedby="landing-prompt-note"
                className="min-h-[48px] w-full min-w-0 flex-1 rounded-2xl border border-transparent bg-transparent px-3.5 text-base text-[var(--fm-texto)] placeholder:text-[var(--fm-secundario)] focus:outline-none"
              />
              <button
                type="submit"
                className="fm-btn-gradient fm-gradient-border inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
              >
                <span>{copy.hero.promptButton}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>

        <p id="landing-prompt-note" className="mt-3 text-xs text-[var(--fm-secundario)]">
          {copy.hero.promptNote}
        </p>

        <div className="mt-6">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--fm-secundario)] uppercase">
            {copy.hero.chipsLabel}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {copy.hero.chips.map((chip) => {
              const meta = CHIP_META[chip.id];
              const Icon = meta.Icon;
              return (
                <a
                  key={chip.id}
                  href={meta.href}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--fm-borde)] bg-[var(--fm-superficie)] px-3.5 text-xs font-medium text-[var(--fm-texto)] transition-colors hover:border-[var(--fm-accion)] hover:text-[var(--fm-accion)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
                >
                  <Icon
                    className="h-3.5 w-3.5 text-[var(--fm-accion)]"
                    aria-hidden="true"
                  />
                  <span>{chip.label}</span>
                </a>
              );
            })}
          </div>
        </div>

        <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 sm:mt-12 sm:gap-x-6">
          {copy.hero.facts.map((fact) => (
            <li
              key={fact}
              lang={lang}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--fm-secundario)]"
            >
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-[var(--fm-positivo)]"
                aria-hidden="true"
              />
              <span>{fact}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
