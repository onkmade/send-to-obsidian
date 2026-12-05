import { describe, expect, it } from 'vitest';
import { formatMarkdown } from './formatter';

describe('formatMarkdown', () => {
  it('formats inline highlights and headings', () => {
    expect(formatMarkdown(' clipped text ', 'highlight')).toBe('==clipped text==');
    expect(formatMarkdown('Title', 'heading', { headingLevel: 4 })).toBe('#### Title');
  });

  it('formats tasks, bullets, notes, and multi-line quotes', () => {
    expect(formatMarkdown('first\nsecond', 'task')).toBe('- [ ] first\n- [ ] second');
    expect(formatMarkdown('first\nsecond', 'bullet')).toBe('- first\n- second');
    expect(formatMarkdown('plain text', 'note')).toBe('plain text');
    expect(formatMarkdown('first\nsecond', 'quote')).toBe('> first\n> second');
  });

  it('formats typed callouts and safely fences embedded backticks', () => {
    expect(formatMarkdown('Careful', 'callout', { calloutType: 'warning' })).toBe(
      '> [!warning]\n> Careful',
    );
    expect(formatMarkdown('```code```', 'code')).toBe('````\n```code```\n````');
  });

  it('returns an empty preview for whitespace-only text', () => {
    expect(formatMarkdown('  \n  ', 'note')).toBe('');
  });
});