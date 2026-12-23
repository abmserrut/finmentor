import path from 'node:path';
import {
  GALLERY_HEIGHT,
  GALLERY_WIDTH,
  getLocale,
  imageDataUrl,
  loadFontCss,
  markSvg,
} from './config.mjs';

function pctBox(box, dims, pad = 4) {
  if (!box) return null;
  const left = ((box.x - pad) / dims.width) * 100;
  const top = ((box.y - pad) / dims.height) * 100;
  const width = ((box.width + pad * 2) / dims.width) * 100;
  const height = ((box.height + pad * 2) / dims.height) * 100;
  return {
    left: `${left.toFixed(3)}%`,
    top: `${top.toFixed(3)}%`,
    width: `${width.toFixed(3)}%`,
    height: `${height.toFixed(3)}%`,
  };
}

function ring(box, dims, {pad = 5, num = null, tone = '#56D4C3'} = {}) {
  const style = pctBox(box, dims, pad);
  if (!style) return '';
  const badge = num
    ? `<span class="ring-num" style="background:${tone}">${num}</span>`
    : '';
  return `<span class="ring" style="left:${style.left};top:${style.top};width:${style.width};height:${style.height};border-color:${tone};box-shadow:0 0 0 3px ${tone}22,0 0 24px ${tone}55">${badge}</span>`;
}

function union(boxA, boxB) {
  if (!boxA || !boxB) return boxA ?? boxB ?? null;
  const x = Math.min(boxA.x, boxB.x);
  const y = Math.min(boxA.y, boxB.y);
  const right = Math.max(boxA.x + boxA.width, boxB.x + boxB.width);
  const bottom = Math.max(boxA.y + boxA.height, boxB.y + boxB.height);
  return {x, y, width: right - x, height: bottom - y};
}

function lockup() {
  return `<div class="lockup">${markSvg(32)}<span>FinMentor</span></div>`;
}

function shell({index, eyebrow, bodyClass = '', body, pageLabel, disclaimer}) {
  return `<section class="slide">
    <div class="top-line"></div>
    <div class="atmo"></div>
    <header class="s-head">
      ${lockup()}
      <span class="s-eyebrow">${eyebrow}</span>
    </header>
    <main class="s-main ${bodyClass}">
      ${body}
    </main>
    <footer class="s-foot">
      <span>${disclaimer}</span>
      <span class="s-page">${pageLabel ?? `${String(index).padStart(2, '0')} / 06`}</span>
    </footer>
  </section>`;
}

function appWindow({title, img, imgStyle = '', overlay = '', windowStyle = ''}) {
  return `<div class="app-window" style="${windowStyle}">
    <div class="win-bar">
      <span class="win-dots"><i></i><i></i><i></i></span>
      <span class="win-title">${title}</span>
    </div>
    <div class="win-body">
      <img src="${img}" style="width:100%;display:block;${imgStyle}" alt="">
      ${overlay}
    </div>
  </div>`;
}

function sideCard({num, title, text, accent = 'teal'}) {
  const badge = num ? `<span class="card-num ${accent}">${num}</span>` : '';
  return `<div class="side-card ${num ? 'is-numbered' : ''}">
    ${badge}
    <div class="side-copy">
      <h3>${title}</h3>
      <p>${text}</p>
    </div>
  </div>`;
}

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${GALLERY_WIDTH}px;background:#0B2024}
body{font-family:"FM-sans","DM Sans",sans-serif;color:#F6F8F2;-webkit-font-smoothing:antialiased;overflow-x:hidden}
.slide{position:relative;width:${GALLERY_WIDTH}px;height:${GALLERY_HEIGHT}px;overflow:hidden;background:#102328;padding:30px 42px 22px;display:flex;flex-direction:column}
.top-line{position:absolute;left:0;top:0;width:100%;height:4px;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);z-index:3}
.atmo{position:absolute;inset:0;background:
  radial-gradient(46% 44% at 100% 0%, rgba(86,212,195,.17), transparent 66%),
  radial-gradient(38% 38% at 0% 100%, rgba(255,192,90,.11), transparent 66%),
  radial-gradient(34% 34% at 90% 96%, rgba(255,129,118,.10), transparent 66%),
  radial-gradient(30% 30% at 8% 12%, rgba(122,214,146,.08), transparent 70%);
  pointer-events:none}
.s-head{position:relative;z-index:2;height:40px;display:flex;align-items:center;justify-content:space-between;flex:0 0 auto}
.lockup{display:flex;align-items:center;gap:9px;font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:25px;font-weight:700;letter-spacing:-.025em;line-height:1}
.s-eyebrow{font-family:"FM-mono",monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#56D4C3;border:1px solid rgba(86,212,195,.35);background:rgba(86,212,195,.08);padding:7px 12px;border-radius:999px;white-space:nowrap}
.s-main{position:relative;z-index:2;flex:1 1 auto;min-height:0;padding-top:16px;display:flex;flex-direction:column}
.s-foot{position:relative;z-index:2;flex:0 0 auto;display:flex;justify-content:space-between;align-items:center;margin-top:10px;font-size:11px;color:rgba(178,198,200,.78);letter-spacing:.01em}
.s-page{font-family:"FM-mono",monospace;letter-spacing:.08em;color:rgba(86,212,195,.8)}
.grad{background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.grad-bar{height:3px;border-radius:999px;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%)}

.hero-grid{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:462px 1fr;gap:32px;align-items:center}
.hero-kicker{font-family:"FM-mono",monospace;font-size:11px;letter-spacing:.17em;text-transform:uppercase;color:#56D4C3}
.hero-copy h1{font-family:"FM-display",sans-serif;font-size:44px;line-height:1.03;letter-spacing:-.035em;font-weight:700;margin-top:14px;text-wrap:balance}
.hero-copy h1 .grad{display:block}
.hero-sub{font-size:16px;line-height:1.5;color:#B2C6C8;margin-top:16px;max-width:430px}
.fact-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:22px;max-width:430px}
.fact{border:1px solid rgba(64,96,104,.65);background:rgba(23,52,58,.72);border-radius:13px;padding:10px 12px;display:flex;align-items:center;gap:9px}
.fact b{font-family:"FM-mono",monospace;font-size:12px;font-weight:600;color:#56D4C3;letter-spacing:-.02em;white-space:nowrap}
.fact span{font-size:12px;color:#DCE6E3}
.hero-note{margin-top:18px;font-size:12px;color:rgba(178,198,200,.82)}
.hero-seq{display:flex;gap:6px;margin-top:14px}
.hero-seq i{display:block;height:4px;border-radius:999px;background:rgba(86,212,195,.55)}
.hero-seq i:nth-child(1){width:34px;background:#56D4C3}
.hero-seq i:nth-child(2){width:18px;background:#7AD692}
.hero-seq i:nth-child(3){width:14px;background:#FFC05A}
.hero-seq i:nth-child(4){width:10px;background:#FF8176}
.hero-shot{min-width:0}
.hero-shot .win-body{max-height:560px;overflow:hidden}

.slide-head{margin-bottom:14px;flex:0 0 auto}
.slide-head h1{font-family:"FM-display",sans-serif;font-size:31px;line-height:1.08;letter-spacing:-.032em;font-weight:700}
.slide-head p{font-size:14px;line-height:1.4;color:#B2C6C8;margin-top:6px;max-width:980px}
.content-grid{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 388px;gap:26px}
.content-grid.import-grid{grid-template-columns:742px 1fr}
.visual{position:relative;min-width:0;min-height:0}
.app-window{position:relative;border-radius:16px;border:1px solid rgba(64,96,104,.75);background:#0F2529;box-shadow:0 24px 70px -32px rgba(0,0,0,.95),0 0 0 1px rgba(11,32,36,.8);overflow:hidden}
.win-bar{height:34px;display:flex;align-items:center;gap:10px;padding:0 13px;border-bottom:1px solid rgba(64,96,104,.45);background:rgba(23,52,58,.9)}
.win-dots{display:flex;gap:5px}
.win-dots i{width:8px;height:8px;border-radius:50%;background:#406068;display:block}
.win-dots i:nth-child(1){background:#FF8176}
.win-dots i:nth-child(2){background:#FFC05A}
.win-dots i:nth-child(3){background:#7AD692}
.win-title{font-family:"FM-mono",monospace;font-size:10px;letter-spacing:.06em;color:rgba(178,198,200,.85);text-transform:uppercase}
.win-body{position:relative;line-height:0;background:#102328}
.win-body img{width:100%;height:auto;display:block}
.ring{position:absolute;display:block;border:2.5px solid #56D4C3;border-radius:11px;z-index:4;pointer-events:none}
.ring-num{position:absolute;left:-12px;top:-12px;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;color:#0B2024;font-family:"FM-sans",sans-serif;font-size:13px;font-weight:800;border:2px solid #102328;box-shadow:0 4px 12px rgba(0,0,0,.45)}
.side{display:flex;flex-direction:column;gap:10px;min-height:0;justify-content:center}
.side-card{display:flex;gap:12px;align-items:flex-start;border:1px solid rgba(64,96,104,.6);background:linear-gradient(180deg,rgba(23,52,58,.86),rgba(19,44,49,.86));border-radius:15px;padding:13px 15px}
.side-card.is-numbered{min-height:78px}
.card-num{flex:0 0 auto;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;color:#0B2024;font-size:13px;font-weight:800;background:#56D4C3;margin-top:2px}
.card-num.amber{background:#FFC05A}
.card-num.coral{background:#FF8176}
.card-num.mint{background:#7AD692}
.side-copy h3{font-family:"FM-display",sans-serif;font-size:16px;font-weight:650;letter-spacing:-.015em;line-height:1.2}
.side-copy p{font-size:12.5px;line-height:1.45;color:#B2C6C8;margin-top:4px}
.side-card strong{color:#F6F8F2;font-weight:650}
.kicker-row{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:10px}
.pill{font-family:"FM-mono",monospace;font-size:10.5px;letter-spacing:.02em;border:1px solid rgba(86,212,195,.34);background:rgba(86,212,195,.08);color:#9BE6DC;padding:5px 9px;border-radius:999px;white-space:nowrap}
.pill.amber{border-color:rgba(255,192,90,.35);background:rgba(255,192,90,.08);color:#FFD58B}
.pill.coral{border-color:rgba(255,129,118,.35);background:rgba(255,129,118,.08);color:#FFB0A9}

.overview-visual .app-window{width:768px}
.debt-visual .app-window{width:768px}
.toggle-pill{display:flex;align-items:center;gap:6px;font-family:"FM-mono",monospace;font-size:9.5px;color:#B2C6C8;margin-bottom:10px;flex-wrap:nowrap}
.toggle-pill b{color:#F6F8F2;background:rgba(86,212,195,.14);border:1px solid rgba(86,212,195,.35);border-radius:7px;padding:4px 7px;font-weight:500;white-space:nowrap}
.toggle-pill span{opacity:.75;font-size:9px}
.import-visual .app-window{width:742px}

.tutor-notes-grid{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:330px 1fr;gap:24px}
.tutor-col{position:relative;min-height:0;display:flex;flex-direction:column;align-items:center}
.tutor-shot{position:relative;width:286px;border-radius:16px;overflow:hidden;border:1px solid rgba(64,96,104,.75);background:#0F2529;box-shadow:0 24px 60px -28px rgba(0,0,0,.95)}
.tutor-shot .win-bar{height:30px}
.tutor-shot .shot-crop{height:480px;overflow:hidden;line-height:0}
.tutor-shot img{width:100%;display:block}
.tutor-caption{font-size:11.5px;color:#B2C6C8;margin-top:8px;text-align:center}
.notes-col{display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0}
.quote-card{border:1px solid rgba(86,212,195,.35);background:linear-gradient(135deg,rgba(86,212,195,.10),rgba(23,52,58,.86));border-radius:15px;padding:12px 16px}
.quote-label{font-family:"FM-mono",monospace;font-size:10px;letter-spacing:.15em;text-transform:uppercase;color:#56D4C3}
.quote-text{font-size:14px;line-height:1.45;color:#EAF2EE;margin-top:5px}
.quote-text .hl{color:#56D4C3;font-weight:650;background:rgba(86,212,195,.10);padding:1px 4px;border-radius:5px}
.notes-row{flex:1 1 auto;min-height:0;display:flex;gap:18px;align-items:center}
.notes-shot{width:468px;border-radius:14px;overflow:hidden;border:1px solid rgba(64,96,104,.75);box-shadow:0 20px 50px -24px rgba(0,0,0,.95);line-height:0;flex:0 0 auto}
.notes-shot img{width:100%;display:block}
.notes-chips{display:flex;flex-direction:column;gap:9px;flex:1 1 auto;min-width:0}
.mini-card{border:1px solid rgba(64,96,104,.6);background:rgba(23,52,58,.7);border-radius:12px;padding:10px 12px}
.mini-card b{display:block;font-family:"FM-display",sans-serif;font-size:14px;font-weight:650;letter-spacing:-.01em}
.mini-card span{display:block;font-size:11.5px;line-height:1.4;color:#B2C6C8;margin-top:3px}

.privacy-visual .app-window{width:768px}
`;

export function buildGalleryHtml({screens, meta, lang = 'en'}) {
  const locale = getLocale(lang);
  const g = locale.copy.gallery;
  const c = locale.copy;
  const url = (file, mime = 'image/png') => imageDataUrl(file, mime);

  const factsHtml = c.poster.facts
    .map((fact) => `<div class="fact"><b>${fact.b}</b><span>${fact.span}</span></div>`)
    .join('');

  const slide1 = shell({
    index: 1,
    eyebrow: g.slide1Eyebrow,
    bodyClass: 'hero-main',
    pageLabel: '01 / 06',
    disclaimer: locale.disclaimer,
    body: `<div class="hero-grid">
      <div class="hero-copy">
        <p class="hero-kicker">${g.slide1Kicker}</p>
        <h1>${g.slide1TitleHtml}</h1>
        <p class="hero-sub">${g.slide1Sub}</p>
        <div class="fact-grid">${factsHtml}</div>
        <div class="hero-note">${g.slide1Note}</div>
        <div class="hero-seq" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="hero-shot">
        ${appWindow({
          title: g.slide1Win,
          img: url(screens.launcherFull),
        })}
      </div>
    </div>`,
  });

  const overviewDims = {width: meta.overview.width, height: meta.overview.height};
  const slide2 = shell({
    index: 2,
    eyebrow: g.slide2Eyebrow,
    bodyClass: 'overview-main',
    disclaimer: locale.disclaimer,
    body: `<div class="slide-head">
        <h1>${g.slide2TitleHtml}</h1>
        <p>${g.slide2Sub}</p>
      </div>
      <div class="content-grid">
        <div class="visual overview-visual">
          ${appWindow({
            title: c.winOverview,
            img: url(screens.overviewTop),
            overlay: [
              ring(meta.overview.cycleSelect, overviewDims, {pad: 4, num: '1'}),
              ring(meta.overview.envelopeSection, overviewDims, {pad: 4, num: '2'}),
              ring(meta.overview.goalsSection, overviewDims, {pad: 4, num: '3', tone: '#FFC05A'}),
            ].join(''),
          })}
        </div>
        <aside class="side">
          ${g.slide2Cards.map((card) => sideCard(card)).join('')}
        </aside>
      </div>`,
  });

  const debtDims = {width: meta.debt.width, height: meta.debt.height};
  const debtSegment = union(meta.debt.avalancheBtn, meta.debt.snowballBtn);
  const slide3 = shell({
    index: 3,
    eyebrow: g.slide3Eyebrow,
    bodyClass: 'debt-main',
    disclaimer: locale.disclaimer,
    body: `<div class="slide-head">
        <h1>${g.slide3TitleHtml}</h1>
        <p>${g.slide3Sub}</p>
      </div>
      <div class="content-grid">
        <div class="visual debt-visual">
          ${appWindow({
            title: c.winDebt,
            img: url(screens.debtPanel),
            overlay: [
              ring(debtSegment, debtDims, {pad: 3, num: '1'}),
              ring(meta.debt.debtFree, debtDims, {pad: 5, num: '2', tone: '#7AD692'}),
              ring(meta.debt.avalancheSaves, debtDims, {pad: 4, num: '3', tone: '#FFC05A'}),
            ].join(''),
          })}
        </div>
        <aside class="side">
          <div class="toggle-pill"><b>${g.slide3ToggleA}</b><span>vs</span><b>${g.slide3ToggleB}</b></div>
          ${g.slide3Cards.map((card) => sideCard(card)).join('')}
          <div class="kicker-row"><span class="pill">${g.slide3Pills[0]}</span><span class="pill amber">${g.slide3Pills[1]}</span></div>
        </aside>
      </div>`,
  });

  const importDims = {width: meta.import.width, height: meta.import.height};
  const slide4 = shell({
    index: 4,
    eyebrow: g.slide4Eyebrow,
    bodyClass: 'import-main',
    disclaimer: locale.disclaimer,
    body: `<div class="slide-head">
        <h1>${g.slide4TitleHtml}</h1>
        <p>${g.slide4Sub}</p>
      </div>
      <div class="content-grid import-grid">
        <div class="visual import-visual">
          ${appWindow({
            title: c.winImport,
            img: url(screens.importPanel),
            overlay: ring(meta.import.redactedUnion, importDims, {pad: 5, num: '1'}),
          })}
        </div>
        <aside class="side">
          ${g.slide4Cards.map((card) => sideCard(card)).join('')}
          <div class="kicker-row"><span class="pill">${g.slide4Pills[0]}</span><span class="pill coral">${g.slide4Pills[1]}</span></div>
        </aside>
      </div>`,
  });

  const promptText = meta.tutor.firstPromptText;
  const highlightedPrompt = promptText.replace(
    locale.promptHighlight,
    `<span class="hl">${locale.promptHighlight}</span>`,
  );
  const slide5 = shell({
    index: 5,
    eyebrow: g.slide5Eyebrow,
    bodyClass: 'tutor-main',
    disclaimer: locale.disclaimer,
    body: `<div class="slide-head">
        <h1>${g.slide5TitleHtml}</h1>
        <p>${g.slide5Sub}</p>
      </div>
      <div class="tutor-notes-grid">
        <div class="tutor-col">
          <div class="tutor-shot">
            <div class="win-bar">
              <span class="win-dots"><i></i><i></i><i></i></span>
              <span class="win-title">${g.slide5Win}</span>
            </div>
            <div class="shot-crop">
              <img src="${url(screens.tutorDrawerPanel)}" alt="">
            </div>
          </div>
          <p class="tutor-caption">${g.slide5Caption}</p>
        </div>
        <div class="notes-col">
          <div class="quote-card">
            <div class="quote-label">${g.slide5QuoteLabel}</div>
            <div class="quote-text">${highlightedPrompt}</div>
          </div>
          <div class="notes-row">
            <div class="notes-shot">
              <img src="${url(screens.notesDialog)}" alt="">
            </div>
            <div class="notes-chips">
              ${g.slide5MiniCards
                .map((card) => `<div class="mini-card"><b>${card.b}</b><span>${card.span}</span></div>`)
                .join('')}
            </div>
          </div>
        </div>
      </div>`,
  });

  const privacyDims = {width: meta.privacy.width, height: meta.privacy.height};
  const slide6 = shell({
    index: 6,
    eyebrow: g.slide6Eyebrow,
    bodyClass: 'privacy-main',
    disclaimer: locale.disclaimer,
    body: `<div class="slide-head">
        <h1>${g.slide6TitleHtml}</h1>
        <p>${g.slide6Sub}</p>
      </div>
      <div class="content-grid">
        <div class="visual privacy-visual">
          ${appWindow({
            title: c.winPrivacy,
            img: url(screens.privacy),
            overlay: ring(meta.privacy.localOnlyRow, privacyDims, {pad: 5, num: '1'}),
          })}
        </div>
        <aside class="side">
          ${g.slide6Cards.map((card) => sideCard(card)).join('')}
          <div class="kicker-row"><span class="pill">${g.slide6Pills[0]}</span><span class="pill amber">${g.slide6Pills[1]}</span><span class="pill">${g.slide6Pills[2]}</span></div>
        </aside>
      </div>`,
  });

  const slides = [slide1, slide2, slide3, slide4, slide5, slide6];
  return `<!doctype html><html lang="${locale.htmlLang}"><head><meta charset="utf-8"><style>${loadFontCss()}${CSS}</style></head><body>${slides.join('')}</body></html>`;
}

export async function renderGallery({browser, screens, meta, outDir, lang = 'en', log}) {
  const html = buildGalleryHtml({screens, meta, lang});
  const page = await browser.newPage({
    viewport: {width: GALLERY_WIDTH, height: GALLERY_HEIGHT},
    deviceScaleFactor: 1,
  });
  try {
    await page.setContent(html, {waitUntil: 'load'});
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(async () => {
      await Promise.all(
        [...document.images].map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((resolve) => {
                img.addEventListener('load', resolve, {once: true});
                img.addEventListener('error', resolve, {once: true});
              }),
        ),
      );
    });
    await page.waitForTimeout(200);
    const files = [
      '01-hero-launcher.png',
      '02-pay-cycles-overview.png',
      '03-debt-simulator.png',
      '04-activity-import.png',
      '05-tutor-and-notes.png',
      '06-privacy-vault.png',
    ];
    const elements = page.locator('.slide');
    const count = await elements.count();
    if (count !== files.length) {
      throw new Error(`Expected ${files.length} gallery slides, found ${count}`);
    }
    const outFiles = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = path.join(outDir, files[i]);
      await elements.nth(i).screenshot({path: file, type: 'png'});
      outFiles.push(file);
    }
    log(`Rendered ${outFiles.length} gallery slides (${lang}) at ${GALLERY_WIDTH}x${GALLERY_HEIGHT}.`);
    return outFiles;
  } finally {
    await page.close();
  }
}
