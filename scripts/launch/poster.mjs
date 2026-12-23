import {
  POSTER_HEIGHT,
  POSTER_WIDTH,
  getLocale,
  imageDataUrl,
  markSvg,
} from './config.mjs';

function pctPos(box, dims, pad = 0) {
  if (!box) return '';
  const left = ((box.x - pad) / dims.width) * 100;
  const top = ((box.y - pad) / dims.height) * 100;
  const width = ((box.width + pad * 2) / dims.width) * 100;
  const height = ((box.height + pad * 2) / dims.height) * 100;
  return `left:${left.toFixed(3)}%;top:${top.toFixed(3)}%;width:${width.toFixed(3)}%;height:${height.toFixed(3)}%;`;
}

const POSTER_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${POSTER_WIDTH}px;height:${POSTER_HEIGHT}px;overflow:hidden;background:#0B2024}
body{font-family:"FM-sans","DM Sans",sans-serif;color:#F6F8F2;-webkit-font-smoothing:antialiased}
.poster{position:relative;width:${POSTER_WIDTH}px;height:${POSTER_HEIGHT}px;overflow:hidden;background:#102328}
.p-bg{position:absolute;inset:0;background:
 radial-gradient(46% 46% at 100% 0%, rgba(86,212,195,.20), transparent 66%),
 radial-gradient(40% 40% at 0% 100%, rgba(255,192,90,.12), transparent 66%),
 radial-gradient(34% 34% at 92% 96%, rgba(255,129,118,.11), transparent 66%),
 radial-gradient(30% 30% at 6% 8%, rgba(122,214,146,.10), transparent 70%)}
.p-top{position:absolute;left:0;top:0;height:5px;width:100%;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);z-index:5}
.p-grid{position:relative;z-index:2;width:100%;height:100%;display:grid;grid-template-columns:488px 648px;gap:44px;padding:48px 50px 40px;align-items:center}
.p-left{display:flex;flex-direction:column;align-items:flex-start;min-width:0}
.p-lockup{display:flex;align-items:center;gap:10px;font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:27px;font-weight:700;letter-spacing:-.025em;line-height:1}
.p-eyebrow{font-family:"FM-mono",monospace;font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:#56D4C3;margin-top:30px}
h1{font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:51px;line-height:1.03;letter-spacing:-.037em;font-weight:700;margin-top:11px;text-wrap:balance}
.grad{display:block;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.p-sub{font-size:17px;line-height:1.48;color:#B2C6C8;margin-top:15px;max-width:450px}
.p-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:22px;width:100%;max-width:448px}
.p-fact{border:1px solid rgba(64,96,104,.65);background:rgba(23,52,58,.74);border-radius:12px;padding:9px 11px;display:flex;align-items:center;gap:8px}
.p-fact b{font-family:"FM-mono",monospace;font-size:11.5px;font-weight:600;color:#56D4C3;letter-spacing:-.02em;white-space:nowrap}
.p-fact span{font-size:11.5px;color:#DCE6E3;white-space:nowrap}
.p-disc{font-size:11.5px;line-height:1.4;color:rgba(178,198,200,.72);margin-top:20px}
.p-visual{position:relative;min-width:0}
.p-window{position:relative;border-radius:18px;border:1px solid rgba(64,96,104,.8);background:#0F2529;box-shadow:0 30px 80px -34px rgba(0,0,0,.95),0 0 0 1px rgba(11,32,36,.85);overflow:hidden}
.p-win-bar{height:34px;display:flex;align-items:center;gap:10px;padding:0 14px;border-bottom:1px solid rgba(64,96,104,.45);background:rgba(23,52,58,.92)}
.p-dots{display:flex;gap:5px}
.p-dots i{display:block;width:8px;height:8px;border-radius:50%;background:#406068}
.p-dots i:nth-child(1){background:#FF8176}.p-dots i:nth-child(2){background:#FFC05A}.p-dots i:nth-child(3){background:#7AD692}
.p-win-title{font-family:"FM-mono",monospace;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:rgba(178,198,200,.86)}
.p-body{position:relative;line-height:0;background:#102328;overflow:hidden}
.p-body img{display:block;width:648px;height:auto}
.p-ring{position:absolute;border:2px solid #56D4C3;border-radius:9px;box-shadow:0 0 0 4px rgba(86,212,195,.14),0 0 22px rgba(86,212,195,.42);pointer-events:none;z-index:4}
.p-badge{position:absolute;right:18px;bottom:18px;z-index:6;display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:999px;background:rgba(11,32,36,.92);border:1px solid rgba(86,212,195,.45);box-shadow:0 12px 30px rgba(0,0,0,.45);font-family:"FM-mono",monospace;font-size:10.5px;letter-spacing:.04em;color:#9BE6DC}
.p-badge i{display:block;width:7px;height:7px;border-radius:50%;background:#56D4C3}
`;

export function buildPosterHtml({screens, meta, fontCss, lang = 'en'}) {
  const locale = getLocale(lang);
  const p = locale.copy.poster;
  const launcherDims = {
    width: meta.launcher.width || 1440,
    height: meta.launcher.height || 1218,
  };
  const guided = pctPos(meta.launcher.guided, launcherDims, 4);
  const cardsUnion = {
    x: Math.min(...meta.launcher.cards.map((c) => c.x)),
    y: Math.min(...meta.launcher.cards.map((c) => c.y)),
    width:
      Math.max(...meta.launcher.cards.map((c) => c.x + c.width)) -
      Math.min(...meta.launcher.cards.map((c) => c.x)),
    height:
      Math.max(...meta.launcher.cards.map((c) => c.y + c.height)) -
      Math.min(...meta.launcher.cards.map((c) => c.y)),
  };
  const cardsPos = pctPos(cardsUnion, launcherDims, 5);
  const factsHtml = p.facts
    .map((fact) => `<div class="p-fact"><b>${fact.b}</b><span>${fact.span}</span></div>`)
    .join('');

  return `<!doctype html><html lang="${locale.htmlLang}"><head><meta charset="utf-8"><style>${fontCss}${POSTER_CSS}</style></head><body>
  <div class="poster">
    <div class="p-bg"></div>
    <div class="p-top"></div>
    <div class="p-grid">
      <div class="p-left">
        <div class="p-lockup">${markSvg(30)}<span>FinMentor</span></div>
        <p class="p-eyebrow">${p.eyebrow}</p>
        <h1>${p.titleHtml}</h1>
        <p class="p-sub">${p.sub}</p>
        <div class="p-facts">${factsHtml}</div>
        <p class="p-disc">${locale.disclaimer}</p>
      </div>
      <div class="p-visual">
        <div class="p-window">
          <div class="p-win-bar">
            <span class="p-dots"><i></i><i></i><i></i></span>
            <span class="p-win-title">${p.windowTitle}</span>
          </div>
          <div class="p-body">
            <img src="${imageDataUrl(screens.launcherFull)}" alt="">
            <div class="p-ring" style="${guided}"></div>
            <div class="p-ring" style="${cardsPos}"></div>
          </div>
        </div>
        <div class="p-badge"><i></i>${p.badge}</div>
      </div>
    </div>
  </div>
  </body></html>`;
}
