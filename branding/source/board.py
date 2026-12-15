"""Ripcord brand exploration board: 3 concepts side by side (HTML, rendered to PNG via Chrome)."""
import os
R='/home/netcom/ripcord-latest/branding/concepts'
BG,INK,SIG='#0d0e0c','#f2f1eb','#f28b45'
W=[('Distinctiveness',25),('Small-size',20),('Brand relevance',20),('Sophistication',15),('Versatility',10),('Simplicity',10)]
C=[
 dict(k='a',t='A · The Escape Mechanism',n='Release',type='Abstract mark',
  idea='A closed frame with its corner pulled free along the diagonal. The position stays intact; the corner is the decisive pull — release, under control. Evolves the app\'s existing square-and-orange-slash mark.',
  pros=['Keeps the equity of the current in-app mark (square + orange diagonal)','Very strong silhouette at 16–24 px','Square footprint fills an adaptive icon well'],
  cons=['Square with a top-right breakout can recall the "open external link" UI icon','Least surprising of the three'],
  android='Excellent. Square footprint, thick strokes, one accent; the 11-unit diagonal gap stays open at 48 dp.',
  s=[7,9,9,8,9,9]),
 dict(k='b',t='B · The Exit Signal',n='Gap',type='Abstract mark',
  idea='One value, split in two. The upper half (the price you see) sits ahead of the lower half (the cash you get). The offset is the exit gap — Ripcord\'s core insight drawn as one shape.',
  pros=['Most direct expression of the product promise (market vs. exit value)','Simplest construction: two half-circles','Calm, balanced, premium'],
  cons=['Split circles are a common logo form; ownership rests on the offset','Horizontal "visor" reading when tiny; could read as a burger / sphere'],
  android='Very good. Circle sits naturally in circular masks; keep the 12-unit gap ≥ 2 px at launcher size.',
  s=[6,9,8,8,8,10]),
 dict(k='c',t='C · The Protection Boundary',n='Cord',type='Letterform (R)',
  idea='An R whose leg is cut free. The bowl encloses and holds the position — the boundary; the separated orange leg is the cord you pull before risk escalates.',
  pros=['Recognisable as R — links symbol and name','The detached leg is an ownable detail','Doubles as a monogram for docs and social'],
  cons=['Letter-based: less universal than an abstract symbol','Narrower footprint; looks smaller than A/B at equal size','The counter is the first detail to close at 16 px'],
  android='Good. Needs slight optical enlargement in the safe zone; the counter must be widened in the small-size cut.',
  s=[8,8,8,8,8,8]),
]
def svg(k,f): return open(os.path.join(R,f'concept-{k}',f)).read()
def score(s): return sum(v*w for v,(_,w) in zip(s,W))/100
def mask(k,shape):
    rad={'circle':'50%','rounded':'22%','squircle':'36%'}[shape]
    return f'<div class="mask" style="border-radius:{rad}"><div class="safe">{svg(k,"symbol-dark.svg")}</div></div>'
cols=''
for c in C:
    k=c['k']; tot=score(c['s'])
    rows=''.join(f'<tr><td>{n}</td><td>{w}%</td><td>{v}/10</td></tr>' for v,(n,w) in zip(c['s'],W))
    cols+=f'''<section class="col">
<div class="kick">{c["t"]}</div><h2>{c["n"]} <span>{c["type"]}</span></h2>
<div class="hero">{svg(k,"symbol-dark.svg")}</div>
<div class="lk">{svg(k,"lockup-dark.svg")}</div>
<div class="lk light">{svg(k,"lockup-light.svg")}</div>
<div class="trio"><div class="t">{svg(k,"symbol-light.svg")}<i>Light</i></div><div class="t">{svg(k,"symbol-mono-white.svg")}<i>Mono reversed</i></div><div class="t w">{svg(k,"symbol-black.svg")}<i>Mono black</i></div></div>
<div class="sizes"><b>Actual size</b><span style="width:64px">{svg(k,"symbol-dark.svg")}</span><span style="width:32px">{svg(k,"symbol-dark.svg")}</span><span style="width:24px">{svg(k,"symbol-dark.svg")}</span><span style="width:16px">{svg(k,"symbol-dark.svg")}</span><span class="wb" style="width:32px">{svg(k,"symbol-black.svg")}</span><span class="wb" style="width:16px">{svg(k,"symbol-black.svg")}</span></div>
<div class="masks"><b>Android masks</b>{mask(k,"circle")}{mask(k,"squircle")}{mask(k,"rounded")}</div>
<p class="idea">{c["idea"]}</p>
<div class="pc"><div><h4>Strengths</h4><ul>{"".join(f"<li>{x}</li>" for x in c["pros"])}</ul></div><div><h4>Weaknesses</h4><ul>{"".join(f"<li>{x}</li>" for x in c["cons"])}</ul></div></div>
<p class="and"><b>Android icon:</b> {c["android"]}</p>
<table>{rows}<tr class="tot"><td>Weighted score</td><td></td><td>{tot:.2f}</td></tr></table>
</section>'''
html=f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;background:{BG};color:{INK};font-family:Inter,system-ui,sans-serif;padding:48px 48px 56px;width:1704px}}
.top{{display:flex;justify-content:space-between;align-items:end;border-bottom:1px solid #2a2e29;padding-bottom:20px;margin-bottom:32px}}
.top h1{{font:500 34px/1.1 Geist,Inter,sans-serif;margin:8px 0 0;letter-spacing:-.02em}} .mono{{font:11px "Geist Mono",monospace;letter-spacing:.18em;color:#a6aca2;text-transform:uppercase}}
.grid{{display:grid;grid-template-columns:repeat(3,1fr);gap:40px}} .col{{border-top:2px solid #2a2e29;padding-top:18px}}
.kick{{font:11px "Geist Mono",monospace;letter-spacing:.16em;color:{SIG};text-transform:uppercase}}
h2{{font:500 26px Geist,Inter,sans-serif;margin:6px 0 14px}} h2 span{{font:12px "Geist Mono",monospace;color:#888e85;letter-spacing:.08em;margin-left:8px}}
.hero svg{{width:100%;height:auto;display:block;border-radius:14px;border:1px solid #2a2e29}}
.lk svg{{width:100%;height:auto;display:block;margin-top:12px;border-radius:10px;border:1px solid #2a2e29}}
.trio{{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}} .t svg{{width:100%;height:auto;display:block;border-radius:10px}} .t.w svg{{background:#fff}}
.t i{{display:block;font:10px "Geist Mono",monospace;color:#888e85;margin-top:5px;font-style:normal;letter-spacing:.08em;text-transform:uppercase}}
.sizes,.masks{{display:flex;align-items:center;gap:14px;margin-top:16px;padding:12px 14px;background:#141613;border-radius:10px}}
.sizes b,.masks b{{font:10px "Geist Mono",monospace;color:#888e85;letter-spacing:.1em;text-transform:uppercase;font-weight:400;width:92px}}
.sizes span svg{{width:100%;height:auto;display:block}} .sizes .wb{{background:#fff;padding:3px;border-radius:3px}}
.mask{{width:84px;height:84px;background:{BG};overflow:hidden;display:flex;align-items:center;justify-content:center;outline:1px solid #2a2e29}}
.safe{{width:61%}} .safe svg{{width:100%;height:auto;display:block}}
.idea{{font-size:14.5px;line-height:1.55;color:#d9dbd3;margin:18px 0 10px}}
.pc{{display:grid;grid-template-columns:1fr 1fr;gap:16px}} h4{{font:11px "Geist Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:#a6aca2;margin:6px 0}}
ul{{margin:0;padding-left:16px;font-size:13px;line-height:1.5;color:#b9bdb4}} .and{{font-size:13px;color:#b9bdb4;line-height:1.5}}
table{{width:100%;border-collapse:collapse;font:12.5px "Geist Mono",monospace;margin-top:10px}} td{{padding:6px 0;border-bottom:1px solid #22261f;color:#b9bdb4}} td:last-child{{text-align:right;color:{INK}}}
.tot td{{color:{INK};border-bottom:0;padding-top:10px;font-size:14px}} .tot td:last-child{{color:{SIG}}}
.foot{{margin-top:36px;padding-top:16px;border-top:1px solid #2a2e29;font-size:12.5px;color:#888e85;line-height:1.6}}
</style>
<div class="top"><div><div class="mono">Ripcord · Brand exploration · Round 1</div><h1>Three directions for a decisive, controlled exit</h1></div>
<div class="mono">Graphite {BG} · Bone {INK} · Signal {SIG}</div></div>
<div class="grid">{cols}</div>
<div class="foot">Concept stage. Symbols are clean vector paths; the wordmark is set in Geist Mono as live text for exploration only — it will be outlined and refined for the chosen direction. Android masks show the symbol at 61% of the tile (the 66 dp adaptive safe zone of 108 dp). Scores are a design aid, not the decision. No direction selected.</div>'''
out='/home/netcom/ripcord-latest/branding/concepts/exploration-board.html'
open(out,'w').write(html); print(out)
