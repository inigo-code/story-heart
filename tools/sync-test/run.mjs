// node tools/sync-test/run.mjs [test|joins|kept <case>]; with no name, all of them. test.ts: a new phone signs in to a diary of 2,000 books, against a stand-in for the server (setup.ts). joins.ts: two phones that changed the same records.
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../..');
const req = createRequire(path.join(root, 'package.json'));
const { build } = req('esbuild');
const stub = {
  'react-native': `export const AppState={addEventListener(_,f){(globalThis.__app??=[]).push(f);return{remove(){}}},currentState:'active'};export const Platform={OS:'android',select:(o)=>o.android??o.default};export const Linking={};export const Dimensions={get:()=>({width:400,height:800})};export const PixelRatio={get:()=>2};export const Appearance={getColorScheme:()=>'light'};export const StyleSheet={create:(x)=>x};`,
  'react': `export const useSyncExternalStore=(s,g)=>g();export const useState=()=>[];export const useMemo=(f)=>f();export const useEffect=()=>{};export const useRef=(c)=>({current:c});export default {};`,
  'expo': `export const reloadAppAsync=async()=>{globalThis.__reloaded=true};export const requireOptionalNativeModule=()=>null;`,
  'expo-audio': `export const createAudioPlayer=()=>({addListener(){},replace(){},play(){},pause(){},seekTo:async()=>{},setPlaybackRate(){},setActiveForLockScreen(){},isLoaded:false,remove(){},clearLockScreenControls(){}});export const setAudioModeAsync=async()=>{};`,
  'expo-file-system': `export class File{constructor(...a){this.a=a}get exists(){return false}static async pickFileAsync(){return {result:{text:async()=>globalThis.__file}}}};export class Directory{constructor(){this.exists=true}create(){}static async pickDirectoryAsync(){return {createFile:()=>({write:(s)=>{globalThis.__file=s}})}}};export const Paths={document:'',cache:'',availableDiskSpace:1e12};`,
};
const store = `const m=globalThis.__kv??=new Map();export const storage={getItemSync:k=>{if(globalThis.__locked?.(k))throw new Error('database is locked');return m.get(k)??null},setItem:async(k,v)=>{m.set(k,v)},setItemSync:(k,v)=>{m.set(k,v);globalThis.__writes=(globalThis.__writes??0)+1},removeItemSync:k=>m.delete(k),getAllKeysSync:()=>[...m.keys()]};`;
const [which, ...rest] = process.argv.slice(2);
if (!which) {
  // Each on a fresh start of the app, at the same time.
  const { spawn } = await import('node:child_process');
  const runs = [['test'], ['joins'], ...['fine', 'locked', 'stuck', 'broken', 'broken-no-copy'].map((c) => ['kept', c])];
  const codes = await Promise.all(runs.map((a) => new Promise((done) => { let said = ''; const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ...a]); p.stdout.on('data', (d) => (said += d)); p.stderr.on('data', (d) => (said += d)); p.on('close', (c) => { console.log(`== ${a.join(' ')}\n${said.trim()}`); done(c); }); })));
  process.exit(codes.some(Boolean) ? 1 : 0);
}
globalThis.__case = rest[0];
const out = path.join(tmpdir(), `story-heart-sync-${process.pid}.mjs`);
await build({ entryPoints: [path.join(here, `${which}.ts`)], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', loader: { '.json': 'json', '.png': 'empty', '.jpg': 'empty', '.webp': 'empty' }, define: { __DEV__: 'false' },
  plugins: [{ name: 'stub', setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => {
      if (stub[a.path]) return { path: a.path, namespace: 'stub' };
      if (/^(expo|@expo|react-native|@react-native|@supabase)/.test(a.path)) return { path: a.path, namespace: 'any' };
      if (/\/storage$/.test(a.path)) return { path: 'store', namespace: 'stub' };
      if (/\/supabase$/.test(a.path)) return { path: 'supa', namespace: 'stub' };
      if (/\/start$/.test(a.path)) return { path: 'start', namespace: 'stub' };
      if (/^@\/reader\/look$/.test(a.path)) return { path: 'look', namespace: 'stub' };
      if (/^@\/ui\/|cover(Files|s)$/.test(a.path)) return { path: 'ui', namespace: 'stub' };
      if (a.path.startsWith('@/')) return b.resolve('./' + a.path.slice(2), { resolveDir: path.join(root, 'src'), kind: a.kind });
      if (a.path.startsWith('app/')) return b.resolve('./' + a.path.slice(4), { resolveDir: path.join(root, 'src/lib'), kind: a.kind });
    });
    b.onLoad({ filter: /.*/, namespace: 'any' }, () => ({ loader: 'js', contents: `const f=function(){};const p=new Proxy(f,{get:(t,k)=>k==='__esModule'?false:k==='then'?undefined:k===Symbol.toPrimitive?()=>'':p,apply:()=>p,construct:()=>p});module.exports=p;` }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ loader: 'js', contents: stub[a.path] ?? { store, supa: 'export const supabase=globalThis.__supa;', start: 'export const whenShown=(f)=>{(globalThis.__shown??=[]).push(f);return()=>{}};export const inQuiet=()=>()=>{};', look: 'export const READER_LOOK={};', ui: 'export const artFor=()=>({});export const coverUri=()=>undefined;export const COVER_FILES={};export const realCover=()=>undefined;export const smallCover=()=>undefined;' }[a.path] }));
  } }] });
await import(pathToFileURL(out));
