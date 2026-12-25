import { blockPerson, friendById, report, unblockPerson } from '@/lib/friends';
import type { Blocked, Reported } from '@/lib/friends';
import { firstOf } from '@/lib/names';
import { openMenu } from '@/ui/menu';
import type { MenuItem } from '@/ui/menu';
import { toast } from '@/ui/toast';

// Report and Block (supabase/friends4.sql), offered wherever someone else's words or name are: a comment, a reply, a
// review, a friend's page, an ask to be friends. Both are quiet: the other person is never told.

const first = firstOf;
const failed = () => toast('That didn’t go through. Try again in a moment.', undefined, 'cloud-off');

/** Ask before blocking, and say what it does. `then`: once it's done (leave a page that was about them). */
export function askBlock(id: string, name: string, then?: () => void) {
  const who = first(name);
  const friend = !!friendById(id);
  openMenu(
    `Block ${name}?`,
    [
      {
        icon: 'person-off',
        label: `Block ${who}`,
        onPress: () =>
          blockPerson(id, name).then(() => {
            // A friendship isn't brought back by unblocking, so there Undo would promise too much.
            toast(`${who} is blocked.`, friend ? undefined : { label: 'Undo', run: () => void unblock({ id, name }) }, 'person-off');
            then?.();
          }, failed),
      },
      { icon: 'close', label: 'Not now', onPress: () => {} },
    ],
    `${friend ? 'You’ll no longer be friends. ' : ''}Neither of you will see the other’s comments, or be able to ask to be friends. ${who} isn’t told. You can unblock them in Friends.`,
  );
}

const unblock = (b: Pick<Blocked, 'id' | 'name'>) => unblockPerson(b.id).then(() => toast(`${first(b.name)} is unblocked.`, undefined, 'person-outline'), failed);

/** Say what's wrong with it, then it's sent for a person to read. `then`: once it's sent. */
export function askReport(what: Reported, name: string, title: string, then?: () => void) {
  const send = (reason: 'rude' | 'adult' | 'spam' | 'other') => () =>
    report(what, reason).then(() => {
      then?.();
      toast('Reported. Thank you.', { label: `Block ${first(name)}`, run: () => askBlock(what.person, name) }, 'flag');
    }, failed);
  openMenu(
    title,
    [
      { label: 'Rude, or bullying', onPress: send('rude') },
      { label: 'Sexual or violent', onPress: send('adult') },
      { label: 'Spam, or a trick', onPress: send('spam') },
      { label: 'Something else', onPress: send('other') },
    ],
    `What’s wrong with it? ${first(name)} isn’t told who reported it.`,
  );
}

/** A menu's two last lines for someone else's words, or for them. */
export const safetyItems = (what: Reported, name: string, labels: { report: string; title: string }, after?: { reported?: () => void; blocked?: () => void }): MenuItem[] => [
  { icon: 'flag', label: labels.report, onPress: () => askReport(what, name, labels.title, after?.reported) },
  { icon: 'person-off', label: `Block ${first(name)}`, onPress: () => askBlock(what.person, name, after?.blocked) },
];

/** Whom you've blocked: a tap unblocks. */
export const openBlocked = (list: Blocked[]) =>
  openMenu(
    'Blocked people',
    list.map((b) => ({ icon: 'person-outline', label: `Unblock ${b.name}`, onPress: () => void unblock(b) })),
    'Unblocking doesn’t make you friends again. For that, one of you adds the other.',
  );
