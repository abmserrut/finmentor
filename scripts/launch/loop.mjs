import {
  LOOP_DURATION,
  getLocale,
  imageDataUrl,
  markSvg,
} from './config.mjs';

function pctPosition(box, dims, pad = 0) {
  if (!box) return '';
  const left = ((box.x - pad) / dims.width) * 100;
  const top = ((box.y - pad) / dims.height) * 100;
  const width = ((box.width + pad * 2) / dims.width) * 100;
  const height = ((box.height + pad * 2) / dims.height) * 100;
  return `left:${left.toFixed(3)}%;top:${top.toFixed(3)}%;width:${width.toFixed(3)}%;height:${height.toFixed(3)}%;`;
}

function ringEl(id, box, dims, {pad = 5, tone = '#56D4C3', extraStyle = ''} = {}) {
  if (!box) return '';
  return `<div class="l-ring" id="${id}" style="${pctPosition(box, dims, pad)}border-color:${tone};--ring:${tone};${extraStyle}"></div>`;
}

function winBar(title) {
  return `<div class="l-win-bar"><span class="l-win-dots"><i></i><i></i><i></i></span><span class="l-win-title">${title}</span></div>`;
}

const LOOP_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1280px;height:720px;overflow:hidden;background:#0B2024}
body{font-family:"FM-sans","DM Sans",sans-serif;color:#F6F8F2;-webkit-font-smoothing:antialiased}
#loop-stage{position:relative;width:1280px;height:720px;overflow:hidden;background:#102328}
.l-bg{position:absolute;inset:0;background:
 radial-gradient(50% 48% at 100% 0%, rgba(86,212,195,.22), transparent 66%),
 radial-gradient(42% 42% at 0% 100%, rgba(255,192,90,.14), transparent 66%),
 radial-gradient(38% 38% at 94% 94%, rgba(255,129,118,.11), transparent 66%),
 radial-gradient(32% 32% at 6% 8%, rgba(122,214,146,.11), transparent 70%)}
.l-top{position:absolute;left:0;top:0;height:4px;width:100%;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);z-index:30}
#l-world{position:absolute;inset:0;opacity:1}
.l-lockup{position:absolute;left:56px;top:28px;display:flex;align-items:center;gap:9px;font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:25px;font-weight:700;letter-spacing:-.025em;line-height:1;z-index:20}
.l-tagline{position:absolute;right:56px;top:31px;font-family:"FM-mono",monospace;font-size:10.5px;letter-spacing:.15em;text-transform:uppercase;color:rgba(178,198,200,.78);z-index:20}
#l-progress{position:absolute;left:56px;right:56px;top:74px;height:3px;border-radius:999px;background:rgba(64,96,104,.4);overflow:hidden;z-index:20}
#l-progress-fill{height:100%;width:0%;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);border-radius:999px}
#l-main{position:absolute;left:56px;right:56px;top:92px;height:592px;z-index:10}
.l-scene{position:absolute;inset:0;opacity:0;visibility:hidden}
.eyebrow{font-family:"FM-mono",monospace;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#56D4C3}
.grad{background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.feature{display:grid;grid-template-columns:784px 356px;gap:28px;height:100%;align-items:center}
.feature.launcher-layout{grid-template-columns:712px 428px}
.l-window{position:relative;border-radius:18px;border:1px solid rgba(64,96,104,.78);background:#0F2529;box-shadow:0 28px 80px -34px rgba(0,0,0,.95),0 0 0 1px rgba(11,32,36,.85);overflow:hidden;align-self:center}
.l-win-bar{height:36px;display:flex;align-items:center;gap:10px;padding:0 15px;border-bottom:1px solid rgba(64,96,104,.45);background:rgba(23,52,58,.92)}
.l-win-dots{display:flex;gap:5px}
.l-win-dots i{display:block;width:8px;height:8px;border-radius:50%;background:#406068}
.l-win-dots i:nth-child(1){background:#FF8176}.l-win-dots i:nth-child(2){background:#FFC05A}.l-win-dots i:nth-child(3){background:#7AD692}
.l-win-title{font-family:"FM-mono",monospace;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:rgba(178,198,200,.86)}
.l-win-body{position:relative;overflow:hidden;background:#102328;line-height:0}
.l-shot{position:relative}
.l-shot img{display:block;height:auto}
.l-layer{position:absolute;left:0;top:0}
.l-ring{position:absolute;display:block;border:2.5px solid #56D4C3;border-radius:11px;z-index:9;opacity:0;pointer-events:none;box-shadow:0 0 0 4px rgba(86,212,195,.15),0 0 26px rgba(86,212,195,.45)}
.l-panel{display:flex;flex-direction:column;justify-content:center;gap:12px;min-width:0;min-height:0;padding:0 4px}
.l-panel h2{font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:34px;line-height:1.06;letter-spacing:-.03em;font-weight:700;text-wrap:balance}
.l-panel .lead{font-size:16px;line-height:1.45;color:#B2C6C8}
.l-card{border:1px solid rgba(64,96,104,.62);background:rgba(23,52,58,.72);border-radius:15px;padding:11px 14px;opacity:.58}
.l-card .l-label{font-family:"FM-mono",monospace;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:#56D4C3}
.l-card h3{font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:17px;font-weight:650;letter-spacing:-.018em;line-height:1.16;margin-top:3px}
.l-card p{font-size:13px;line-height:1.42;color:#B2C6C8;margin-top:3px}
.l-card b{color:#F6F8F2;font-weight:650}
.l-card.l-small{padding:9px 12px}
.l-card.l-small h3{font-size:15.5px;margin-top:2px}
.l-card.l-small p{font-size:12.2px;margin-top:2px}
.l-chips{display:flex;flex-wrap:wrap;gap:7px}
.l-chip{font-family:"FM-mono",monospace;font-size:10px;letter-spacing:.01em;border:1px solid rgba(86,212,195,.34);background:rgba(86,212,195,.09);color:#9BE6DC;padding:5px 9px;border-radius:999px;white-space:nowrap}
.l-chip.mint{border-color:rgba(122,214,146,.35);background:rgba(122,214,146,.09);color:#A6E6B6}
.l-chip.amber{border-color:rgba(255,192,90,.35);background:rgba(255,192,90,.09);color:#FFD58B}
.l-chip.coral{border-color:rgba(255,129,118,.35);background:rgba(255,129,118,.09);color:#FFB0A9}

/* Hook: crisp branded hero lockup + live app window immediately visible on frame 0 */
.l-hook-grid{width:100%;height:100%;display:grid;grid-template-columns:488px 644px;gap:36px;align-items:center}
.l-hook-left{display:flex;flex-direction:column;align-items:flex-start;text-align:left;min-width:0}
.hook-mark{position:relative;width:72px;height:72px;display:grid;place-items:center;margin-bottom:14px}
.hook-halo{position:absolute;inset:-22px;border-radius:50%;background:radial-gradient(circle,rgba(86,212,195,.30),rgba(86,212,195,0) 68%)}
.l-hook-left h1{font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:50px;line-height:1.03;letter-spacing:-.038em;font-weight:700;margin-top:10px;text-wrap:balance}
.l-hook-left .lead{font-size:17px;line-height:1.45;color:#C4D5D7;margin-top:14px;max-width:440px}
.l-hook-left .l-chips{margin-top:18px;justify-content:flex-start}
.l-hook-left .l-chip{font-size:10.5px;padding:6px 11px}
.l-hook-right{position:relative;width:644px}
.l-hook-badge{position:absolute;right:16px;bottom:-14px;z-index:12;display:flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;background:rgba(11,32,36,.96);border:1px solid rgba(86,212,195,.55);font-family:"FM-mono",monospace;font-size:10px;letter-spacing:.03em;color:#B4EFE7;box-shadow:0 12px 26px rgba(0,0,0,.55)}
.l-hook-badge i{display:block;width:7px;height:7px;border-radius:50%;background:#56D4C3}

/* Launcher */
.callout{display:flex;align-items:center;gap:11px;border:1px solid rgba(64,96,104,.65);background:rgba(23,52,58,.72);border-radius:14px;padding:10px 12px;opacity:.6}
.callout-icon{flex:0 0 auto;width:34px;height:34px;border-radius:10px;background:rgba(86,212,195,.14);border:1px solid rgba(86,212,195,.35);color:#56D4C3;display:grid;place-items:center;font-size:18px;font-weight:700}
.callout h3{font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:16px;font-weight:650;letter-spacing:-.015em}
.callout p{font-size:12px;color:#B2C6C8;margin-top:2px}
.prof-list{display:flex;flex-direction:column;gap:5px}
.prof-row{display:flex;align-items:center;gap:9px;border:1px solid rgba(64,96,104,.42);background:rgba(23,52,58,.45);border-radius:11px;padding:6px 10px;opacity:.58}
.prof-idx{font-family:"FM-mono",monospace;font-size:9.5px;color:#56D4C3;width:18px;flex:0 0 auto}
.prof-name{font-size:13.5px;font-weight:650;letter-spacing:-.01em;min-width:112px;white-space:nowrap}
.prof-detail{font-size:11.5px;color:#B2C6C8;white-space:nowrap}

/* Overview */
.l-panel h2.compact{font-size:30px}
.l-cards{display:flex;flex-direction:column;gap:8px}

/* Debt */
.metric-grid{display:flex;flex-direction:column;gap:8px}
.metric-card{border:1px solid rgba(64,96,104,.6);background:rgba(23,52,58,.75);border-radius:14px;padding:10px 13px;opacity:.62}
.metric-label{font-family:"FM-mono",monospace;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:#56D4C3}
.metric-value{font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:30px;font-weight:700;letter-spacing:-.03em;line-height:1.05;margin-top:2px}
.metric-value.coral{color:#FF8176}.metric-value.teal{color:#56D4C3}.metric-value.amber{color:#FFC05A}
.metric-sub{font-size:12px;color:#B2C6C8;margin-top:2px}
.l-note{font-size:12px;line-height:1.4;color:rgba(178,198,200,.78)}

/* Tutor */
.quote-card{border:1px solid rgba(86,212,195,.4);background:linear-gradient(135deg,rgba(86,212,195,.10),rgba(23,52,58,.86));border-radius:15px;padding:11px 13px;box-shadow:0 0 28px rgba(86,212,195,.12)}
.quote-label{font-family:"FM-mono",monospace;font-size:9.5px;letter-spacing:.11em;text-transform:uppercase;color:#56D4C3}
.quote-text{font-size:14px;line-height:1.42;color:#EDF4F1;margin-top:5px}
.quote-text .hl{color:#56D4C3;font-weight:700;background:rgba(86,212,195,.10);padding:1px 4px;border-radius:5px}
.l-bullets{list-style:none;display:flex;flex-direction:column;gap:7px}
.l-bullets li{font-size:13.5px;line-height:1.4;color:#B2C6C8;padding-left:14px;position:relative}
.l-bullets li:before{content:"";position:absolute;left:0;top:6px;width:6px;height:6px;border-radius:50%;background:#56D4C3}
.l-bullets b{color:#F6F8F2;font-weight:650}

/* Outro */
.l-outro{position:relative;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.outro-mark{position:relative;width:122px;height:122px;display:grid;place-items:center}
.outro-halo{position:absolute;inset:-34px;border-radius:50%;background:radial-gradient(circle,rgba(86,212,195,.22),rgba(86,212,195,0) 68%)}
.l-outro .eyebrow{margin-top:5px}
.l-outro h1{font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:48px;line-height:1.03;letter-spacing:-.036em;font-weight:700;margin-top:8px;max-width:980px}
.l-outro .lead{font-size:17px;color:#B2C6C8;margin-top:9px}
.outro-facts{display:flex;gap:10px;margin-top:19px}
.outro-fact{min-width:158px;border:1px solid rgba(64,96,104,.62);background:rgba(23,52,58,.76);border-radius:13px;padding:10px 13px;text-align:left}
.outro-fact b{display:block;font-family:"FM-mono",monospace;font-size:14px;font-weight:600;letter-spacing:-.02em;color:#56D4C3}
.outro-fact span{display:block;font-size:11px;color:#B2C6C8;margin-top:2px}
.outro-cta{display:inline-flex;align-items:center;justify-content:center;padding:10px 26px;border-radius:999px;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 100%);color:#0B2024;font-size:16px;font-weight:700;margin-top:19px;opacity:0}
.outro-disclaimer{font-size:12.5px;color:rgba(178,198,200,.82);margin-top:13px;opacity:0;max-width:800px;text-align:center}

.l-foot{position:absolute;left:56px;right:56px;bottom:12px;display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:rgba(178,198,200,.66);z-index:20}
.l-foot .mono{font-family:"FM-mono",monospace;font-size:10px;letter-spacing:.09em;color:rgba(86,212,195,.75)}
`;

export function buildLoopHtml({screens, meta, fontCss, lang = 'en'}) {
  const locale = getLocale(lang);
  const c = locale.copy;
  const url = (file) => imageDataUrl(file);
  const overviewDims = {width: 1440, height: 900};
  const launcherDims = {
    width: meta.launcher.width || 1440,
    height: meta.launcher.height || 1218,
  };
  const importDims = {width: meta.import.width, height: meta.import.height};
  const debtDims = {width: meta.debt.width, height: meta.debt.height};
  const promptRaw = meta.tutor.firstPromptText;
  const highlightedPrompt = promptRaw.replace(
    locale.promptHighlight,
    `<span class="hl">${locale.promptHighlight}</span>`,
  );

  const launcherRings = [
    ringEl('l2-ring-guided', meta.launcher.guided, launcherDims, {pad: 5}),
    ...meta.launcher.cards.map((card, index) =>
      ringEl(`l2-ring-${index}`, card, launcherDims, {pad: 5}),
    ),
  ].join('');

  const profileRows = locale.profiles
    .map(
      (profile, index) => `<div class="prof-row" id="l2-prof-${index}">
      <span class="prof-idx">${String(index + 1).padStart(2, '0')}</span>
      <span class="prof-name">${profile.name}</span>
      <span class="prof-detail">${profile.detail}</span>
    </div>`,
    )
    .join('');

  const overviewCards = c.s3LoopCards
    .map(
      (card, index) => `<div class="l-card l-small" id="l3-card-${index}">
        <p class="l-label">${card.label}</p>
        <h3>${card.title}</h3>
        <p>${card.text}</p>
      </div>`,
    )
    .join('');

  const importCards = c.s4LoopCards
    .map(
      (card, index) => `<div class="l-card l-small" id="l4-card-${index}">
        <p class="l-label">${card.label}</p>
        <h3>${card.title}</h3>
        <p>${card.text}</p>
      </div>`,
    )
    .join('');

  const s1LoopChips = c.s1LoopChips
    .map((chip, i) => {
      const cls = i === 1 ? 'l-chip mint' : i === 2 ? 'l-chip amber' : i === 3 ? 'l-chip coral' : 'l-chip';
      return `<span class="${cls}">${chip}</span>`;
    })
    .join('');

  const s4LoopChips = c.s4LoopChips
    .map((chip, i) => `<span class="${i === 1 ? 'l-chip coral' : 'l-chip'}">${chip}</span>`)
    .join('');

  const s6Bullets = c.s6LoopBullets.map((line) => `<li>${line}</li>`).join('');

  const s7LoopChips = c.s7LoopChips
    .map((chip, i) => `<span class="${i === 1 ? 'l-chip mint' : 'l-chip'}">${chip}</span>`)
    .join('');

  const outroFacts = c.s9Facts
    .map((fact) => `<div class="outro-fact"><b>${fact.b}</b><span>${fact.span}</span></div>`)
    .join('');

  const timelineJson = JSON.stringify({
    duration: LOOP_DURATION,
    captions: locale.loopCaptions,
    strategyAvalanche: c.s5StrategyAvalanche,
    strategySnowball: c.s5StrategySnowball,
    scenes: [
      {id: 'hook', start: 0, end: 2.8},
      {id: 'launcher', start: 2.8, end: 5.6},
      {id: 'overview', start: 5.6, end: 8.6},
      {id: 'import', start: 8.6, end: 11.0},
      {id: 'debt', start: 11.0, end: 13.4},
      {id: 'tutor', start: 13.4, end: 15.0},
      {id: 'privacy', start: 15.0, end: 16.6},
      {id: 'outro', start: 16.6, end: 20.0},
    ],
  }).replace(/</g, '\\u003c');

  const body = `
  <div id="loop-stage">
    <div class="l-bg"></div>
    <div class="l-top"></div>
    <div id="l-world">
      <div class="l-lockup">${markSvg(26)}<span>FinMentor</span></div>
      <div class="l-tagline">${c.brandTagline}</div>
      <div id="l-progress"><div id="l-progress-fill"></div></div>
      <main id="l-main">
        <section class="l-scene" data-index="0" style="opacity:1;visibility:visible">
          <div class="l-hook-grid">
            <div class="l-hook-left">
              <div class="hook-mark" id="l1-mark">
                <div class="hook-halo" id="l1-halo"></div>
                ${markSvg(64)}
              </div>
              <p class="eyebrow" id="l1-eyebrow">${c.s1Eyebrow}</p>
              <h1 id="l1-title">${c.s1TitleHtml}</h1>
              <p class="lead" id="l1-lead">${c.s1Lead}</p>
              <div class="l-chips" id="l1-chips">${s1LoopChips}</div>
            </div>
            <div class="l-hook-right" id="l1-preview">
              <div class="l-window" style="width:644px">
                ${winBar(c.winLauncher)}
                <div class="l-win-body" style="height:504px">
                  <div class="l-shot" style="width:644px">
                    <img src="${url(screens.launcherFull)}" style="width:644px" alt="">
                    ${ringEl('l1-ring-guided', meta.launcher.guided, launcherDims, {pad: 4, extraStyle: 'opacity:0.95'})}
                  </div>
                </div>
              </div>
              <div class="l-hook-badge"><i></i>${c.poster.badge}</div>
            </div>
          </div>
        </section>

        <section class="l-scene" data-index="1">
          <div class="feature launcher-layout">
            <div class="l-window" style="width:712px">
              ${winBar(c.winLauncher)}
              <div class="l-win-body" style="height:554px">
                <div class="l-shot" id="l2-shot" style="width:712px">
                  <img src="${url(screens.launcherFull)}" style="width:712px" alt="">
                  ${launcherRings}
                </div>
              </div>
            </div>
            <aside class="l-panel">
              <p class="eyebrow">${c.s2Eyebrow}</p>
              <h2>${c.s2Heading}</h2>
              <p class="lead">${c.s2Lead}</p>
              <div class="callout" id="l2-guided-card">
                <div class="callout-icon">→</div>
                <div>
                  <h3>${c.s2GuidedTitle}</h3>
                  <p>${c.s2GuidedDesc}</p>
                </div>
              </div>
              <div class="prof-list">${profileRows}</div>
            </aside>
          </div>
        </section>

        <section class="l-scene" data-index="2">
          <div class="feature">
            <div class="l-window" style="width:784px">
              ${winBar(c.winOverview)}
              <div class="l-win-body" style="height:490px">
                <div class="l-layer" id="l3-top" style="width:784px">
                  <img src="${url(screens.overviewTop)}" style="width:784px" alt="">
                  ${ringEl('l3-ring-cycle', meta.overview.cycleSelect, overviewDims, {pad: 4})}
                  ${ringEl('l3-ring-envelopes', meta.overview.envelopeSection, overviewDims, {pad: 4})}
                  ${ringEl('l3-ring-goals', meta.overview.goalsSection, overviewDims, {pad: 4, tone: '#FFC05A'})}
                </div>
                <div class="l-layer" id="l3-commute" style="width:784px;opacity:0">
                  <img src="${url(screens.overviewCommute)}" style="width:784px" alt="">
                  ${ringEl('l3-ring-commute', meta.overview.commuteRow, overviewDims, {pad: 5, tone: '#7AD692'})}
                </div>
              </div>
            </div>
            <aside class="l-panel">
              <p class="eyebrow">${c.s3Eyebrow}</p>
              <h2 class="compact">${c.s3HeadingCompact}</h2>
              <div class="l-cards">${overviewCards}</div>
            </aside>
          </div>
        </section>

        <section class="l-scene" data-index="3">
          <div class="feature">
            <div class="l-window" style="width:784px">
              ${winBar(c.winImport)}
              <div class="l-win-body" style="height:529px">
                <div class="l-shot" style="width:784px">
                  <img src="${url(screens.importPanel)}" style="width:784px" alt="">
                  ${ringEl('l4-ring-redacted', meta.import.redactedUnion, importDims, {pad: 4})}
                </div>
              </div>
            </div>
            <aside class="l-panel">
              <p class="eyebrow">${c.s4Eyebrow}</p>
              <h2 class="compact">${c.s4HeadingCompact}</h2>
              <div class="l-cards">${importCards}</div>
              <div class="l-chips">${s4LoopChips}</div>
            </aside>
          </div>
        </section>

        <section class="l-scene" data-index="4">
          <div class="feature">
            <div class="l-window" style="width:784px">
              ${winBar(c.winDebt)}
              <div class="l-win-body" style="height:495px">
                <div class="l-layer" id="l5-avalanche" style="width:784px">
                  <img src="${url(screens.debtPanel)}" style="width:784px" alt="">
                  ${ringEl('l5-ring-avalanche', meta.debt.avalancheBtn, debtDims, {pad: 3})}
                  ${ringEl('l5-ring-saves', meta.debt.avalancheSaves, debtDims, {pad: 4, tone: '#FFC05A'})}
                  ${ringEl('l5-ring-free', meta.debt.debtFree, debtDims, {pad: 5, tone: '#7AD692'})}
                </div>
                <div class="l-layer" id="l5-snowball" style="width:784px;opacity:0">
                  <img src="${url(screens.debtPanelSnowball)}" style="width:784px" alt="">
                  ${ringEl('l5-ring-snowball', meta.debt.snowballBtn, debtDims, {pad: 3})}
                </div>
              </div>
            </div>
            <aside class="l-panel">
              <p class="eyebrow">${c.s5Eyebrow}</p>
              <h2 class="compact">${c.s5HeadingCompact}</h2>
              <div class="metric-grid">
                <div class="metric-card" id="l5-card-0">
                  <p class="metric-label">${c.s5MinLabel}</p>
                  <p class="metric-value coral">$1,955</p>
                  <p class="metric-sub">${c.s5MinSub}</p>
                </div>
                <div class="metric-card" id="l5-card-1">
                  <p class="metric-label">${c.s5ExtraLabel}</p>
                  <p class="metric-value teal" id="l5-save-value">$1,308</p>
                  <p class="metric-sub">${c.s5SaveSubPrefix}<span id="l5-save-strategy">${c.s5StrategyAvalanche}</span>${c.s5SaveSubSuffix}</p>
                </div>
                <div class="metric-card" id="l5-card-2">
                  <p class="metric-label">${c.s5GapLabel}</p>
                  <p class="metric-value amber">$17.51</p>
                  <p class="metric-sub">${c.s5LoopGapSub}</p>
                </div>
              </div>
              <p class="l-note">${c.s5LoopNote}</p>
            </aside>
          </div>
        </section>

        <section class="l-scene" data-index="5">
          <div class="feature">
            <div class="l-window" style="width:784px">
              ${winBar(c.winTutor)}
              <div class="l-win-body" style="height:490px">
                <div class="l-shot" style="width:784px">
                  <img src="${url(screens.tutorDrawer)}" style="width:784px" alt="">
                  ${ringEl('l6-ring-prompts', meta.tutor.promptsBox, overviewDims, {pad: 6})}
                </div>
              </div>
            </div>
            <aside class="l-panel">
              <p class="eyebrow">${c.s6Eyebrow}</p>
              <h2 class="compact">${c.s6Heading}</h2>
              <div class="quote-card" id="l6-quote">
                <p class="quote-label">${c.s6QuoteLabel}</p>
                <p class="quote-text">${highlightedPrompt}</p>
              </div>
              <ul class="l-bullets">${s6Bullets}</ul>
            </aside>
          </div>
        </section>

        <section class="l-scene" data-index="6">
          <div class="feature">
            <div class="l-window" style="width:784px">
              ${winBar(c.winPrivacy)}
              <div class="l-win-body" style="height:490px">
                <div class="l-shot" style="width:784px">
                  <img src="${url(screens.privacy)}" style="width:784px" alt="">
                  ${ringEl('l7-ring-local', meta.privacy.localOnlyRow, overviewDims, {pad: 6})}
                </div>
              </div>
            </div>
            <aside class="l-panel">
              <p class="eyebrow">${c.s7Eyebrow}</p>
              <h2 class="compact">${c.s7Heading}</h2>
              <div class="l-card" id="l7-card-0">
                <p class="l-label">${c.s7Cards[0].label}</p>
                <h3>${c.s7LoopCard0Title}</h3>
                <p>${c.s7LoopCard0Text}</p>
              </div>
              <div class="l-card l-small" id="l7-card-1">
                <p class="l-label">${c.s7Cards[1].label}</p>
                <p>${c.s7LoopCard1Text}</p>
              </div>
              <div class="l-chips">${s7LoopChips}</div>
            </aside>
          </div>
        </section>

        <section class="l-scene" data-index="7">
          <div class="l-outro">
            <div class="outro-mark" id="l8-mark">
              <div class="outro-halo" id="l8-halo"></div>
              ${markSvg(114)}
            </div>
            <p class="eyebrow" id="l8-eyebrow">FinMentor</p>
            <h1 id="l8-title">${c.s9TitleHtml}</h1>
            <p class="lead" id="l8-lead">${c.s9Sub}</p>
            <div class="outro-facts" id="l8-facts">${outroFacts}</div>
            <div class="outro-cta" id="l8-cta">${c.s9Cta}</div>
            <p class="outro-disclaimer" id="l8-disclaimer">${locale.disclaimer}</p>
          </div>
        </section>
      </main>
      <footer class="l-foot">
        <span>${c.loopFooterLeft}</span>
        <span class="mono">${c.loopFooterRight}</span>
      </footer>
    </div>
  </div>`;

  const script = `
(function(){
  const DATA = ${timelineJson};
  const $ = (id) => document.getElementById(id);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const ramp = (t, start, end) => { if (end <= start) return t >= end ? 1 : 0; return smooth((t - start) / (end - start)); };
  const env = (t, start, end, fade = 0.12) => Math.min(ramp(t, start - fade, start), 1 - ramp(t, end, end + fade));
  const setOpacity = (el, v) => { if (el) el.style.opacity = clamp01(v).toFixed(3); };
  const setCard = (el, active, tone) => {
    if (!el) return;
    const c = tone || '86,212,195';
    el.style.opacity = (0.58 + 0.42 * active).toFixed(3);
    el.style.borderColor = 'rgba(' + c + ',' + (0.28 + 0.55 * active).toFixed(3) + ')';
    el.style.background = 'rgba(23,52,58,' + (0.72 + 0.22 * active).toFixed(3) + ')';
    el.style.boxShadow = '0 0 ' + (24 * active).toFixed(1) + 'px rgba(' + c + ',' + (0.2 * active).toFixed(3) + ')';
    el.style.transform = 'translateX(' + (7 * active).toFixed(2) + 'px)';
  };
  const pulseRing = (el, active, t) => {
    if (!el) return;
    el.style.opacity = clamp01(active).toFixed(3);
    const scale = 1 + 0.009 * Math.sin(t * 5.2);
    el.style.transform = 'scale(' + scale.toFixed(4) + ')';
  };

  const scenes = [...document.querySelectorAll('.l-scene')];
  const world = $('l-world');
  const progressFill = $('l-progress-fill');
  let lastStrategy = '';

  // Frame 0 is fully crisp and branded right away; gentle pulse and float start immediately.
  function updateHook(local) {
    const halo = $('l1-halo');
    halo.style.opacity = (0.68 + 0.26 * Math.sin(local * 2.4)).toFixed(3);
    const markEl = $('l1-mark');
    markEl.style.opacity = '1';
    markEl.style.transform = 'scale(' + (1 + 0.03 * Math.sin(local * 2.2)).toFixed(4) + ')';
    setOpacity($('l1-eyebrow'), 1);
    setOpacity($('l1-title'), 1);
    setOpacity($('l1-lead'), 1);
    setOpacity($('l1-chips'), 1);
    const preview = $('l1-preview');
    preview.style.transform = 'translateY(' + (Math.sin(local * 1.9) * 3.5).toFixed(2) + 'px)';
    pulseRing($('l1-ring-guided'), 0.85 + 0.15 * Math.sin(local * 4.5), local);
  }

  function updateLauncher(local) {
    const guided = env(local, 0.18, 0.82, 0.14);
    pulseRing($('l2-ring-guided'), guided, local);
    const gc = $('l2-guided-card');
    gc.style.opacity = (0.6 + 0.4 * guided).toFixed(3);
    gc.style.borderColor = 'rgba(86,212,195,' + (0.3 + 0.55 * guided).toFixed(3) + ')';
    gc.style.boxShadow = '0 0 ' + (24 * guided).toFixed(1) + 'px rgba(86,212,195,0.2)';
    gc.style.transform = 'translateX(' + (6 * guided).toFixed(2) + 'px)';
    for (let i = 0; i < 6; i++) {
      const start = 0.82 + i * 0.26;
      const active = env(local, start, start + 0.26, 0.08);
      pulseRing($('l2-ring-' + i), active, local);
      const row = $('l2-prof-' + i);
      row.style.opacity = (0.58 + 0.42 * active).toFixed(3);
      row.style.borderColor = 'rgba(86,212,195,' + (0.18 + 0.6 * active).toFixed(3) + ')';
      row.style.background = 'rgba(23,52,58,' + (0.45 + 0.45 * active).toFixed(3) + ')';
      row.style.transform = 'translateX(' + (6 * active).toFixed(2) + 'px)';
    }
  }

  function updateOverview(local) {
    const cycle = env(local, 0.16, 0.82, 0.12);
    const envelopes = env(local, 0.86, 1.42, 0.12);
    const goals = env(local, 1.46, 2.0, 0.12);
    const commute = env(local, 2.08, 3.4, 0.14);
    const swapped = ramp(local, 2.02, 2.22);
    $('l3-top').style.opacity = (1 - swapped).toFixed(3);
    $('l3-commute').style.opacity = swapped.toFixed(3);
    pulseRing($('l3-ring-cycle'), cycle * (1 - swapped), local);
    pulseRing($('l3-ring-envelopes'), envelopes * (1 - swapped), local);
    pulseRing($('l3-ring-goals'), goals * (1 - swapped), local);
    pulseRing($('l3-ring-commute'), swapped * (0.86 + 0.14 * Math.sin(local * 4.4)), local);
    const states = [cycle, envelopes, goals, commute];
    for (let i = 0; i < 4; i++) {
      const tone = i === 2 ? '255,192,90' : i === 3 ? '122,214,146' : '86,212,195';
      setCard($('l3-card-' + i), states[i], tone);
    }
  }

  function updateImport(local) {
    const redacted = ramp(local, 0.55, 0.9);
    pulseRing($('l4-ring-redacted'), redacted, local);
    const states = [
      env(local, 0.12, 0.74, 0.12),
      env(local, 0.78, 1.62, 0.12),
      env(local, 1.66, 2.8, 0.14),
    ];
    for (let i = 0; i < 3; i++) {
      setCard($('l4-card-' + i), states[i], i === 1 ? '255,129,118' : '86,212,195');
    }
  }

  function updateDebt(local) {
    const snow = ramp(local, 1.02, 1.16) * (1 - ramp(local, 1.62, 1.76));
    $('l5-avalanche').style.opacity = (1 - snow).toFixed(3);
    $('l5-snowball').style.opacity = snow.toFixed(3);
    pulseRing($('l5-ring-avalanche'), (1 - snow) * ramp(local, 0.04, 0.3), local);
    pulseRing($('l5-ring-snowball'), snow, local);
    pulseRing($('l5-ring-saves'), (1 - snow) * ramp(local, 0.34, 0.64), local);
    pulseRing($('l5-ring-free'), (1 - snow) * ramp(local, 0.5, 0.82), local);
    const strategy = snow > 0.5 ? DATA.strategySnowball : DATA.strategyAvalanche;
    if (strategy !== lastStrategy) {
      lastStrategy = strategy;
      $('l5-save-value').textContent = snow > 0.5 ? '$1,291' : '$1,308';
      $('l5-save-strategy').textContent = strategy;
    }
    setCard($('l5-card-0'), env(local, 0.1, 1.1, 0.12), '255,129,118');
    setCard($('l5-card-1'), env(local, 0.25, 2.6, 0.14), '86,212,195');
    setCard($('l5-card-2'), env(local, 0.8, 2.6, 0.14), '255,192,90');
  }

  function updateTutor(local) {
    const ring = ramp(local, 0.08, 0.36);
    pulseRing($('l6-ring-prompts'), ring, local);
    const q = $('l6-quote');
    const quote = ramp(local, 0.05, 0.45);
    q.style.opacity = quote.toFixed(3);
    q.style.transform = 'translateY(' + ((1 - quote) * 14).toFixed(2) + 'px)';
  }

  function updatePrivacy(local) {
    const ring = ramp(local, 0.06, 0.34);
    pulseRing($('l7-ring-local'), ring, local);
    setCard($('l7-card-0'), env(local, 0.06, 1.4, 0.12), '86,212,195');
    setCard($('l7-card-1'), env(local, 0.2, 1.4, 0.12), '122,214,146');
  }

  function updateOutro(local) {
    const mark = ramp(local, 0.04, 0.45);
    const markEl = $('l8-mark');
    setOpacity(markEl, mark);
    markEl.style.transform = 'scale(' + (0.88 + 0.12 * mark).toFixed(4) + ')';
    const halo = $('l8-halo');
    halo.style.opacity = (0.55 + 0.25 * Math.sin(local * 2.0)).toFixed(3);
    setOpacity($('l8-eyebrow'), ramp(local, 0.12, 0.48));
    const title = ramp(local, 0.14, 0.58);
    const titleEl = $('l8-title');
    setOpacity(titleEl, title);
    titleEl.style.transform = 'translateY(' + ((1 - title) * 16).toFixed(2) + 'px)';
    setOpacity($('l8-lead'), ramp(local, 0.28, 0.68));
    setOpacity($('l8-facts'), ramp(local, 0.42, 0.88));
    const cta = ramp(local, 0.7, 1.1);
    const ctaEl = $('l8-cta');
    setOpacity(ctaEl, cta);
    ctaEl.style.transform = 'translateY(' + ((1 - cta) * 12).toFixed(2) + 'px)';
    setOpacity($('l8-disclaimer'), ramp(local, 0.86, 1.26));
  }

  const updaters = [updateHook, updateLauncher, updateOverview, updateImport, updateDebt, updateTutor, updatePrivacy, updateOutro];

  function renderAt(time) {
    const t = Math.max(0, Math.min(DATA.duration - 0.0001, time));
    // Stay crisp on frame 0 (no fade from empty canvas); subtle seamless cross-dissolve at end.
    world.style.opacity = '1';
    let active = 0;
    for (let i = 0; i < DATA.scenes.length; i++) {
      const s = DATA.scenes[i];
      const enter = i === 0 ? 1 : ramp(t, s.start - 0.12, s.start + 0.04);
      const exit = i === DATA.scenes.length - 1 ? 1 : 1 - ramp(t, s.end - 0.04, s.end + 0.12);
      const opacity = enter * exit;
      const node = scenes[i];
      node.style.opacity = opacity.toFixed(3);
      node.style.visibility = opacity > 0.002 ? 'visible' : 'hidden';
      node.style.zIndex = String(5 + i);
      if (opacity > 0.002) {
        updaters[i](t - s.start, t);
      }
      if (t >= s.start && t < s.end) active = i;
    }
    progressFill.style.width = ((t / DATA.duration) * 100).toFixed(3) + '%';
    return active;
  }

  window.renderAt = renderAt;
  window.LOOP_CAPTIONS = DATA.captions;
  renderAt(0);
})();
`;

  return {
    html: `<!doctype html><html lang="${locale.htmlLang}"><head><meta charset="utf-8"><style>${fontCss}${LOOP_CSS}</style></head><body>${body}<script>${script}</script></body></html>`,
    scenes: [
      {id: 'hook', start: 0, end: 2.8},
      {id: 'launcher', start: 2.8, end: 5.6},
      {id: 'overview', start: 5.6, end: 8.6},
      {id: 'import', start: 8.6, end: 11.0},
      {id: 'debt', start: 11.0, end: 13.4},
      {id: 'tutor', start: 13.4, end: 15.0},
      {id: 'privacy', start: 15.0, end: 16.6},
      {id: 'outro', start: 16.6, end: 20.0},
    ],
  };
}
