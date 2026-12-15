"""Build the Aegis 'Gap' identity: master SVGs, icon SVGs (rendered separately), all from one geometry."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brandlib import gap_paths, text_path, GRAPHITE, BONE, SIGNAL, SIGNAL_DEEP, FONTS
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

B = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(f'{B}/master', exist_ok=True); os.makedirs(f'{B}/icons/src', exist_ok=True)

# ── Geometry (256 grid). r = 96; gap = r/8; offset = r/4. Reversed (light-on-dark) cut opens the gap 1 unit
#    to counter irradiation. Small cut (≤ 32 px): gap 20, offset 32.
STD = dict(r=96, g=12, s=24)
REV = dict(r=96, g=13, s=24)
SMALL = dict(r=96, g=20, s=32)
# Symbol bbox for STD: x 20..236 (216), y 26..230 (204); centre (128,128).

SCHEMES = {  # (upper, lower, geometry)
 'on-dark':  (BONE, SIGNAL, REV),
 'on-light': (GRAPHITE, SIGNAL_DEEP, STD),
 'black':    ('#000000', '#000000', STD),
 'white':    ('#ffffff', '#ffffff', REV),
}

def sym_group(up_c, lo_c, geo, tx=0, ty=0, sc=1.0):
    up, lo = gap_paths(**geo)
    tf = '' if (tx, ty, sc) == (0, 0, 1.0) else f' transform="translate({tx:.4g} {ty:.4g}) scale({sc:.4g})"'
    return (f'<g id="symbol"{tf}>'
            f'<path fill="{up_c}" d="{up}"/><path fill="{lo_c}" d="{lo}"/></g>')

def doc(vb_w, vb_h, body, title, bg=None):
    rect = f'<rect width="{vb_w}" height="{vb_h}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vb_w:g} {vb_h:g}" width="{vb_w:g}" height="{vb_h:g}" '
            f'role="img" aria-labelledby="t"><title id="t">{title}</title>{rect}{body}</svg>\n')

def w(path, s): open(f'{B}/{path}', 'w').write(s)

# ── Wordmark: Geist Medium, uppercase, +0.14 em tracking (no extra kerning needed for AEGIS).
WM_FONT, WM_TRACK, WM_KERN = 'geist-500', 0.14, {}
CAP = 86.0  # cap height in symbol units ≈ 0.42 × symbol height (204)
f = TTFont(FONTS[WM_FONT]); SIZE = CAP / (f['OS/2'].sCapHeight / f['head'].unitsPerEm)

def wordmark(x, baseline, color):
    d, _ = text_path('AEGIS', WM_FONT, SIZE, x, baseline, WM_TRACK, WM_KERN)
    return d, f'<path id="wordmark" fill="{color}" d="{d}"/>'

def bounds_of(d):
    from fontTools.svgLib.path import parse_path
    bp = BoundsPen(None); parse_path(d, bp); return bp.bounds  # xmin, ymin, xmax, ymax

d0, _ = wordmark(0, 0, '#000'); bx0, by0, bx1, by1 = bounds_of(d0)
WM_W, WM_H = bx1 - bx0, by1 - by0   # ink bounds at x=0, baseline=0 (by0 ≈ -CAP)

PAD = 20            # outer padding = symbol's own side padding at 256
GAP_LOCK = 48       # symbol ↔ wordmark spacing = r/2
SYM_X0, SYM_X1, SYM_Y0, SYM_Y1 = 20, 236, 26, 230

for name, (uc, lc, geo) in SCHEMES.items():
    suf = '' if name == 'on-dark' else f'-{name}'
    txt = {'on-dark': BONE, 'on-light': GRAPHITE, 'black': '#000000', 'white': '#ffffff'}[name]
    # Symbol only
    w(f'master/aegis-symbol{suf}.svg', doc(256, 256, sym_group(uc, lc, geo), 'Aegis symbol'))
    # Horizontal: symbol (256 canvas) + wordmark; caps centred on y=128
    x_txt = SYM_X1 + GAP_LOCK - bx0; base = 128 + CAP / 2
    _, wm = wordmark(x_txt, base, txt)
    W_h = SYM_X1 + GAP_LOCK + WM_W + PAD
    w(f'master/aegis-horizontal{suf}.svg', doc(round(W_h), 256, sym_group(uc, lc, geo) + wm, 'Aegis'))
    # Stacked: symbol centred above wordmark; spacing = r/2
    W_s = max(WM_W, 216) + 2 * PAD
    sx = (W_s - 256) / 2
    base_s = SYM_Y1 + GAP_LOCK + CAP
    _, wm_s = wordmark((W_s - WM_W) / 2 - bx0, base_s, txt)
    w(f'master/aegis-stacked{suf}.svg', doc(round(W_s), round(base_s + PAD + 6), sym_group(uc, lc, geo, tx=sx) + wm_s, 'Aegis'))
    # Wordmark only
    _, wm_o = wordmark(PAD - bx0, PAD + CAP, txt)
    w(f'master/aegis-wordmark{suf}.svg', doc(round(WM_W + 2 * PAD), round(CAP + 2 * PAD), wm_o, 'Aegis wordmark'))
# Small-size cut
w('master/aegis-symbol-small.svg', doc(256, 256, sym_group(BONE, SIGNAL, SMALL), 'Aegis symbol, small-size cut'))
w('master/aegis-symbol-small-on-light.svg', doc(256, 256, sym_group(GRAPHITE, SIGNAL_DEEP, SMALL), 'Aegis symbol, small-size cut'))
w('master/aegis-symbol-small-black.svg', doc(256, 256, sym_group('#000', '#000', SMALL), 'Aegis symbol, small-size cut'))

# ── Icon sources (1024 canvas). Symbol width 216 units → scale for target width fraction; centred.
def icon(frac, uc, lc, geo, bg=None, title='Aegis app icon', radius=None, size=1024):
    sc = frac * size / 216
    t = size / 2 - 128 * sc
    rect = ''
    if bg and radius is not None: rect = f'<rect width="{size}" height="{size}" rx="{radius}" fill="{bg}"/>'; bg = None
    return doc(size, size, rect + sym_group(uc, lc, geo, t, t, sc), title, bg)

MARK_FULL = 0.50     # full-bleed square icons (legacy launcher, Play Store, master)
MARK_ADAPT = 0.407   # adaptive layer: 44 dp of 108 dp — well inside the 66 dp safe zone
w('icons/src/app-icon-master.svg',     icon(MARK_FULL, BONE, SIGNAL, REV, GRAPHITE))
w('icons/src/app-icon-foreground.svg', icon(MARK_ADAPT, BONE, SIGNAL, REV, None, 'Aegis adaptive icon foreground'))
w('icons/src/app-icon-background.svg', doc(1024, 1024, '', 'Aegis adaptive icon background', GRAPHITE))
w('icons/src/app-icon-monochrome.svg', icon(MARK_ADAPT, '#ffffff', '#ffffff', REV, None, 'Aegis monochrome icon'))
w('icons/src/play-store-icon.svg',     icon(MARK_FULL, BONE, SIGNAL, REV, GRAPHITE, 'Aegis Play Store icon', size=512))
w('icons/src/favicon.svg',             icon(0.70, BONE, SIGNAL, SMALL, GRAPHITE, 'Aegis', radius=220))
w('icons/src/splash-icon.svg',         doc(216, 204, sym_group(BONE, SIGNAL, REV, -20, -26), 'Aegis'))
print('built; wordmark size %.2f, ink %.1f×%.1f' % (SIZE, WM_W, WM_H))
