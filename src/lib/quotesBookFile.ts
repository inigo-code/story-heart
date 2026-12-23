import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { readerFontCSS } from '@/reader/fonts';

import type { Quote } from './diary';
import { PDF_PAGE, quotesHtml, quotesMarkdown } from './quotesBook';

// The quotes' book as a file, made on the phone and handed to Android's share sheet: it goes only where the reader
// sends it.

/** An app from before the PDF maker came gets this code over the air without its native half: it has Markdown alone. */
export const canPdf = () => !!requireOptionalNativeModule('ExpoPrint');

const fresh = (name: string) => {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  return f;
};

/** Resolves to false when the phone can't share. */
export async function shareQuotes(kind: 'pdf' | 'markdown', quotes: Quote[], name?: string): Promise<boolean> {
  if (!quotes.length || !(await Sharing.isAvailableAsync())) return false;
  if (kind === 'markdown') {
    const f = fresh('Lines kept.md');
    f.create();
    f.write(quotesMarkdown(quotes, name));
    await Sharing.shareAsync(f.uri, { mimeType: 'text/markdown', dialogTitle: 'Your quotes' });
    return true;
  }
  // Loaded only where its native half is: it throws without.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const print = require('expo-print') as typeof import('expo-print');
  const made = await print.printToFileAsync({ html: quotesHtml(quotes, await readerFontCSS('serif'), name), ...PDF_PAGE, textZoom: 100 });
  const f = fresh('Lines kept.pdf');
  const pdf = new File(made.uri);
  await pdf.move(f);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', dialogTitle: 'Your quotes' });
  return true;
}
