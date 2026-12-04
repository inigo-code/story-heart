import type { useRouter } from 'expo-router';

import type { Book } from '@/lib/catalog';
import { audiobookOf, keepRecording } from '@/lib/librivox';
import { play } from '@/lib/player';
import { toast } from '@/ui/toast';

// Listen to a free book: its LibriVox recording in the player when it has one, else the reader reading it aloud in the
// phone's own voice.

/** Returns once the listening has started (or couldn't). */
export async function listenTo(b: Book, router: ReturnType<typeof useRouter>) {
  if (b.librivox) {
    const item = await audiobookOf(b);
    if (!item) {
      toast('The audiobook can’t be reached right now. Check the connection and try again.', undefined, 'headphones');
      return;
    }
    play(item);
    keepRecording(item);
    router.push('/player');
    return;
  }
  if (b.epub) {
    router.push({ pathname: '/read/[id]', params: { id: b.id, aloud: '1' } });
    return;
  }
  toast('This one can’t be read aloud yet', undefined, 'record-voice-over');
}
