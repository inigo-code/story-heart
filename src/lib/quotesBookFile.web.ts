import { readerFontCSS } from '@/reader/fonts';

import type { Quote } from './diary';
import { quotesHtml, quotesMarkdown } from './quotesBook';

// The web preview: Markdown as a download, and the PDF's pages in a tab of their own.

export const canPdf = () => true;

export async function shareQuotes(kind: 'pdf' | 'markdown', quotes: Quote[], name?: string): Promise<boolean> {
  if (!quotes.length) return false;
  const text = kind === 'pdf' ? quotesHtml(quotes, await readerFontCSS('serif'), name) : quotesMarkdown(quotes, name);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: kind === 'pdf' ? 'text/html' : 'text/markdown' }));
  if (kind === 'pdf') a.target = '_blank';
  else a.download = 'Lines kept.md';
  a.click();
  return true;
}
