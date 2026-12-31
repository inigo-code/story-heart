// Premium and patron badges on the account (supabase/premium.sql): what the shop's messages wrote for this reader, their
// "Show my badge" switch, and the badges of their friends. Until premium.sql has run, the older row still answers and
// no badge is known.
import type { PatronLevel, ServerEntitlements } from './premium';
import { supabase } from './supabase';

type Row = { premium: boolean; until?: string | null; premium_until?: string | null; patron?: PatronLevel | null; chais?: number; show_badge?: boolean; gift_until?: string | null };

/** The reader's own row; null when there is none (nothing bought); undefined when it can't be read now (offline). */
export async function myEntitlements(user: string): Promise<ServerEntitlements | null | undefined> {
  if (!supabase) return undefined;
  const { data, error } = await supabase.from('entitlements').select('*').eq('user_id', user).maybeSingle<Row>();
  if (error) return undefined;
  if (!data) return null;
  const until = data.premium_until ?? data.until;
  const row = { premium: data.premium, premiumUntil: until ? Date.parse(until) : null, patron: data.patron ?? null, chais: data.chais ?? 0, showBadge: data.show_badge };
  return withGift(row, data.gift_until ? Date.parse(data.gift_until) : null);
}

/** The row with a given month counted in (supabase/new-year.sql): whichever of it and a paid plan runs longer. */
export function withGift(row: ServerEntitlements, giftUntil: number | null, now = Date.now()): ServerEntitlements {
  if (giftUntil === null || giftUntil <= now) return row;
  const paid = row.premium && (row.premiumUntil === null || row.premiumUntil > now);
  if (!paid) return { ...row, premium: true, premiumUntil: giftUntil };
  return row.premiumUntil === null ? row : { ...row, premiumUntil: Math.max(row.premiumUntil, giftUntil) };
}

/** Keep "Show my badge" on the account, so friends' phones follow it. Quiet when offline. */
export async function saveShowBadge(show: boolean): Promise<void> {
  await supabase?.rpc('set_show_badge', { shown: show });
}

const known = new Map<string, Promise<PatronLevel | null>>();

/** A friend's shown badge, asked for once each time the app opens. */
export function patronOf(id: string): Promise<PatronLevel | null> {
  if (!known.has(id))
    known.set(
      id,
      (async () => {
        const { data } = (await supabase?.rpc('patron_badges', { people: [id] })) ?? {};
        return (data as { patron: PatronLevel }[] | null)?.[0]?.patron ?? null;
      })().catch(() => null),
    );
  return known.get(id)!;
}
