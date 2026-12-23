import {
  LOOP_DURATION,
  MASTER_HEIGHT,
  MASTER_WIDTH,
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

function ringDiv(id, box, dims, {pad = 4, tone = '#56D4C3', extraStyle = ''} = {}) {
  if (!box) return '';
  return `<div class="ring" id="${id}" style="${pctPosition(box, dims, pad)}border-color:${tone};${extraStyle}"></div>`;
}

function windowBar(title) {
  return `<div class="win-bar"><span class="win-dots"><i></i><i></i><i></i></span><span class="win-title">${title}</span></div>`;
}

function masterLockup() {
  return `<div class="lockup">${markSvg(34)}<span>FinMentor</span></div>`;
}

const MASTER_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${MASTER_WIDTH}px;height:${MASTER_HEIGHT}px;overflow:hidden;background:#0B2024}
body{font-family:"FM-sans","DM Sans",sans-serif;color:#F6F8F2;-webkit-font-smoothing:antialiased}
#stage{position:relative;width:${MASTER_WIDTH}px;height:${MASTER_HEIGHT}px;overflow:hidden;background:#102328}
.bg{position:absolute;inset:0;background:
 radial-gradient(50% 48% at 100% 0%, rgba(86,212,195,.22), transparent 66%),
 radial-gradient(42% 42% at 0% 100%, rgba(255,192,90,.14), transparent 66%),
 radial-gradient(36% 36% at 92% 96%, rgba(255,129,118,.12), transparent 66%),
 radial-gradient(34% 34% at 6% 10%, rgba(122,214,146,.11), transparent 70%)}
.top-gradient{position:absolute;left:0;top:0;height:5px;width:100%;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);z-index:40}
#chrome{position:absolute;left:60px;right:60px;top:30px;height:48px;display:flex;align-items:center;justify-content:space-between;z-index:30}
.lockup{display:flex;align-items:center;gap:11px;font-family:"FM-display","Bricolage Grotesque",sans-serif;font-size:31px;font-weight:700;letter-spacing:-.025em;line-height:1}
.scene-chip{display:flex;align-items:center;gap:11px;border:1px solid rgba(64,96,104,.75);background:rgba(23,52,58,.78);border-radius:999px;padding:8px 18px;font-size:16px;color:#DCE6E3}
.scene-chip b{font-family:"FM-mono",monospace;font-size:14px;letter-spacing:.09em;color:#56D4C3}
#progress-track{position:absolute;left:60px;right:60px;top:92px;height:3px;background:rgba(64,96,104,.42);border-radius:999px;z-index:30;overflow:hidden}
#progress-fill{height:100%;width:0%;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);border-radius:999px}
#stage-main{position:absolute;left:60px;right:60px;top:116px;height:780px;z-index:10}
.scene{position:absolute;inset:0;opacity:0;visibility:hidden;display:flex;min-width:0}
.eyebrow{font-family:"FM-mono",monospace;font-size:13px;letter-spacing:.17em;text-transform:uppercase;color:#56D4C3}
.grad{background:linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.two-col{display:grid;width:100%;height:100%;min-width:0}
.win-bar{height:44px;display:flex;align-items:center;gap:12px;padding:0 18px;border-bottom:1px solid rgba(64,96,104,.45);background:rgba(23,52,58,.92);flex:0 0 auto}
.win-dots{display:flex;gap:6px}
.win-dots i{display:block;width:10px;height:10px;border-radius:50%;background:#406068}
.win-dots i:nth-child(1){background:#FF8176}.win-dots i:nth-child(2){background:#FFC05A}.win-dots i:nth-child(3){background:#7AD692}
.win-title{font-family:"FM-mono",monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:rgba(178,198,200,.86)}
.app-window{position:relative;border-radius:20px;border:1px solid rgba(64,96,104,.78);background:#0F2529;box-shadow:0 34px 90px -36px rgba(0,0,0,.95),0 0 0 1px rgba(11,32,36,.85);overflow:hidden;display:flex;flex-direction:column;align-self:center}
.win-body{position:relative;overflow:hidden;background:#102328;flex:1 1 auto}
.shot-inner{position:relative}
.layer{position:absolute;top:0;left:0}
.layer img{display:block;height:auto}
.ring{position:absolute;display:block;border:3px solid #56D4C3;border-radius:13px;z-index:9;opacity:0;pointer-events:none;box-shadow:0 0 0 5px rgba(86,212,195,.16),0 0 34px rgba(86,212,195,.5);transform-origin:center}
.panel{display:flex;flex-direction:column;justify-content:center;min-width:0;min-height:0}
.panel h2{font-family:"FM-display",sans-serif;font-weight:700;letter-spacing:-.032em;line-height:1.06;margin-top:14px;text-wrap:balance}
.lead{font-size:22px;line-height:1.45;color:#B2C6C8}
.info-card{border:1px solid rgba(64,96,104,.6);background:rgba(23,52,58,.72);border-radius:18px;padding:18px 20px;opacity:.55}
.info-card .card-label{font-family:"FM-mono",monospace;font-size:11.5px;letter-spacing:.13em;text-transform:uppercase;color:#56D4C3}
.info-card h3{font-family:"FM-display",sans-serif;font-size:23px;font-weight:650;letter-spacing:-.02em;line-height:1.16;margin-top:7px}
.info-card p{font-size:17px;line-height:1.45;color:#B2C6C8;margin-top:6px}
.info-card b{color:#F6F8F2;font-weight:650}
.chip-row{display:flex;flex-wrap:wrap;gap:9px}
.chip{font-family:"FM-mono",monospace;font-size:13px;border:1px solid rgba(86,212,195,.34);background:rgba(86,212,195,.09);color:#9BE6DC;padding:7px 12px;border-radius:999px;white-space:nowrap}
.chip.mint{border-color:rgba(122,214,146,.35);background:rgba(122,214,146,.09);color:#A6E6B6}
.chip.amber{border-color:rgba(255,192,90,.35);background:rgba(255,192,90,.09);color:#FFD58B}
.chip.coral{border-color:rgba(255,129,118,.35);background:rgba(255,129,118,.09);color:#FFB0A9}

/* S1 hook - hero lockup + live app preview crisp on frame 0 */
.s1-grid{display:grid;width:100%;height:100%;grid-template-columns:820px 940px;gap:40px;align-items:center}
.s1-left{display:flex;flex-direction:column;align-items:flex-start;text-align:left;min-width:0}
.s1-mark-row{display:flex;align-items:center;gap:18px}
.s1-mark-wrap{position:relative;width:96px;height:96px;display:grid;place-items:center}
.s1-halo{position:absolute;inset:-24px;border-radius:50%;background:radial-gradient(circle,rgba(86,212,195,.30),rgba(86,212,195,0) 68%)}
.s1-title{font-family:"FM-display",sans-serif;font-size:74px;line-height:1.02;letter-spacing:-.04em;font-weight:700;margin-top:20px;text-wrap:balance}
.s1-lead{font-size:24px;line-height:1.42;color:#C4D5D7;margin-top:16px;max-width:720px}
.s1-compare{margin-top:28px;display:flex;flex-direction:column;gap:14px;width:100%;max-width:760px}
.s1-card{width:100%;border:1px solid rgba(64,96,104,.75);background:rgba(23,52,58,.86);border-radius:20px;padding:18px 24px;text-align:left;position:relative;overflow:hidden}
.s1-card.fm{border:1px solid transparent;background:linear-gradient(#133036,#133036) padding-box,linear-gradient(135deg,#56D4C3 0%,#7AD692 38%,#FFC05A 72%,#FF8176 100%) border-box;box-shadow:0 18px 48px -26px rgba(86,212,195,.55)}
.mini-kicker{font-family:"FM-mono",monospace;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#93ACAF}
.mini-kicker.accent{color:#56D4C3}
.fake-input{margin-top:10px;height:48px;border-radius:11px;border:1px solid rgba(64,96,104,.75);background:rgba(11,32,36,.65);display:flex;align-items:center;justify-content:space-between;padding:0 16px;font-size:19px;color:#B2C6C8;position:relative}
.fake-dots{letter-spacing:.12em;color:#F6F8F2;font-size:21px}
.fake-strike{position:absolute;left:18px;top:68px;height:4px;width:0%;border-radius:999px;background:#FF8176;box-shadow:0 0 14px rgba(255,129,118,.6);z-index:4}
.fake-note{font-size:14.5px;color:#9FB5B7;margin-top:9px}
.fm-start{margin-top:10px;font-size:26px;font-weight:650;letter-spacing:-.022em;font-family:"FM-display",sans-serif}
.s1-card.fm .chip-row{margin-top:12px}
.s1-preview{position:relative;width:940px}
.s1-window{width:940px;height:716px}
.s1-window .win-body{height:672px}
.s1-window img{width:100%;height:auto;display:block}
.s1-badge{position:absolute;right:20px;bottom:-18px;z-index:12;display:flex;align-items:center;gap:9px;padding:10px 18px;border-radius:999px;background:rgba(11,32,36,.96);border:1px solid rgba(86,212,195,.55);box-shadow:0 16px 36px rgba(0,0,0,.6);font-family:"FM-mono",monospace;font-size:13px;letter-spacing:.03em;color:#B4EFE7}
.s1-badge i{display:block;width:9px;height:9px;border-radius:50%;background:#56D4C3}

/* S2 launcher */
.s2-grid{grid-template-columns:1104px 664px;gap:32px;column-gap:32px}
.s2-window{width:1104px;height:780px}
.s2-window .win-body{height:736px}
.s2-panel{gap:16px;padding-left:8px}
.s2-panel h2{font-size:46px}
.s2-panel .lead{font-size:21px}
.callout{display:flex;align-items:center;gap:16px;border:1px solid rgba(64,96,104,.65);background:rgba(23,52,58,.7);border-radius:18px;padding:16px 18px;opacity:.6}
.callout-icon{flex:0 0 auto;width:44px;height:44px;border-radius:12px;background:rgba(86,212,195,.14);border:1px solid rgba(86,212,195,.35);color:#56D4C3;display:grid;place-items:center;font-size:24px;font-weight:700}
.callout h3{font-family:"FM-display",sans-serif;font-size:23px;font-weight:650;letter-spacing:-.02em}
.callout p{font-size:16px;color:#B2C6C8;margin-top:3px}
.profile-list{display:flex;flex-direction:column;gap:7px}
.prof-row{display:flex;align-items:center;gap:13px;border:1px solid rgba(64,96,104,.42);background:rgba(23,52,58,.45);border-radius:14px;padding:10px 14px;opacity:.62}
.prof-idx{font-family:"FM-mono",monospace;font-size:12px;color:#56D4C3;width:24px}
.prof-name{font-size:18px;font-weight:650;letter-spacing:-.01em;min-width:170px}
.prof-detail{font-size:15px;color:#B2C6C8}
.fine{font-size:14px;color:rgba(178,198,200,.7)}

/* S3 overview */
.s3-grid{grid-template-columns:1180px 588px;gap:32px}
.s3-window{width:1180px;height:780px}
.s3-window .win-body{height:736px}
.s3-panel{gap:12px;padding-left:10px}
.s3-panel h2{font-size:44px}
.s3-card .card-label{margin-bottom:2px}

/* S4 import */
.s4-grid{grid-template-columns:1090px 678px;gap:32px}
.s4-window{width:1090px;height:780px}
.s4-window .win-body{height:736px}
.s4-panel{gap:15px;padding-left:10px}
.s4-panel h2{font-size:46px}
.s4-panel .info-card{padding:16px 18px}
.s4-panel .info-card h3{font-size:22px}
.s4-panel .info-card p{font-size:16.5px}

/* S5 debt */
.s5-grid{grid-template-columns:1150px 618px;gap:32px}
.s5-window{width:1150px;height:780px}
.s5-window .win-body{height:736px}
.s5-panel{gap:14px;padding-left:10px}
.s5-panel h2{font-size:44px}
.metric-card{border:1px solid rgba(64,96,104,.6);background:rgba(23,52,58,.75);border-radius:18px;padding:16px 20px;opacity:.6}
.metric-label{font-family:"FM-mono",monospace;font-size:12px;letter-spacing:.13em;text-transform:uppercase;color:#56D4C3}
.metric-value{font-family:"FM-display",sans-serif;font-size:46px;font-weight:700;letter-spacing:-.035em;line-height:1.05;margin-top:4px}
.metric-value.teal{color:#56D4C3}.metric-value.coral{color:#FF8176}.metric-value.amber{color:#FFC05A}
.metric-sub{font-size:16px;color:#B2C6C8;margin-top:4px}
.s5-note{font-size:15px;line-height:1.45;color:rgba(178,198,200,.78);margin-top:2px}

/* S6 tutor */
.s6-grid{grid-template-columns:1178px 590px;gap:32px}
.s6-window{width:1178px;height:780px}
.s6-window .win-body{height:736px}
.s6-panel{gap:16px;padding-left:10px}
.s6-panel h2{font-size:44px}
.prompt-quote{border:1px solid rgba(86,212,195,.4);background:linear-gradient(135deg,rgba(86,212,195,.10),rgba(23,52,58,.86));border-radius:18px;padding:17px 19px;box-shadow:0 0 34px rgba(86,212,195,.14)}
.quote-kicker{font-family:"FM-mono",monospace;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:#56D4C3}
.quote-body{font-size:21px;line-height:1.42;color:#EDF4F1;margin-top:8px}
.quote-body .hl{color:#56D4C3;font-weight:700;background:rgba(86,212,195,.10);padding:2px 5px;border-radius:6px}
.feature-list{list-style:none;display:flex;flex-direction:column;gap:10px}
.feature-list li{font-size:17.5px;line-height:1.4;color:#B2C6C8;padding-left:18px;position:relative;opacity:.35}
.feature-list li:before{content:"";position:absolute;left:0;top:8px;width:7px;height:7px;border-radius:50%;background:#56D4C3}
.feature-list b{color:#F6F8F2;font-weight:650}

/* S7 privacy */
.s7-grid{grid-template-columns:1178px 590px;gap:32px}
.s7-window{width:1178px;height:780px}
.s7-window .win-body{height:736px}
.s7-panel{gap:12px;padding-left:10px}
.s7-panel h2{font-size:48px}
.s7-panel .lead{font-size:20px}
.s7-panel .info-card{padding:14px 18px}
.s7-panel .info-card h3{font-size:21px}
.s7-panel .info-card p{font-size:16px}

/* S8 responsive */
.s8-grid{grid-template-columns:1176px 592px;gap:32px}
.s8-window{width:1176px;height:780px}
.s8-window .win-body{height:736px}
.s8-right{display:flex;flex-direction:column;align-items:center;text-align:center;justify-content:center;gap:12px;padding:0 6px}
.s8-right h2{font-family:"FM-display",sans-serif;font-size:43px;line-height:1.05;letter-spacing:-.03em;font-weight:700}
.s8-right .lead{font-size:19px;line-height:1.42}
.phone-wrap{display:flex;flex-direction:column;align-items:center;gap:9px}
.phone-frame{width:230px;border-radius:36px;border:9px solid #17343A;background:#102328;overflow:hidden;box-shadow:0 30px 70px -24px rgba(0,0,0,.95),0 0 0 1px rgba(86,212,195,.25);line-height:0}
.phone-frame img{width:100%;display:block}
.phone-tag{display:flex;align-items:baseline;gap:8px;font-size:15px;color:#B2C6C8}
.phone-tag b{font-family:"FM-mono",monospace;color:#56D4C3;font-size:15px}

/* S9 outro */
.s9{position:relative;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.s9-mark{position:relative;width:180px;height:180px;display:grid;place-items:center}
.s9-halo{position:absolute;inset:-46px;border-radius:50%;background:radial-gradient(circle,rgba(86,212,195,.24),rgba(86,212,195,0) 68%)}
.s9 .eyebrow{margin-top:10px}
.s9-title{font-family:"FM-display",sans-serif;font-size:64px;line-height:1.04;letter-spacing:-.038em;font-weight:700;margin-top:14px;max-width:1360px}
.s9-sub{font-size:23px;color:#B2C6C8;margin-top:12px}
.s9-facts{display:flex;gap:14px;margin-top:28px}
.fact-card{min-width:212px;border:1px solid rgba(64,96,104,.62);background:rgba(23,52,58,.76);border-radius:16px;padding:15px 18px;text-align:left}
.fact-card b{display:block;font-family:"FM-mono",monospace;font-size:19px;font-weight:600;letter-spacing:-.02em;color:#56D4C3}
.fact-card span{display:block;font-size:14px;color:#B2C6C8;margin-top:4px}
.s9-cta{margin-top:26px;display:inline-flex;align-items:center;justify-content:center;padding:13px 32px;border-radius:999px;background:linear-gradient(135deg,#56D4C3 0%,#7AD692 100%);color:#0B2024;font-size:22px;font-weight:700;letter-spacing:-.01em;opacity:0}
.s9-disclaimer{font-size:17px;color:rgba(178,198,200,.85);margin-top:18px;opacity:0}

#captions{position:absolute;left:0;right:0;bottom:40px;display:flex;justify-content:center;z-index:35;padding:0 170px;pointer-events:none}
#caption-box{max-width:1460px;background:rgba(7,22,25,.9);border:1px solid rgba(178,198,200,.24);border-radius:18px;padding:12px 30px;box-shadow:0 14px 40px rgba(0,0,0,.45);opacity:0}
#caption-text{font-size:33px;line-height:1.28;font-weight:600;letter-spacing:-.012em;color:#F6F8F2;text-align:center;display:block}
#m-disclaimer{position:absolute;left:60px;bottom:12px;z-index:30;font-size:15px;letter-spacing:.01em;color:rgba(178,198,200,.7)}
`;

export function buildMasterHtml({screens, meta, timeline, fontCss, lang = 'en'}) {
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
  const timelineJson = JSON.stringify({
    duration: timeline.duration,
    loopDuration: LOOP_DURATION,
    strategyAvalanche: c.s5StrategyAvalanche,
    strategySnowball: c.s5StrategySnowball,
    scenes: timeline.scenes.map((s) => ({
      id: s.id,
      label: s.label,
      kicker: s.kicker,
      start: s.start,
      end: s.end,
    })),
    captions: timeline.captions,
  }).replace(/</g, '\\u003c');

  const profileRows = locale.profiles
    .map(
      (profile, index) => `<div class="prof-row" id="s2-prof-${index}">
      <span class="prof-idx">${String(index + 1).padStart(2, '0')}</span>
      <span class="prof-name">${profile.name}</span>
      <span class="prof-detail">${profile.detail}</span>
    </div>`,
    )
    .join('');

  const launcherRings = [
    ringDiv('s2-ring-guided', meta.launcher.guided, launcherDims, {pad: 5}),
    ...meta.launcher.cards.map((card, index) =>
      ringDiv(`s2-ring-${index}`, card, launcherDims, {pad: 5}),
    ),
  ].join('');

  const s3Cards = c.s3Cards
    .map(
      (card, index) => `<div class="info-card s3-card" id="s3-card-${index}">
        <p class="card-label">${card.label}</p>
        <h3>${card.title}</h3>
        <p>${card.text}</p>
      </div>`,
    )
    .join('');

  const s4Cards = c.s4Cards
    .map(
      (card, index) => `<div class="info-card" id="s4-card-${index}">
        <p class="card-label">${card.label}</p>
        <h3>${card.title}</h3>
        <p>${card.text}</p>
      </div>`,
    )
    .join('');

  const s6Features = c.s6Features
    .map((line, index) => `<li id="s6-feat-${index}">${line}</li>`)
    .join('');

  const s7Cards = c.s7Cards
    .map(
      (card, index) => `<div class="info-card" id="s7-card-${index}">
        <p class="card-label">${card.label}</p>
        <h3>${card.title}</h3>
        <p>${card.text}</p>
      </div>`,
    )
    .join('');

  const s1ChipsHtml = c.s1Chips
    .map((chip, i) => {
      const cls = i === 1 ? 'chip mint' : i === 2 ? 'chip amber' : 'chip';
      return `<span class="${cls}">${chip}</span>`;
    })
    .join('');

  const s4ChipsHtml = c.s4Chips
    .map((chip, i) => {
      const cls = i === 1 ? 'chip coral' : i === 2 ? 'chip mint' : 'chip';
      return `<span class="${cls}">${chip}</span>`;
    })
    .join('');

  const s8ChipsHtml = c.s8Chips
    .map((chip, i) => `<span class="${i === 1 ? 'chip mint' : 'chip'}">${chip}</span>`)
    .join('');

  const s9FactsHtml = c.s9Facts
    .map(
      (fact, i) =>
        `<div class="fact-card" id="s9-fact-${i}"><b>${fact.b}</b><span>${fact.span}</span></div>`,
    )
    .join('');

  const body = `
  <div id="stage">
    <div class="bg"></div>
    <div class="top-gradient"></div>
    <header id="chrome">
      ${masterLockup()}
      <div class="scene-chip"><b id="scene-num">01</b><span id="scene-label">${timeline.scenes[0].label}</span></div>
    </header>
    <div id="progress-track"><div id="progress-fill"></div></div>
    <main id="stage-main">

      <section class="scene" data-scene="0" style="opacity:1;visibility:visible">
        <div class="s1-grid">
          <div class="s1-left">
            <div class="s1-mark-row">
              <div class="s1-mark-wrap">
                <div class="s1-halo" id="s1-halo"></div>
                <svg id="s1-mark" width="88" height="88" viewBox="0 0 64 64" fill="none" overflow="visible">
                  <path id="s1-arch1" pathLength="1" d="M10 37 C16 22 24 22 32 37" stroke="#56D4C3" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="0"/>
                  <path id="s1-arch2" pathLength="1" d="M32 37 C40 22 48 22 54 37" stroke="#56D4C3" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="0"/>
                  <circle id="s1-dot1" cx="10" cy="37" r="3.6" fill="#FF8176"/>
                  <circle id="s1-dot2" cx="54" cy="37" r="3.6" fill="#FF8176"/>
                </svg>
              </div>
              <p class="eyebrow" id="s1-eyebrow">${c.s1Eyebrow}</p>
            </div>
            <h1 class="s1-title" id="s1-title">${c.s1TitleHtml}</h1>
            <p class="s1-lead" id="s1-lead">${c.s1Lead}</p>
            <div class="s1-compare">
              <div class="s1-card bank" id="s1-bank">
                <p class="mini-kicker">${c.s1BankKicker}</p>
                <div class="fake-input"><span>${c.s1BankLabel}</span><span class="fake-dots">••••••••••</span></div>
                <div class="fake-strike" id="s1-strike"></div>
                <p class="fake-note">${c.s1BankNote}</p>
              </div>
              <div class="s1-card fm" id="s1-fm">
                <p class="mini-kicker accent">FinMentor</p>
                <div class="fm-start">${c.s1FmTitle}</div>
                <div class="chip-row">${s1ChipsHtml}</div>
              </div>
            </div>
          </div>
          <div class="s1-preview" id="s1-preview">
            <div class="app-window s1-window">
              ${windowBar(c.winLauncher)}
              <div class="win-body">
                <div class="shot-inner" style="width:940px">
                  <img src="${url(screens.launcherFull)}" style="width:940px;height:auto;display:block" alt="">
                  ${ringDiv('s1-ring-guided', meta.launcher.guided, launcherDims, {pad: 5, extraStyle: 'opacity:0.95'})}
                </div>
              </div>
            </div>
            <div class="s1-badge"><i></i>${c.poster.badge}</div>
          </div>
        </div>
      </section>

      <section class="scene" data-scene="1">
        <div class="two-col s2-grid">
          <div class="app-window s2-window">
            ${windowBar(c.winLauncher)}
            <div class="win-body">
              <div class="shot-inner" id="s2-shot" style="width:1104px">
                <img src="${url(screens.launcherFull)}" style="width:1104px;height:auto;display:block" alt="">
                ${launcherRings}
              </div>
            </div>
          </div>
          <aside class="panel s2-panel">
            <p class="eyebrow">${c.s2Eyebrow}</p>
            <h2>${c.s2Heading}</h2>
            <p class="lead">${c.s2Lead}</p>
            <div class="callout" id="s2-guided-card">
              <div class="callout-icon">→</div>
              <div>
                <h3>${c.s2GuidedTitle}</h3>
                <p>${c.s2GuidedDesc}</p>
              </div>
            </div>
            <div class="profile-list">${profileRows}</div>
            <p class="fine">${c.s2Regions}</p>
          </aside>
        </div>
      </section>

      <section class="scene" data-scene="2">
        <div class="two-col s3-grid">
          <div class="app-window s3-window">
            ${windowBar(c.winOverview)}
            <div class="win-body">
              <div class="layer" id="s3-top" style="width:1180px">
                <img src="${url(screens.overviewTop)}" style="width:1180px" alt="">
                ${ringDiv('s3-ring-cycle', meta.overview.cycleSelect, overviewDims, {pad: 4})}
                ${ringDiv('s3-ring-envelopes', meta.overview.envelopeSection, overviewDims, {pad: 4})}
                ${ringDiv('s3-ring-goals', meta.overview.goalsSection, overviewDims, {pad: 4, tone: '#FFC05A'})}
              </div>
              <div class="layer" id="s3-commute" style="width:1180px;opacity:0">
                <img src="${url(screens.overviewCommute)}" style="width:1180px" alt="">
                ${ringDiv('s3-ring-commute', meta.overview.commuteRow, overviewDims, {pad: 5, tone: '#7AD692'})}
              </div>
            </div>
          </div>
          <aside class="panel s3-panel">
            <p class="eyebrow">${c.s3Eyebrow}</p>
            <h2>${c.s3Heading}</h2>
            ${s3Cards}
          </aside>
        </div>
      </section>

      <section class="scene" data-scene="3">
        <div class="two-col s4-grid">
          <div class="app-window s4-window">
            ${windowBar(c.winImport)}
            <div class="win-body">
              <div class="shot-inner" id="s4-shot" style="width:1090px">
                <img src="${url(screens.importPanel)}" style="width:1090px;height:auto;display:block" alt="">
                ${ringDiv('s4-ring-redacted', meta.import.redactedUnion, importDims, {pad: 4})}
              </div>
            </div>
          </div>
          <aside class="panel s4-panel">
            <p class="eyebrow">${c.s4Eyebrow}</p>
            <h2>${c.s4Heading}</h2>
            ${s4Cards}
            <div class="chip-row">${s4ChipsHtml}</div>
          </aside>
        </div>
      </section>

      <section class="scene" data-scene="4">
        <div class="two-col s5-grid">
          <div class="app-window s5-window">
            ${windowBar(c.winDebt)}
            <div class="win-body">
              <div class="layer" id="s5-avalanche" style="width:1150px">
                <img src="${url(screens.debtPanel)}" style="width:1150px" alt="">
                ${ringDiv('s5-ring-avalanche', meta.debt.avalancheBtn, debtDims, {pad: 3})}
                ${ringDiv('s5-ring-saves', meta.debt.avalancheSaves, debtDims, {pad: 4, tone: '#FFC05A'})}
                ${ringDiv('s5-ring-free', meta.debt.debtFree, debtDims, {pad: 5, tone: '#7AD692'})}
              </div>
              <div class="layer" id="s5-snowball" style="width:1150px;opacity:0">
                <img src="${url(screens.debtPanelSnowball)}" style="width:1150px" alt="">
                ${ringDiv('s5-ring-snowball', meta.debt.snowballBtn, debtDims, {pad: 3})}
              </div>
            </div>
          </div>
          <aside class="panel s5-panel">
            <p class="eyebrow">${c.s5Eyebrow}</p>
            <h2>${c.s5Heading}</h2>
            <div class="metric-card" id="s5-card-0">
              <p class="metric-label">${c.s5MinLabel}</p>
              <p class="metric-value coral">$1,955</p>
              <p class="metric-sub">${c.s5MinSub}</p>
            </div>
            <div class="metric-card" id="s5-card-1">
              <p class="metric-label">${c.s5ExtraLabel}</p>
              <p class="metric-value teal" id="s5-save-value">$1,308</p>
              <p class="metric-sub">${c.s5SaveSubPrefix}<span id="s5-save-strategy">${c.s5StrategyAvalanche}</span>${c.s5SaveSubSuffix}</p>
            </div>
            <div class="metric-card" id="s5-card-2">
              <p class="metric-label">${c.s5GapLabel}</p>
              <p class="metric-value amber">$17.51</p>
              <p class="metric-sub">${c.s5GapSub}</p>
            </div>
            <p class="s5-note">${c.s5Note}</p>
          </aside>
        </div>
      </section>

      <section class="scene" data-scene="5">
        <div class="two-col s6-grid">
          <div class="app-window s6-window">
            ${windowBar(c.winTutor)}
            <div class="win-body">
              <div class="shot-inner" style="width:1178px">
                <img src="${url(screens.tutorDrawer)}" style="width:1178px;height:auto;display:block" alt="">
                ${ringDiv('s6-ring-prompts', meta.tutor.promptsBox, overviewDims, {pad: 6})}
              </div>
            </div>
          </div>
          <aside class="panel s6-panel">
            <p class="eyebrow">${c.s6Eyebrow}</p>
            <h2>${c.s6Heading}</h2>
            <div class="prompt-quote" id="s6-quote">
              <p class="quote-kicker">${c.s6QuoteLabel}</p>
              <p class="quote-body">${highlightedPrompt}</p>
            </div>
            <ul class="feature-list">${s6Features}</ul>
          </aside>
        </div>
      </section>

      <section class="scene" data-scene="6">
        <div class="two-col s7-grid">
          <div class="app-window s7-window">
            ${windowBar(c.winPrivacy)}
            <div class="win-body">
              <div class="shot-inner" style="width:1178px">
                <img src="${url(screens.privacy)}" style="width:1178px;height:auto;display:block" alt="">
                ${ringDiv('s7-ring-local', meta.privacy.localOnlyRow, overviewDims, {pad: 6})}
              </div>
            </div>
          </div>
          <aside class="panel s7-panel">
            <p class="eyebrow">${c.s7Eyebrow}</p>
            <h2>${c.s7Heading}</h2>
            <p class="lead">${c.s7Lead}</p>
            ${s7Cards}
          </aside>
        </div>
      </section>

      <section class="scene" data-scene="7">
        <div class="two-col s8-grid">
          <div class="app-window s8-window">
            ${windowBar(c.winDesktop)}
            <div class="win-body">
              <div class="shot-inner" style="width:1176px">
                <img src="${url(screens.overviewTop)}" style="width:1176px;height:auto;display:block" alt="">
                ${ringDiv('s8-ring-cycle', meta.overview.cycleSelect, overviewDims, {pad: 4})}
              </div>
            </div>
          </div>
          <aside class="s8-right">
            <p class="eyebrow">${c.s8Eyebrow}</p>
            <h2>${c.s8Heading}</h2>
            <p class="lead">${c.s8Lead}</p>
            <div class="phone-wrap" id="s8-phone">
              <div class="phone-frame"><img src="${url(screens.mobileOverview)}" alt=""></div>
              <div class="phone-tag"><b>360 px</b><span>${c.s8PhoneTag}</span></div>
            </div>
            <div class="chip-row" id="s8-chips" style="justify-content:center">${s8ChipsHtml}</div>
          </aside>
        </div>
      </section>

      <section class="scene" data-scene="8">
        <div class="s9">
          <div class="s9-mark">
            <div class="s9-halo" id="s9-halo"></div>
            ${markSvg(164)}
          </div>
          <p class="eyebrow">FinMentor</p>
          <h1 class="s9-title" id="s9-title">${c.s9TitleHtml}</h1>
          <p class="s9-sub" id="s9-sub">${c.s9Sub}</p>
          <div class="s9-facts">${s9FactsHtml}</div>
          <div class="s9-cta" id="s9-cta">${c.s9Cta}</div>
          <p class="s9-disclaimer" id="s9-disclaimer">${locale.disclaimer}</p>
        </div>
      </section>
    </main>
    <div id="captions"><div id="caption-box"><span id="caption-text"></span></div></div>
    <div id="m-disclaimer">${locale.disclaimer}</div>
  </div>`;

  const script = `
(function(){
  const DATA = ${timelineJson};
  const $ = (id) => document.getElementById(id);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const ramp = (t, start, end) => { if (end <= start) return t >= end ? 1 : 0; return smooth((t - start) / (end - start)); };
  const env = (t, start, end, fade = 0.18) => Math.min(ramp(t, start - fade, start), 1 - ramp(t, end, end + fade));
  const setOpacity = (el, v) => { if (el) el.style.opacity = clamp01(v).toFixed(3); };
  const setActiveCard = (el, active, tone) => {
    if (!el) return;
    const c = tone || '86,212,195';
    el.style.opacity = (0.55 + 0.45 * active).toFixed(3);
    el.style.borderColor = 'rgba(' + c + ',' + (0.28 + 0.55 * active).toFixed(3) + ')';
    el.style.background = 'rgba(23,52,58,' + (0.72 + 0.22 * active).toFixed(3) + ')';
    el.style.boxShadow = '0 0 ' + (26 * active).toFixed(1) + 'px rgba(' + c + ',' + (0.22 * active).toFixed(3) + ')';
    el.style.transform = 'translateX(' + (8 * active).toFixed(2) + 'px)';
  };
  const pulseRing = (el, active, t, base = 1) => {
    if (!el) return;
    el.style.opacity = clamp01(active * base).toFixed(3);
    const scale = 1 + 0.008 * Math.sin(t * 5.4);
    el.style.transform = 'scale(' + scale.toFixed(4) + ')';
  };

  const sceneNodes = [...document.querySelectorAll('.scene')];
  const captionBox = $('caption-box');
  const captionText = $('caption-text');
  let lastCue = '__none__';
  let lastStrategy = '';

  // Frame 0 is already crisp and recognizable: full hero lockup + live app window.
  // Smooth motion plays immediately after t = 0.
  function updateS1(local) {
    const halo = $('s1-halo');
    halo.style.opacity = (0.72 + 0.24 * Math.sin(local * 2.1)).toFixed(3);
    halo.style.transform = 'scale(' + (1.0 + 0.06 * Math.sin(local * 2.1)).toFixed(4) + ')';
    $('s1-arch1').style.strokeDashoffset = '0';
    $('s1-arch2').style.strokeDashoffset = '0';
    setOpacity($('s1-dot1'), 1);
    setOpacity($('s1-dot2'), 1);
    setOpacity($('s1-eyebrow'), 1);
    setOpacity($('s1-title'), 1);
    setOpacity($('s1-lead'), 1);
    const strike = ramp(local, 2.2, 2.75);
    $('s1-strike').style.width = (strike * 88).toFixed(2) + '%';
    setOpacity($('s1-strike'), strike > 0.001 ? 1 : 0);
    const bank = $('s1-bank');
    bank.style.opacity = (1 - 0.36 * strike).toFixed(3);
    const fmLift = ramp(local, 2.25, 2.85);
    const fmEl = $('s1-fm');
    fmEl.style.opacity = '1';
    fmEl.style.transform = 'translateY(' + (-3 * fmLift).toFixed(2) + 'px) scale(' + (1 + 0.015 * fmLift).toFixed(4) + ')';
    const previewEl = $('s1-preview');
    const floatY = Math.sin(local * 1.4) * 4;
    previewEl.style.transform = 'translateY(' + floatY.toFixed(2) + 'px)';
    pulseRing($('s1-ring-guided'), 0.85 + 0.15 * Math.sin(local * 3.8), local, 1);
  }

  function updateS2(local, dur) {
    const pan = -120 * smooth((local - 3.05) / 0.9);
    $('s2-shot').style.transform = 'translateY(' + pan.toFixed(2) + 'px)';
    const guided = env(local, 0.45, 3.55, 0.2);
    pulseRing($('s2-ring-guided'), guided, local);
    const guidedCard = $('s2-guided-card');
    guidedCard.style.opacity = (0.55 + 0.45 * guided).toFixed(3);
    guidedCard.style.borderColor = 'rgba(86,212,195,' + (0.3 + 0.55 * guided).toFixed(3) + ')';
    guidedCard.style.boxShadow = '0 0 ' + (30 * guided).toFixed(1) + 'px rgba(86,212,195,0.22)';
    guidedCard.style.transform = 'translateX(' + (8 * guided).toFixed(2) + 'px)';
    for (let i = 0; i < 6; i++) {
      const start = 3.65 + i * 0.7;
      const end = i === 5 ? dur + 2 : start + 0.7;
      const active = env(local, start, end, 0.12);
      pulseRing($('s2-ring-' + i), active, local, 0.95);
      const row = $('s2-prof-' + i);
      row.style.opacity = (0.58 + 0.42 * active).toFixed(3);
      row.style.borderColor = 'rgba(86,212,195,' + (0.18 + 0.6 * active).toFixed(3) + ')';
      row.style.background = 'rgba(23,52,58,' + (0.45 + 0.45 * active).toFixed(3) + ')';
      row.style.transform = 'translateX(' + (8 * active).toFixed(2) + 'px)';
    }
  }

  function updateS3(local) {
    const cycle = env(local, 0.45, 5.35, 0.2);
    const envelopes = env(local, 5.35, 6.25, 0.16);
    const goals = env(local, 6.25, 7.15, 0.16);
    const commute = env(local, 7.35, 10.5, 0.2);
    const topFade = 1 - ramp(local, 7.15, 7.55);
    const commuteFade = ramp(local, 7.15, 7.55);
    $('s3-top').style.opacity = topFade.toFixed(3);
    $('s3-commute').style.opacity = commuteFade.toFixed(3);
    pulseRing($('s3-ring-cycle'), cycle * topFade, local);
    pulseRing($('s3-ring-envelopes'), envelopes * topFade, local, 0.95);
    pulseRing($('s3-ring-goals'), goals * topFade, local, 0.95);
    pulseRing($('s3-ring-commute'), ramp(local, 7.45, 7.85) * (0.86 + 0.14 * Math.sin(local * 4.6)), local, 0.95);
    const states = [cycle, envelopes, goals, commute];
    for (let i = 0; i < 4; i++) {
      const tone = i === 2 ? '255,192,90' : i === 3 ? '122,214,146' : '86,212,195';
      setActiveCard($('s3-card-' + i), states[i], tone);
    }
  }

  function updateS4(local) {
    const redacted = ramp(local, 1.75, 2.15);
    pulseRing($('s4-ring-redacted'), redacted, local, 0.86 + 0.14 * Math.sin(local * 4.1));
    const states = [
      env(local, 0.35, 1.75, 0.18),
      env(local, 1.75, 3.45, 0.18),
      env(local, 3.45, 8.8, 0.2),
    ];
    for (let i = 0; i < 3; i++) {
      setActiveCard($('s4-card-' + i), states[i], i === 1 ? '255,129,118' : '86,212,195');
    }
  }

  function updateS5(local) {
    const snow = ramp(local, 1.88, 2.04) * (1 - ramp(local, 3.06, 3.22));
    $('s5-avalanche').style.opacity = (1 - snow).toFixed(3);
    $('s5-snowball').style.opacity = snow.toFixed(3);
    pulseRing($('s5-ring-avalanche'), (1 - snow) * ramp(local, 0.15, 0.5), local);
    pulseRing($('s5-ring-snowball'), snow, local);
    pulseRing($('s5-ring-saves'), (1 - snow) * ramp(local, 0.6, 1.0), local, 0.9);
    pulseRing($('s5-ring-free'), (1 - snow) * ramp(local, 0.9, 1.3), local, 0.85);
    const strategy = snow > 0.5 ? DATA.strategySnowball : DATA.strategyAvalanche;
    if (strategy !== lastStrategy) {
      lastStrategy = strategy;
      $('s5-save-value').textContent = snow > 0.5 ? '$1,291' : '$1,308';
      $('s5-save-strategy').textContent = strategy;
    }
    setActiveCard($('s5-card-0'), env(local, 0.25, 1.9, 0.18), '255,129,118');
    setActiveCard($('s5-card-1'), env(local, 0.5, 6.2, 0.2), '86,212,195');
    setActiveCard($('s5-card-2'), env(local, 3.15, 6.2, 0.2), '255,192,90');
  }

  function updateS6(local) {
    const ring = ramp(local, 0.65, 1.1);
    pulseRing($('s6-ring-prompts'), ring, local, 0.8 + 0.2 * Math.sin(local * 3.6));
    const quote = ramp(local, 0.4, 1.0);
    const q = $('s6-quote');
    setOpacity(q, quote);
    q.style.transform = 'translateY(' + ((1 - quote) * 18).toFixed(2) + 'px)';
    for (let i = 0; i < 4; i++) {
      const reveal = ramp(local, 0.55 + i * 0.45, 1.0 + i * 0.45);
      setOpacity($('s6-feat-' + i), 0.32 + 0.68 * reveal);
    }
  }

  function updateS7(local) {
    const ring = ramp(local, 0.4, 0.9);
    pulseRing($('s7-ring-local'), ring, local, 0.86 + 0.14 * Math.sin(local * 3.8));
    for (let i = 0; i < 4; i++) {
      const reveal = env(local, 0.45 + i * 0.55, 7.6, 0.25);
      setActiveCard($('s7-card-' + i), clamp01(reveal), i === 2 ? '122,214,146' : '86,212,195');
    }
  }

  function updateS8(local) {
    const desk = ramp(local, 0.02, 0.55);
    const deskEl = document.querySelector('.s8-window');
    deskEl.style.opacity = desk.toFixed(3);
    deskEl.style.transform = 'translateX(' + (-18 * (1 - desk)).toFixed(2) + 'px)';
    const phone = ramp(local, 0.32, 0.95);
    const phoneEl = $('s8-phone');
    phoneEl.style.opacity = phone.toFixed(3);
    phoneEl.style.transform = 'translateY(' + ((1 - phone) * 56).toFixed(2) + 'px)';
    pulseRing($('s8-ring-cycle'), ramp(local, 0.8, 1.25), local, 0.85 + 0.15 * Math.sin(local * 3.5));
    setOpacity($('s8-chips'), ramp(local, 0.95, 1.45));
  }

  function updateS9(local) {
    const sway = ramp(local, 0.1, 0.85);
    const halo = $('s9-halo');
    halo.style.opacity = (0.55 + 0.25 * Math.sin(local * 1.7)).toFixed(3);
    halo.style.transform = 'scale(' + (0.9 + 0.1 * sway).toFixed(4) + ')';
    const mark = document.querySelector('.s9-mark');
    setOpacity(mark, sway);
    mark.style.transform = 'scale(' + (0.86 + 0.14 * sway).toFixed(4) + ')';
    const title = ramp(local, 0.3, 0.95);
    const titleEl = $('s9-title');
    setOpacity(titleEl, title);
    titleEl.style.transform = 'translateY(' + ((1 - title) * 20).toFixed(2) + 'px)';
    setOpacity($('s9-sub'), ramp(local, 0.55, 1.15));
    for (let i = 0; i < 4; i++) {
      const reveal = ramp(local, 0.8 + i * 0.28, 1.3 + i * 0.28);
      const el = $('s9-fact-' + i);
      setOpacity(el, 0.2 + 0.8 * reveal);
      el.style.transform = 'translateY(' + ((1 - reveal) * 18).toFixed(2) + 'px)';
    }
    const cta = ramp(local, 4.2, 4.85);
    const ctaEl = $('s9-cta');
    setOpacity(ctaEl, cta);
    ctaEl.style.transform = 'translateY(' + ((1 - cta) * 14).toFixed(2) + 'px) scale(' + (0.96 + 0.04 * cta).toFixed(4) + ')';
    setOpacity($('s9-disclaimer'), ramp(local, 4.5, 5.1));
  }

  const updaters = [updateS1, updateS2, updateS3, updateS4, updateS5, updateS6, updateS7, updateS8, updateS9];
  const sceneNum = $('scene-num');
  const sceneLabel = $('scene-label');
  const progressFill = $('progress-fill');
  const mDisclaimer = $('m-disclaimer');
  let lastActive = -1;

  function renderAt(time) {
    const t = Math.max(0, Math.min(DATA.duration - 0.0001, time));
    let active = 0;
    for (let i = 0; i < DATA.scenes.length; i++) {
      const s = DATA.scenes[i];
      const isFirst = i === 0;
      const isLast = i === DATA.scenes.length - 1;
      const enter = isFirst ? 1 : ramp(t, s.start - 0.18, s.start + 0.12);
      const exit = isLast ? 1 : 1 - ramp(t, s.end - 0.12, s.end + 0.18);
      const opacity = enter * exit;
      const node = sceneNodes[i];
      node.style.opacity = opacity.toFixed(3);
      node.style.visibility = opacity > 0.002 ? 'visible' : 'hidden';
      node.style.zIndex = String(10 + i);
      const local = t - s.start;
      if (opacity > 0.002 || i === active) {
        updaters[i](local, s.end - s.start, t);
      }
      if (t >= s.start && t < s.end) active = i;
    }
    if (t >= DATA.duration - 0.01) active = DATA.scenes.length - 1;
    if (active !== lastActive) {
      lastActive = active;
      const s = DATA.scenes[active];
      sceneNum.textContent = String(active + 1).padStart(2, '0');
      sceneLabel.textContent = s.label;
    }
    progressFill.style.width = ((t / DATA.duration) * 100).toFixed(3) + '%';
    mDisclaimer.style.opacity = active === DATA.scenes.length - 1 ? '0' : '1';
    let cue = null;
    for (let i = 0; i < DATA.captions.length; i++) {
      const c = DATA.captions[i];
      if (t >= c.start - 0.03 && t <= c.end + 0.03) { cue = c; break; }
    }
    const cueKey = cue ? cue.text : '__none__';
    if (cueKey !== lastCue) {
      lastCue = cueKey;
      captionText.textContent = cue ? cue.text : '';
    }
    const cueIn = cue ? Math.min(1, ramp(t, cue.start - 0.04, cue.start + 0.08), 1 - ramp(t, cue.end - 0.02, cue.end + 0.08)) : 0;
    captionBox.style.opacity = cueIn.toFixed(3);
    captionBox.style.transform = 'translateY(' + ((1 - cueIn) * 6).toFixed(2) + 'px)';
  }

  window.renderAt = renderAt;
  renderAt(0);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { renderAt(0); });
  }
})();
`;

  return `<!doctype html><html lang="${locale.htmlLang}"><head><meta charset="utf-8"><style>${fontCss}${MASTER_CSS}</style></head><body>${body}<script>${script}</script></body></html>`;
}
