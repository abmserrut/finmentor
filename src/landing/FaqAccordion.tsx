import React, {useId, useState} from 'react';
import {ChevronDown} from 'lucide-react';
import type {LandingCopy, LandingTheme} from './landingCopy';
import {RevealTitle} from './RevealTitle';

interface FaqAccordionProps {
  copy: LandingCopy;
  theme: LandingTheme;
}

export const FaqAccordion: React.FC<FaqAccordionProps> = ({copy, theme}) => {
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className={`${
        theme === 'dark' ? 'fm-landing-light' : 'fm-landing-dark'
      } fm-canvas-atmosphere border-y border-[var(--border-hairline)] bg-[var(--fm-canvas)] px-4 py-16 sm:px-6 sm:py-24 lg:px-8`}
    >
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--fm-accion)] uppercase">
            {copy.faq.kicker}
          </p>
          <RevealTitle className="font-display mt-3 text-3xl leading-tight tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
            {copy.faq.title}
          </RevealTitle>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--fm-secundario)] sm:text-base">
            {copy.faq.description}
          </p>
        </div>

        <div className="mt-10 space-y-3">
          {copy.faq.items.map((item, index) => {
            const isOpen = openIndex === index;
            const triggerId = `${baseId}-trigger-${index}`;
            const panelId = `${baseId}-panel-${index}`;
            return (
              <div
                key={item.question}
                className="fm-gradient-border rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] shadow-[0_16px_40px_-32px_rgba(24,52,59,0.45)]"
              >
                <h3>
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[var(--fm-texto)] transition-colors hover:text-[var(--fm-accion)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--fm-accion)] sm:text-base"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--fm-accion)] transition-transform duration-300 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  aria-hidden={!isOpen}
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <p className="px-5 pb-5 text-sm leading-relaxed text-[var(--fm-secundario)]">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
