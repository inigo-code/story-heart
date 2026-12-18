"""Puts shield.py's pictures in assets/badges and writes src/ui/badgeArt.ts (the lists are badges.py's).

    python -I tools/badges/pack.py <folder shield.py all wrote>
"""
import os, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
sys.path.insert(0, HERE)
# badges.py needs Blender to run; its lists are read here without it.
src = open(os.path.join(HERE, 'badges.py'), encoding='utf-8').read()
ns = {}
exec(src[src.index('FAMILIES = {'):src.index('TURN = ')], ns)
exec('import math\n' + src[src.index('def tier_of'):src.index('def srgb')], ns)
FAMILIES, TIERS, tier_of = ns['FAMILIES'], ns['TIERS'], ns['tier_of']

inp = sys.argv[1]; out = os.path.join(ROOT, 'assets', 'badges'); os.makedirs(out, exist_ok=True)
for f in os.listdir(out): os.remove(os.path.join(out, f))
names = [f'{fa}-{n}.webp' for fa, xs in FAMILIES.items() for n in xs] + [f'{fa}-{n}-cast.webp' for fa, xs in FAMILIES.items() for n in xs]
backs = sorted({f'back-{fa}-{tier_of(fa, n)}.webp' for fa, xs in FAMILIES.items() for n in xs})
plains = sorted({f'plain-{fa}-{tier_of(fa, n)}.webp' for fa, xs in FAMILIES.items() for n in xs}) + [f'plain-{fa}-cast.webp' for fa in FAMILIES]
names += backs + [f'glint-{fa}.webp' for fa in FAMILIES] + plains
for n in names: shutil.copy(os.path.join(inp, n), os.path.join(out, n))

req = lambda n: f"require('../../assets/badges/{n}')"
lines = ["// Written by tools/badges/pack.py from tools/badges/shield.py: the badges' pictures. Don't edit by hand.",
         "import type { Family } from '@/lib/growth';", '',
         "export type Metal = " + ' | '.join(f"'{t}'" for t in TIERS) + ';', '',
         '/** Each badge struck, by family and number. */',
         'export const BADGE_ART: Record<Family, Record<number, number>> = {']
for fa, xs in FAMILIES.items(): lines.append(f"  {fa}: {{ " + ', '.join(f'{n}: {req(f"{fa}-{n}.webp")}' for n in xs) + ' },')
lines += ['};', '', '/** Each badge greyed, still to be won. */', 'export const BADGE_CAST: Record<Family, Record<number, number>> = {']
for fa, xs in FAMILIES.items(): lines.append(f"  {fa}: {{ " + ', '.join(f'{n}: {req(f"{fa}-{n}-cast.webp")}' for n in xs) + ' },')
lines += ['};', '', '/** The step each badge stands at. */', 'export const BADGE_METAL: Record<Family, Record<number, Metal>> = {']
for fa, xs in FAMILIES.items(): lines.append(f"  {fa}: {{ " + ', '.join(f"{n}: '{tier_of(fa, n)}'" for n in xs) + ' },')
lines += ['};', '', '/** Each badge\'s back, seen as it turns. */', 'export const BADGE_BACK: Record<Family, Record<number, number>> = {']
for fa, xs in FAMILIES.items(): lines.append(f"  {fa}: {{ " + ', '.join(f'{n}: {req(f"back-{fa}-{tier_of(fa, n)}.webp")}' for n in xs) + ' },')
lines += ['};', '', '/** A row\'s small badge: its family\'s emblem in its step\'s metal, with no number (too small to read). */', 'export const BADGE_PLAIN: Record<Family, Record<number, number>> = {']
for fa, xs in FAMILIES.items(): lines.append(f"  {fa}: {{ " + ', '.join(f'{n}: {req(f"plain-{fa}-{tier_of(fa, n)}.webp")}' for n in xs) + ' },')
lines += ['};', '', '/** A row\'s small badge, greyed. */', 'export const BADGE_PLAIN_CAST: Record<Family, number> = { ' + ', '.join(f'{fa}: {req(f"plain-{fa}-cast.webp")}' for fa in FAMILIES) + ' };']
lines += ['', '/** Only the light that moves over a badge as it tilts, in each family\'s shape. */', 'export const BADGE_GLINT: Record<Family, number> = { ' + ', '.join(f'{fa}: {req(f"glint-{fa}.webp")}' for fa in FAMILIES) + ' };', '']
open(os.path.join(ROOT, 'src', 'ui', 'badgeArt.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
size = sum(os.path.getsize(os.path.join(out, n)) for n in names)
print(len(names), 'pictures,', size // 1024, 'KB; src/ui/badgeArt.ts written')
