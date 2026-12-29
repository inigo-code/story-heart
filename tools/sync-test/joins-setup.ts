// A stand-in for the server's `records` table as supabase/sync2.sql keeps it: an older write is dropped without a word.
const g = globalThis as any; g.__kv = new Map(); g.__table = new Map(); g.__online = true;
const keyOf = (r: any) => `${r.kind}|${r.id}`; let clock = 1.8e12;
g.__put = (r: any) => { const old = g.__table.get(keyOf(r)); const at = Math.min(r.modified_at, Date.now()); if (old && old.modified_at <= Date.now() && at <= old.modified_at) return false; g.__table.set(keyOf(r), JSON.parse(JSON.stringify({ ...r, modified_at: at, server_updated_at: new Date((clock += 60_000)).toISOString() }))); return true; };
g.__supa = { auth: { onAuthStateChange: (f: any) => { g.__auth = f; }, signOut: async () => {} }, rpc: async () => ({}), from: () => {
  const tests: ((r: any) => boolean)[] = []; let doing: any = null; let range: [number, number] | null = null;
  const run = () => {
    if (!g.__online) return { data: null, error: new Error('Network request failed') };
    if (doing?.rows) return { data: doing.rows.filter((r: any) => (doing.skip && g.__table.has(keyOf(r)) ? false : g.__put(r))), error: null };
    const found = [...g.__table.values()].filter((r: any) => tests.every((t) => t(r)));
    if (doing?.patch) { g.__before?.(); return { data: found.filter((r: any) => tests.every((t) => t(g.__table.get(keyOf(r)))) && g.__put({ ...r, ...doing.patch })), error: null }; }
    const rows = found.sort((a: any, b: any) => (a.server_updated_at < b.server_updated_at ? -1 : 1));
    return { data: JSON.parse(JSON.stringify(range ? rows.slice(range[0], range[1] + 1) : rows)), error: null };
  };
  const q: any = { select: () => q, order: () => q, eq: (k: string, v: any) => (tests.push((r) => k === 'user_id' || r[k] === v), q), in: (k: string, v: any[]) => (tests.push((r) => v.includes(r[k])), q), gt: (k: string, v: any) => (tests.push((r) => r[k] > v), q), range: (a: number, b: number) => ((range = [a, b]), q),
    upsert: (rows: any[], o: any) => ((doing = { rows, skip: o.ignoreDuplicates }), q), update: (patch: any) => ((doing = { patch }), q), then: (ok: any, no: any) => new Promise((r) => setTimeout(r, 3)).then(run).then(ok, no) };
  return q; } };
