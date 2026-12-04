import { followFromOpml, opmlOf, opmlShows } from './podcasts';

// The web preview: a file input to import, and a download to export.

export function importShows(onRead?: (shows: number) => void): Promise<{ added: number; had: number; why?: string } | null> {
  return new Promise((done) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.opml,.xml,text/xml,text/x-opml';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return done(null);
      void f.text().then((text) => {
        const shows = opmlShows(text);
        if (shows.length) onRead?.(shows.length);
        done(shows.length ? followFromOpml(shows) : { added: 0, had: 0, why: 'That file has no shows in it. Pick the OPML file your podcast app exported.' });
      });
    };
    input.click();
  });
}

export async function exportShows(): Promise<number> {
  const { text, count } = opmlOf();
  if (!count) return 0;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/x-opml' }));
  a.download = 'story-heart-podcasts.opml';
  a.click();
  return count;
}
