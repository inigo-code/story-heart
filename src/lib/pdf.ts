import { requireOptionalNativeModule } from 'expo';

// PDFs, drawn a page at a time by Android's own renderer (modules/pdf-pages). In the web preview there's none, and the
// reader says PDFs open in the app on the phone.

type PdfPages = {
  open(uri: string): Promise<{ pages: number; heights: number[] }>;
  render(uri: string, page: number, width: number): Promise<string>;
  close(): void;
};

export const pdfPages = requireOptionalNativeModule<PdfPages>('PdfPages');

/** Why a PDF can't be shown, from the module's error, in plain words. */
export const pdfProblem = (e: unknown) =>
  String((e as { code?: string })?.code ?? '').includes('LOCKED')
    ? 'This PDF is locked with a password, and Story Heart can’t open locked files.'
    : 'This PDF couldn’t be opened. It may be damaged; try adding it again.';
