#!/usr/bin/env python3
"""Prepara le carte del pacchetto Geografia da Natural Earth (pubblico dominio).

Uso:
    python3 scripts/geografia/build_maps.py <cartella-con-i-geojson-di-natural-earth>

La cartella deve contenere i GeoJSON del repository nvkelso/natural-earth-vector (cartella geojson/):
    ne_110m_admin_0_countries, ne_50m_admin_0_countries, ne_10m_admin_0_countries,
    ne_10m_admin_1_states_provinces, ne_10m_lakes, ne_10m_lakes_europe,
    ne_10m_rivers_lake_centerlines, ne_10m_rivers_europe, ne_50m_lakes
Serve mapshaper (lo lancia `npx -y mapshaper@0.8.21`). Scrive src/subjects/geografia/maps/*.json:
il risultato sta nel repository, quindi la build della lavagna non ha bisogno di questo script.

Formato di ogni carta: { w, h, km (pixel per km, dove la scala ha senso), areas: [{id, name, grp, d, lx, ly}],
context: [d], lakes: [{name, d}], rivers: [{name, d}], grid: [d] }, coordinate in pixel con y verso il basso.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'src', 'subjects', 'geografia', 'maps')
W = 1000  # larghezza della carta in pixel

# ------------------------------------------------------------------ nomi

REGION_FIX = {'Apulia': 'Puglia', 'Sicily': 'Sicilia'}
MACRO = {  # ripartizioni ISTAT
    'Nord-ovest': ['Piemonte', "Valle d'Aosta", 'Liguria', 'Lombardia'],
    'Nord-est': ['Trentino-Alto Adige', 'Veneto', 'Friuli-Venezia Giulia', 'Emilia-Romagna'],
    'Centro': ['Toscana', 'Umbria', 'Marche', 'Lazio'],
    'Sud': ['Abruzzo', 'Molise', 'Campania', 'Puglia', 'Basilicata', 'Calabria'],
    'Isole': ['Sicilia', 'Sardegna'],
}
REGION_GRP = {r: g for g, rs in MACRO.items() for r in rs}

CONTINENT_IT = {'Africa': 'Africa', 'Asia': 'Asia', 'Europe': 'Europa', 'North America': 'America del Nord',
                'South America': 'America del Sud', 'Oceania': 'Oceania', 'Seven seas (open ocean)': 'Isole oceaniche'}
EU = {'AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA',
      'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE'}
# isole che dipendono da uno stato (Natural Earth le tiene a parte): nella carta d'Europa vanno nello sfondo
EU_DEPENDENCIES = {'JEY', 'GGY', 'IMN', 'ALD', 'FRO'}
COUNTRY_FIX = {'baliato di Jersey': 'Jersey', "Stati Uniti d'America": 'Stati Uniti'}  # nomi di Natural Earth da sostituire con quelli usati a scuola

# Laghi italiani scelti a mano, perché Natural Earth 10m ha due errori: in ne_10m_lakes il poligono
# chiamato "Lago di Como" (8,5-8,85° E) è il Lago Maggiore e "Lago di Bracciano" (11,9° E, 42,6° N)
# è il Lago di Bolsena. Qui ogni lago si prende dal file giusto, controllando anche dove sta.
# (file, nome in Natural Earth, nome da mostrare, longitudine minima attesa, massima)
IT_LAKES = [
    ('ne_10m_lakes', 'Lago di Como', 'Lago Maggiore', 8.4, 8.6),
    ('ne_10m_lakes', 'Lago di Garda', 'Lago di Garda', 10.4, 10.6),
    ('ne_10m_lakes_europe', 'Lago di Como', 'Lago di Como', 9.0, 9.2),
    ('ne_10m_lakes_europe', 'Lago di Lugano - Ceresio', 'Lago di Lugano', 8.8, 9.0),
    ('ne_10m_lakes_europe', "Lago d' Iseo", "Lago d'Iseo", 9.9, 10.1),
    ('ne_10m_lakes_europe', 'Trasimeno', 'Lago Trasimeno', 12.0, 12.1),
    ('ne_10m_lakes_europe', 'Lago di Bolsena', 'Lago di Bolsena', 11.8, 11.95),
    ('ne_10m_lakes_europe', 'Lago di Bracciano', 'Lago di Bracciano', 12.1, 12.25),
]
IT_RIVERS = ['Po', 'Tevere', 'Adige', 'Arno', 'Ticino', 'Piave', 'Tanaro', 'Adda', 'Oglio', 'Volturno',
             'Dora Baltea', 'Mincio', 'Reno', 'Ofanto', 'Simeto']
EU_RIVERS_IT = {'Danube': 'Danubio', 'Rhine': 'Reno', 'Rhône': 'Rodano', 'Elbe': 'Elba', 'Oder': 'Oder', 'Vistula': 'Vistola',
                'Volga': 'Volga', 'Dnieper': 'Dnepr', 'Loire': 'Loira', 'Seine': 'Senna', 'Po': 'Po', 'Ebro': 'Ebro',
                'Tagus': 'Tago', 'Douro': 'Duero', 'Thames': 'Tamigi', 'Don': 'Don', 'Garonne': 'Garonna'}

# ------------------------------------------------------------------ mapshaper


def mapshaper(src, cmds, tmp, name):
    """Lancia mapshaper e restituisce il GeoJSON (proiettato) che produce."""
    out = os.path.join(tmp, name + '.json')
    args = ['npx', '-y', 'mapshaper@0.8.21', '-i', src, *cmds, '-o', 'format=geojson', 'precision=1', out, 'force']
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode:
        sys.exit('mapshaper (%s): %s' % (name, r.stderr))
    with open(out, encoding='utf-8') as f:
        return json.load(f)


class Frame:
    """Da coordinate proiettate (metri) a pixel della carta, larga W."""

    def __init__(self, x0, y0, x1, y1, margin=0.02):
        mx, my = (x1 - x0) * margin, (y1 - y0) * margin
        self.x0, self.y1 = x0 - mx, y1 + my
        self.s = W / ((x1 - x0) + 2 * mx)
        self.h = round(((y1 - y0) + 2 * my) * self.s)

    def pt(self, x, y):
        return (x - self.x0) * self.s, (self.y1 - y) * self.s

    def bbox(self):
        return self.x0, self.y1 - self.h / self.s, self.x0 + W / self.s, self.y1


def rings(geom):
    if not geom:
        return []
    t, c = geom['type'], geom['coordinates']
    if t in ('Polygon', 'MultiLineString'):
        return c
    if t == 'MultiPolygon':
        return [r for p in c for r in p]
    if t == 'LineString':
        return [c]
    return []


def num(v):
    s = ('%.1f' % v).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def path(frame, geom, closed=True):
    """Percorso SVG compatto: primo punto assoluto, poi spostamenti relativi a un decimale."""
    parts = []
    for ring in rings(geom):
        q = [tuple(round(v, 1) for v in frame.pt(x, y)) for x, y in ring]
        pts = [q[0]] + [p for i, p in enumerate(q[1:], 1) if p != q[i - 1]]
        if len(pts) < (3 if closed else 2):
            continue
        rel, (px, py) = [], pts[0]
        for x, y in pts[1:]:
            rel.append('%s %s' % (num(x - px), num(y - py)))
            px, py = x, y
        parts.append('M%s %sl%s%s' % (num(pts[0][0]), num(pts[0][1]), ' '.join(rel), 'z' if closed else ''))
    return ''.join(parts).replace(' -', '-')


def mini(frame, geom, name, char_w, line_h):
    """Zone dove il nome non ci sta: sulla carta si scrive solo se la zona è evidenziata.
    char_w e line_h: larghezza media di un carattere e altezza della riga dei nomi, in pixel della carta."""
    pts = [frame.pt(x, y) for r in rings(geom) for x, y in r]
    if not pts:
        return True
    w = max(p[0] for p in pts) - min(p[0] for p in pts)
    h = max(p[1] for p in pts) - min(p[1] for p in pts)
    return w < 0.8 * len(name) * char_w or h < line_h


def label(frame, props):
    x, y = frame.pt(props['lx'], props['ly'])
    return round(x, 1), round(y, 1)


def bounds(fc):
    xs, ys = [], []
    for f in fc['features']:
        for r in rings(f['geometry']):
            for x, y in r:
                xs.append(x)
                ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)


def save(name, data):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name + '.json')
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('%-8s %4d aree %3d laghi %3d fiumi  %4.0f KB' % (name, len(data['areas']), len(data['lakes']), len(data['rivers']), os.path.getsize(p) / 1024))


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower().replace('à', 'a').replace('è', 'e').replace('ì', 'i').replace('ò', 'o').replace('ù', 'u')).strip('-')


def js_list(names):
    return '[%s]' % ','.join(json.dumps(n) for n in names)

# ------------------------------------------------------------------ carte


def italia(src, tmp):
    P = ['-proj', '+proj=utm +zone=32 +datum=WGS84']
    reg = mapshaper(src('ne_10m_admin_1_states_provinces'), [
        '-filter', 'adm0_a3 == "ITA"', '-dissolve', 'fields=region', *P, '-simplify', 'interval=700', 'keep-shapes',
        '-each', 'lx = this.innerX, ly = this.innerY'], tmp, 'it-reg')
    fr = Frame(*bounds(reg), margin=0.05)
    bx = 'bbox=' + ','.join('%d' % v for v in fr.bbox())
    ctx = mapshaper(src('ne_10m_admin_0_countries'), [
        '-filter', 'ADM0_A3 != "ITA"', '-clip', 'bbox=0,33,24,50', *P, '-clip', bx, '-simplify', 'interval=900'], tmp, 'it-ctx')
    lakes = []
    for fn, nm, show, lo, hi in IT_LAKES:
        lk = mapshaper(src(fn), ['-filter', 'name == %s && this.bounds[0] > %s && this.bounds[0] < %s' % (json.dumps(nm), lo, hi),
                                 *P, '-simplify', 'interval=150'], tmp, 'lk-' + slug(show))
        if len(lk['features']) != 1:
            sys.exit('Lago non trovato o doppio: %s (%d)' % (show, len(lk['features'])))
        lakes.append({'name': show, 'd': path(fr, lk['features'][0]['geometry'])})
    within = 'this.bounds[0] > 6 && this.bounds[1] > 36.5 && this.bounds[2] < 19'
    rivers = {}
    for fn, nm in (('ne_10m_rivers_lake_centerlines', 'it-riv-a'), ('ne_10m_rivers_europe', 'it-riv-b')):  # il secondo, più dettagliato, vince
        rv = mapshaper(src(fn), ['-filter', '%s.includes(name) && %s' % (js_list(IT_RIVERS), within), '-dissolve', 'fields=name',
                                 *P, '-clip', bx, '-simplify', 'interval=400'], tmp, nm)
        for f in rv['features']:
            d = path(fr, f['geometry'], closed=False)
            if d:
                rivers[f['properties']['name']] = d
    areas = []
    for f in reg['features']:
        n = REGION_FIX.get(f['properties']['region'], f['properties']['region'])
        lx, ly = label(fr, f['properties'])
        areas.append({'id': slug(n), 'name': n, 'grp': REGION_GRP[n], 'd': path(fr, f['geometry']), 'lx': lx, 'ly': ly})
    areas.sort(key=lambda a: a['name'])
    save('italia', {'w': W, 'h': fr.h, 'km': round(fr.s * 1000, 4), 'areas': areas,
                    'context': [d for d in (path(fr, f['geometry']) for f in ctx['features']) if d], 'lakes': lakes,
                    'rivers': [{'name': k, 'd': v} for k, v in sorted(rivers.items())], 'grid': []})


def europa(src, tmp):
    P = ['-proj', '+proj=laea +lat_0=52 +lon_0=10 +ellps=GRS80']
    # riquadro: dal Portogallo agli Urali occidentali, dal Nord Africa a Capo Nord, con l'Islanda
    probe = mapshaper(src('ne_50m_admin_0_countries'), [
        '-filter', '(CONTINENT == "Europe" && !["RUS","SJM"].includes(ADM0_A3)) || ADM0_A3 == "CYP"',
        '-clip', 'bbox=-25,30,45,72', *P], tmp, 'eu-probe')  # senza i territori d'oltremare (Guyana, Riunione…)
    x0, y0, x1, y1 = bounds(probe)
    fr = Frame(x0 - 100e3, y0 - 200e3, x1 + 500e3, y1 + 100e3, margin=0)
    bx = 'bbox=' + ','.join('%d' % v for v in fr.bbox())
    allc = mapshaper(src('ne_50m_admin_0_countries'), [
        '-clip', 'bbox=-45,20,80,85', *P, '-clip', bx, '-simplify', 'interval=2500', 'keep-shapes',
        '-each', 'lx = this.innerX, ly = this.innerY'], tmp, 'eu-all')
    areas, context = [], []
    for f in allc['features']:
        p = f['properties']
        d = path(fr, f['geometry'])
        if not d:
            continue
        # le dipendenze (Jersey, Fær Øer, Åland…) stanno nello sfondo: in un esercizio sugli stati confondono
        if (p['CONTINENT'] == 'Europe' or p['ADM0_A3'] == 'CYP') and p['ADM0_A3'] not in EU_DEPENDENCIES:
            n = COUNTRY_FIX.get(p['NAME_IT'], p['NAME_IT'])
            lx, ly = label(fr, p)
            areas.append({'id': p['ADM0_A3'].lower(), 'name': n, 'grp': 'Unione europea' if p['ADM0_A3'] in EU else 'Fuori dalla UE',
                          'd': d, 'lx': lx, 'ly': ly, **({'mini': 1} if mini(fr, f['geometry'], n, 10.4, 14) else {})})
        else:
            context.append(d)
    areas.sort(key=lambda a: a['name'])
    lakes = mapshaper(src('ne_50m_lakes'), ['-filter', 'scalerank <= 2', '-clip', 'bbox=-45,20,80,85', *P, '-clip', bx,
                                            '-simplify', 'interval=2500'], tmp, 'eu-lakes')
    riv = mapshaper(src('ne_10m_rivers_lake_centerlines'), [
        '-filter', '%s.includes(name) && this.bounds[0] > -12 && this.bounds[2] < 60 && this.bounds[1] > 34' % js_list(EU_RIVERS_IT),
        '-dissolve', 'fields=name', *P, '-clip', bx, '-simplify', 'interval=3000'], tmp, 'eu-riv')
    grid = mapshaper(src('ne_50m_lakes'), ['-graticule', 'interval=10', *P, '-clip', bx], tmp, 'eu-grid')
    save('europa', {'w': W, 'h': fr.h, 'km': round(fr.s * 1000, 4), 'areas': areas, 'context': context,
                    'lakes': [{'name': f['properties'].get('name') or '', 'd': d} for f in lakes['features'] for d in [path(fr, f['geometry'])] if d],
                    'rivers': [{'name': EU_RIVERS_IT[f['properties']['name']], 'd': d} for f in riv['features'] for d in [path(fr, f['geometry'], closed=False)] if d],
                    'grid': [d for d in (path(fr, f['geometry'], closed=False) for f in grid['features']) if d]})


def mondo(src, tmp):
    P = ['-proj', '+proj=robin']
    c = mapshaper(src('ne_110m_admin_0_countries'), [
        '-filter', 'CONTINENT != "Antarctica"', *P, '-each', 'lx = this.innerX, ly = this.innerY'], tmp, 'w-c')
    fr = Frame(*bounds(c), margin=0.01)
    bx = 'bbox=' + ','.join('%d' % v for v in fr.bbox())
    grid = mapshaper(src('ne_110m_admin_0_countries'), ['-graticule', 'interval=30', *P, '-clip', bx], tmp, 'w-grid')
    areas = []
    for f in c['features']:
        p = f['properties']
        n = COUNTRY_FIX.get(p['NAME_IT'], p['NAME_IT'])
        lx, ly = label(fr, p)
        areas.append({'id': p['ADM0_A3'].lower(), 'name': n, 'grp': CONTINENT_IT[p['CONTINENT']], 'd': path(fr, f['geometry']), 'lx': lx, 'ly': ly,
                      **({'mini': 1} if mini(fr, f['geometry'], n, 6.1, 9) else {})})
    areas.sort(key=lambda a: a['name'])
    save('mondo', {'w': W, 'h': fr.h, 'areas': areas, 'context': [], 'lakes': [], 'rivers': [],
                   'grid': [d for d in (path(fr, f['geometry'], closed=False) for f in grid['features']) if d]})


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    base = os.path.abspath(sys.argv[1])

    def src(n):
        p = os.path.join(base, n + '.geojson')
        if not os.path.exists(p):
            sys.exit('Manca ' + p)
        return p
    with tempfile.TemporaryDirectory() as tmp:
        italia(src, tmp)
        europa(src, tmp)
        mondo(src, tmp)


if __name__ == '__main__':
    main()
