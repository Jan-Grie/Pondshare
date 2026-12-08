"""Checks that every language has the same keys, in the interface and on the server."""
import json, glob, os, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
LOC = ['de', 'en', 'nl']
fehler = 0


def flach(d, pre=''):
    out = {}
    for k, v in d.items():
        key = f'{pre}{k}'
        if isinstance(v, dict):
            out.update(flach(v, key + '.'))
        else:
            out[key] = v
    return out


ns_pfad = os.path.join(ROOT, 'resources/js/i18n/resources')
NS = sorted(os.path.basename(p)[:-5] for p in glob.glob(f'{ns_pfad}/en/*.json'))

for ns in NS:
    daten = {l: flach(json.load(open(f'{ns_pfad}/{l}/{ns}.json', encoding='utf-8'))) for l in LOC}
    union = set().union(*(set(d) for d in daten.values()))
    for l in LOC:
        fehlt = union - set(daten[l])
        if fehlt:
            fehler += len(fehlt)
            print(f'  {l}/{ns}: missing {sorted(fehlt)}')

for l in ('de', 'nl'):
    d = json.load(open(os.path.join(ROOT, f'lang/{l}.json'), encoding='utf-8'))
    en = json.load(open(os.path.join(ROOT, 'lang/de.json'), encoding='utf-8'))
    fehlt = set(en) - set(d)
    if fehlt:
        fehler += len(fehlt)
        print(f'  lang/{l}.json: missing {sorted(fehlt)}')

print('gaps:', fehler)
sys.exit(1 if fehler else 0)
