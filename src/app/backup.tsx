import { useState } from 'react';
import { Platform, View } from 'react-native';

import { pickBackup, restoreBackup, saveBackup } from '@/lib/backup';
import { accountsOn } from '@/lib/sync';
import { Rise, tick } from '@/ui/motion';
import { Button, Page, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Backup: the diary as one file, saved where the reader chooses (Drive, the phone's Downloads, a memory card) and
// opened again on this phone or a new one. Opening one replaces the diary here, so it says so first.

type Picked = NonNullable<Awaited<ReturnType<typeof pickBackup>>>;

export default function BackupPage() {
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const phone = Platform.OS !== 'web';

  const save = async () => {
    tick();
    setBusy(true);
    try {
      const name = await saveBackup();
      if (name) toast(`Saved as ${name}`, undefined, 'check-circle');
    } catch {
      toast('The backup couldn’t be saved there. Try another folder.', undefined, 'info');
    } finally {
      setBusy(false);
    }
  };
  const open = async () => {
    tick();
    const p = await pickBackup();
    if (!p) return;
    if (p.why) toast(p.why, undefined, 'info');
    else setPicked(p);
  };

  return (
    <Page title="Backup">
      <Rise i={0}>
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          {`Save your diary as a file: your shelves, reviews, quotes, places, minutes and goals. Books and recordings aren’t in it; they download again.${accountsOn ? ' Signed in, your diary is already kept with your account too.' : ''}`}
        </T>
      </Rise>
      <Rise i={1} style={{ paddingHorizontal: GUTTER, marginTop: 20, gap: 10 }}>
        <Button label={busy ? 'Saving…' : 'Save a backup'} icon="save-alt" onPress={save} disabled={!phone || busy} />
        <Button kind="outline" label="Open a backup" icon="folder-open" onPress={open} disabled={!phone || busy} />
        {!phone ? (
          <T v="meta" color={C.ink2}>
            Backups are saved and opened in the app on your phone.
          </T>
        ) : null}
      </Rise>
      {picked?.backup ? (
        <Rise i={2} style={{ marginHorizontal: GUTTER, marginTop: 24, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 18, gap: 8 }}>
          <T v="label">{`A backup from ${new Date(picked.at ?? 0).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`}</T>
          <T v="body" color={C.ink2}>
            {`${picked.books} ${picked.books === 1 ? 'book' : 'books'} and ${picked.quotes} ${picked.quotes === 1 ? 'quote' : 'quotes'}. Opening it replaces the diary on this phone with this one, and Story Heart starts again.`}
          </T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <Button label="Replace" icon="restore" style={{ flex: 1 }} onPress={() => (tick(), void restoreBackup(picked.backup!))} />
            <Button kind="outline" label="Not now" style={{ flex: 1 }} onPress={() => setPicked(null)} />
          </View>
        </Rise>
      ) : null}
    </Page>
  );
}
