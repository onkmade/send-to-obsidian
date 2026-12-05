export type ClipFormat =
  | 'highlight'
  | 'heading'
  | 'task'
  | 'note'
  | 'quote'
  | 'callout'
  | 'bullet'
  | 'code';

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type CalloutType = 'note' | 'tip' | 'warning' | 'info';

export interface FormatterOptions {
  headingLevel?: HeadingLevel;
  calloutType?: CalloutType;
}

export function formatMarkdown(
  text: string,
  format: ClipFormat,
  options: FormatterOptions = {},
): string {
  const content = text.trim();
  if (!content) return '';

  const lines = content.split(/\r?\n/);

  switch (format) {
    case 'highlight':
      return `==${content}==`;
    case 'heading': {
      const level = options.headingLevel ?? 2;
      return `${'#'.repeat(level)} ${content}`;
    }
    case 'task':
      return lines.map((line) => `- [ ] ${line}`).join('\n');
    case 'note':
      return content;
    case 'quote':
      return lines.map((line) => `> ${line}`).join('\n');
    case 'callout': {
      const type = options.calloutType ?? 'note';
      return `> [!${type}]\n${lines.map((line) => `> ${line}`).join('\n')}`;
    }
    case 'bullet':
      return lines.map((line) => `- ${line}`).join('\n');
    case 'code': {
      const backtickRuns = content.match(/`+/g) ?? [];
      const fence = '`'.repeat(Math.max(3, ...backtickRuns.map((run) => run.length + 1)));
      return `${fence}\n${content}\n${fence}`;
    }
  }
}