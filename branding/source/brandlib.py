"""Aegis 'Gap' identity: symbol geometry + outlined wordmark (fontTools). Pure functions returning SVG fragments."""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import os
FP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'node_modules', '.pnpm')
FONTS = {
 'geist-500': f'{FP}/@expo-google-fonts+geist@0.4.2/node_modules/@expo-google-fonts/geist/500Medium/Geist_500Medium.ttf',
 'geist-600': f'{FP}/@expo-google-fonts+geist@0.4.2/node_modules/@expo-google-fonts/geist/600SemiBold/Geist_600SemiBold.ttf',
 'mono-500': f'{FP}/@expo-google-fonts+geist-mono@0.4.3/node_modules/@expo-google-fonts/geist-mono/500Medium/GeistMono_500Medium.ttf',
}
GRAPHITE, BONE, SIGNAL, SIGNAL_DEEP = '#0d0e0c', '#f2f1eb', '#f28b45', '#c8581b'

def gap_paths(cx=128, cy=128, r=96, g=12, s=24):
    """Two half-discs of radius r split by a horizontal gap g; the upper half sits s units right of the lower.
    Point-symmetric about (cx, cy). Returns (upper_d, lower_d)."""
    yt, yb = cy - g / 2, cy + g / 2
    xt, xb = cx + s / 2, cx - s / 2
    f = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')
    up = f'M{f(xt - r)} {f(yt)} A{f(r)} {f(r)} 0 0 1 {f(xt + r)} {f(yt)} Z'
    lo = f'M{f(xb - r)} {f(yb)} A{f(r)} {f(r)} 0 0 0 {f(xb + r)} {f(yb)} Z'
    return up, lo

def text_path(txt, font='geist-500', size=100, x=0, baseline=0, tracking=0.0, kern=None):
    """Outline `txt` as one SVG path d. tracking in em. kern: dict pair->em adjustment. Returns (d, advance_width)."""
    f = TTFont(FONTS[font]); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    sc = size / upm; pen = SVGPathPen(gs); cur = x; prev = None
    for ch in txt:
        if prev and kern: cur += kern.get(prev + ch, 0) * size
        gn = cmap[ord(ch)]
        gs[gn].draw(TransformPen(pen, (sc, 0, 0, -sc, cur, baseline)))
        cur += gs[gn].width * sc + tracking * size; prev = ch
    return pen.getCommands(), cur - x - tracking * size

def cap_height(font='geist-500', size=100):
    f = TTFont(FONTS[font]); return f['OS/2'].sCapHeight * size / f['head'].unitsPerEm
