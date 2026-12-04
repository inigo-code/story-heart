import { requireOptionalNativeModule } from 'expo';

import { linkIn, saveArticle, type Article } from './articles';

// Pages shared to Story Heart from the browser or any app (Android's share sheet): the local module
// modules/share-intake keeps what was shared until it is taken here, whether the share opened the app or reached it
// while it was open. A shared address is saved to Read later (articles.ts).

type Shared = { text?: string; subject?: string };
type ShareIntake = {
  take(): Shared | null;
  addListener(name: 'onShare', listener: () => void): { remove(): void };
};

const native = requireOptionalNativeModule<ShareIntake>('ShareIntake');

/** Watch for shares. `onShare` hears each: the address found (null when none was) and, once fetched, its article. */
export function startShareIntake(onShare: (url: string | null, saving: Promise<Article | undefined> | null) => void): () => void {
  if (!native) return () => {};
  const take = () => {
    let got: Shared | null = null;
    try {
      got = native.take();
    } catch {
      return;
    }
    if (!got?.text) return;
    const url = linkIn(got.text);
    onShare(url, url ? saveArticle(url, { title: got.subject?.trim() || undefined }) : null);
  };
  take();
  const sub = native.addListener('onShare', take);
  return () => sub.remove();
}
