import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {formatTutorText} from './tutorTextFormat';

describe('tutorTextFormat', () => {
  it('strips headings, bold markers, backticks, and table separator pipes', () => {
    const raw = [
      '### Idea principal',
      '',
      '**Empieza** con un fondo de emergencia y usa `una cuenta separada`.',
      '',
      '| Concepto | Detalle |',
      '| --- | --- |',
      '| Fondo | 3 meses |',
    ].join('\n');

    const formatted = formatTutorText(raw);
    assert.equal(
      formatted,
      [
        'Idea principal',
        '',
        'Empieza con un fondo de emergencia y usa una cuenta separada.',
        '',
        'Concepto · Detalle',
        'Fondo · 3 meses',
      ].join('\n'),
    );
    assert.doesNotMatch(formatted, /###|\*\*|__|`|\|\s*---/);
  });

  it('keeps plain numbered lines and collapses extra blank lines', () => {
    const formatted = formatTutorText('1. Revisa tus gastos\n\n\n\n2. Guarda poco a poco');
    assert.equal(formatted, '1. Revisa tus gastos\n\n2. Guarda poco a poco');
  });

  it('returns an empty string for empty or non-string input', () => {
    assert.equal(formatTutorText(''), '');
    assert.equal(formatTutorText(undefined as unknown as string), '');
  });
});
