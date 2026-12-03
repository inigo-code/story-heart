import { mine } from './mybooks';
import { isKavita, kavitaProgress } from './opds';
import { serverById } from './servers';

// The place in a book from the reader's own server goes back to it (Kavita), at most every ten seconds as pages turn.

const last = new Map<string, number>();
const waiting = new Map<string, ReturnType<typeof setTimeout>>();

export function reportPlace(id: string, section: number | undefined) {
  const m = mine(id);
  if (!m?.server || section == null) return;
  const server = serverById(m.server.id);
  if (!server || server.kind !== 'opds' || !isKavita(server.url)) return;
  const send = () => {
    last.set(id, Date.now());
    waiting.delete(id);
    void kavitaProgress(server, m.server!.ref, section);
  };
  clearTimeout(waiting.get(id));
  const since = Date.now() - (last.get(id) ?? 0);
  if (since >= 10_000) send();
  else waiting.set(id, setTimeout(send, 10_000 - since));
}
