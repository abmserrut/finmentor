import React, {type ReactNode} from 'react';
import {useInView} from './useInView';

interface RevealTitleProps {
  children: ReactNode;
  className?: string;
}

/**
 * Section h2 that fades up once on scroll and stays visible afterwards.
 * Reduced motion renders it immediately through CSS overrides.
 */
export const RevealTitle: React.FC<RevealTitleProps> = ({
  children,
  className = '',
}) => {
  const {ref, inView} = useInView<HTMLHeadingElement>(
    '0px 0px 120px 0px',
    0.01,
    false,
    true,
  );

  return (
    <h2
      ref={ref}
      className={`fm-title-reveal ${inView ? 'is-in-view' : ''} ${className}`.trim()}
    >
      {children}
    </h2>
  );
};
