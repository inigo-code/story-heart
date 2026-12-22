import { useState, useSyncExternalStore } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetBackdrop, SheetModal, SheetPressable, tick } from './motion';
import { Button, Icon, T } from './parts';
import type { IconName } from './parts';
import { C, F, GUTTER, R, inputFont } from './theme';

// A page's More: a short sheet of what can be done with the thing on screen (a book, a show), opened from anywhere with
// `openMenu`. Every line does something; a line that would only say "later" isn't added.

/** No `icon` when the lines are answers to one question. */
export type MenuItem = { icon?: IconName; label: string; onPress: () => void };

let open: { title: string; items: MenuItem[]; sub?: string } | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** `sub`: what choosing here would do, when the lines alone don't say it. */
export function openMenu(title: string, items: MenuItem[], sub?: string) {
  open = { title, items, sub };
  notify();
}

function close() {
  open = null;
  notify();
}

/** Mounted once at the root. */
export function MenuHost() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const m = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
    () => open,
  );
  return (
    <SheetModal visible={!!m} onRequestClose={close}>
      <SheetBackdrop onPress={close} accessibilityLabel="Close">
        {m ? (
          <SheetPressable style={{ backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 10, paddingBottom: insets.bottom + 14 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 12 }} />
            <T v="label" color={m.sub ? C.ink : C.ink2} numberOfLines={m.sub ? 2 : 1} style={{ paddingHorizontal: GUTTER, marginBottom: m.sub ? 4 : 6 }}>
              {m.title}
            </T>
            {m.sub ? (
              <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginBottom: 10 }}>
                {m.sub}
              </T>
            ) : null}
            <ScrollView style={{ flexGrow: 0, maxHeight: Math.round(height * 0.6) }} bounces={false}>
              {m.items.map((it, k) => (
                <Pressable
                  key={`${k}:${it.label}`}
                  onPress={() => {
                    tick();
                    close();
                    // After the sheet has gone, so a page it opens or a sheet it asks for isn't under this one.
                    setTimeout(it.onPress, 180);
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56, paddingHorizontal: GUTTER, backgroundColor: pressed ? C.press : 'transparent' })}>
                  {it.icon ? <Icon name={it.icon} size={24} color={C.ink} /> : null}
                  <T v="bodyM" style={{ flex: 1 }}>
                    {it.label}
                  </T>
                </Pressable>
              ))}
            </ScrollView>
          </SheetPressable>
        ) : null}
      </SheetBackdrop>
    </SheetModal>
  );
}

// ---------- A name to give (a library of the reader's own, so it shows as they call it) ----------

/** A longer answer: up to `max` letters over a few lines, with its own button (a line to a friend, a reply). */
export type AskOptions = { max?: number; lines?: boolean; action?: string; icon?: IconName; sub?: string; /** A password: hidden as typed, kept as typed (not trimmed). */ secure?: boolean };

let asking: { title: string; value: string; placeholder?: string; done: (name: string) => void; key: number; opts?: AskOptions } | null = null;
const askers = new Set<() => void>();
const tellAsk = () => askers.forEach((l) => l());

/** Ask for a short name in a sheet with the keyboard up. `done` gets the trimmed name (empty: back to the default). */
export function askName(title: string, value: string, done: (name: string) => void, placeholder?: string, opts?: AskOptions) {
  asking = { title, value, placeholder, done, key: Date.now(), opts };
  tellAsk();
}

function closeAsk() {
  asking = null;
  tellAsk();
}

/** Mounted once at the root, beside MenuHost. */
export function AskHost() {
  const a = useSyncExternalStore(
    (l) => {
      askers.add(l);
      return () => askers.delete(l);
    },
    () => asking,
    () => asking,
  );
  return (
    <SheetModal visible={!!a} onRequestClose={closeAsk}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <SheetBackdrop onPress={closeAsk} accessibilityLabel="Close">
          {a ? <AskSheet key={a.key} ask={a} /> : null}
        </SheetBackdrop>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}

function AskSheet({ ask }: { ask: NonNullable<typeof asking> }) {
  const insets = useSafeAreaInsets();
  const [v, setV] = useState(ask.value);
  const o = ask.opts ?? {};
  const save = () => {
    tick();
    closeAsk();
    ask.done(o.secure ? v : v.trim());
  };
  return (
    <SheetPressable style={{ backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 10, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 16, gap: 14 }}>
      <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line }} />
      <T v="section">{ask.title}</T>
      {o.sub ? (
        <T v="meta" color={C.ink2} style={{ marginTop: -8 }}>
          {o.sub}
        </T>
      ) : null}
      <TextInput
        value={v}
        onChangeText={setV}
        autoFocus
        maxLength={o.max ?? 40}
        multiline={!!o.lines}
        secureTextEntry={!!o.secure}
        autoCapitalize={o.secure ? 'none' : undefined}
        autoCorrect={o.secure ? false : undefined}
        textAlignVertical={o.lines ? 'top' : 'center'}
        placeholder={ask.placeholder}
        placeholderTextColor={C.mute}
        selectionColor={C.flame}
        returnKeyType={o.lines ? 'default' : 'done'}
        onSubmitEditing={o.lines ? undefined : save}
        accessibilityLabel={ask.title}
        style={[{ minHeight: o.lines ? 104 : 52, maxHeight: 180, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, paddingVertical: o.lines ? 12 : 0, ...inputFont(F.sans, 16, v), color: C.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
      />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button kind="outline" label="Cancel" style={{ flex: 1 }} onPress={closeAsk} />
        <Button label={o.action ?? 'Save'} icon={o.icon ?? 'check'} style={{ flex: 1 }} onPress={save} />
      </View>
    </SheetPressable>
  );
}
