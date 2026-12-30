/**
 * True when a downloaded update has nothing to announce: it carries the What's new id this phone already runs. It then
 * waits without asking and starts the next time the app is opened (Inigo, 2026-12-31: small corrections go out silently).
 * `Tools\expo\ota.py` writes the id into every update's manifest. A phone that missed an update with news still runs an
 * older id, so it's told as usual; so is one offered an update from before this, which carries no id.
 */
export function isQuietUpdate(manifest: unknown, running: string | number): boolean {
  const id = (manifest as { extra?: { expoClient?: { extra?: { whatsNew?: string } } } } | undefined)?.extra?.expoClient?.extra?.whatsNew;
  return id !== undefined && String(id) === String(running);
}
