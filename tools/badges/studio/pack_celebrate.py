"""python -I tools/badges/studio/pack_celebrate.py <out>: the purchase celebrations' pictures (celebrate.mjs) into
assets/thanks, and src/ui/purchaseArt.ts with where each lamp's flames stand."""
import json, os, subprocess, sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
inp = sys.argv[1]; out = os.path.join(ROOT, 'assets', 'thanks'); os.makedirs(out, exist_ok=True)
SIZE = {'flame': 256, 'leaf': 96}
rig = json.loads(subprocess.run(['node', '-e', "import('./celebrate.mjs').then(m=>console.log(JSON.stringify({rig:m.RIG,names:Object.keys(m.LAYERS)})))"], capture_output=True, text=True, cwd=HERE, check=True).stdout)
total = 0
for n in rig['names']:
    im = Image.open(os.path.join(inp, n + '.png')).convert('RGBA')
    if n in SIZE: im = im.resize((SIZE[n], SIZE[n]), Image.LANCZOS)
    f = os.path.join(out, n + '.webp'); im.save(f, 'WEBP', quality=88, method=6, alpha_quality=92); total += os.path.getsize(f)
L = ["// Written by tools/badges/studio/pack_celebrate.py: what a purchase is celebrated with. Don't edit by hand.", '', 'export const THANKS = {']
L += [f"  '{n}': require('../../assets/thanks/{n}.webp') as number," if '-' in n else f"  {n}: require('../../assets/thanks/{n}.webp') as number," for n in rig['names']] + ['};', '']
L += ["/** Each lamp's flames: the foot of each on the lamp's square (0 to 1), its height there, and whether it stands behind. */", 'export type Wick = { x: number; y: number; s: number; back: boolean };', "export const WICKS: Record<'clay' | 'five' | 'great', Wick[]> = {"]
for k, fs in rig['rig'].items():
    L += [f'  {k}: ['] + [f"    {{ x: {f['x']}, y: {f['y']}, s: {f['s']}, back: {str(f['back']).lower()} }}," for f in fs] + ['  ],']
open(os.path.join(ROOT, 'src', 'ui', 'purchaseArt.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(L + ['};', '']))
print(len(rig['names']), 'pictures,', total // 1024, 'KB')
