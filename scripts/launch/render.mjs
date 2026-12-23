import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {
  FPS,
  LOOP_DURATION,
  LOOP_HEIGHT,
  LOOP_WIDTH,
  MASTER_HEIGHT,
  MASTER_WIDTH,
  POSTER_HEIGHT,
  POSTER_WIDTH,
  getLocale,
} from './config.mjs';

async function waitForImages(page) {
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const images = [...document.images];
    await Promise.all(
      images.map(async (img) => {
        if (img.complete && img.naturalWidth > 0) return;
        try {
          await img.decode();
        } catch {
          // Surface missing assets through the explicit check below.
        }
      }),
    );
  });
  const broken = await page.evaluate(() =>
    [...document.images].filter((img) => !img.complete || img.naturalWidth === 0).length,
  );
  if (broken > 0) {
    throw new Error(`${broken} image(s) failed to load in the compositor page`);
  }
}

export async function openRenderPage(browser, {html, width, height}) {
  const context = await browser.newContext({
    viewport: {width, height},
    deviceScaleFactor: 1,
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  await page.setContent(html, {waitUntil: 'load'});
  await waitForImages(page);
  await page.waitForTimeout(120);
  if (errors.length) {
    await context.close();
    throw new Error(`Compositor page errors:\n${errors.join('\n')}`);
  }
  return {context, page, errors};
}

async function captureJpeg(cdp, quality) {
  const {data} = await cdp.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality,
    fromSurface: true,
    captureBeyondViewport: false,
  });
  return Buffer.from(data, 'base64');
}

function startFfmpeg(args) {
  const child = spawn('ffmpeg', args, {stdio: ['pipe', 'ignore', 'pipe']});
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
    if (stderr.length > 8000) stderr = stderr.slice(-8000);
  });
  const closed = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `ffmpeg exited with code ${code}${signal ? ` (${signal})` : ''}: ${stderr.slice(-1600)}`,
          ),
        );
      }
    });
  });
  return {child, closed, stderr: () => stderr};
}

async function pipeFrames({child, writeFrame, totalFrames, label, log}) {
  let nextLog = 0;
  for (let index = 0; index < totalFrames; index += 1) {
    const buffer = await writeFrame(index);
    if (!child.stdin.write(buffer)) {
      await once(child.stdin, 'drain');
    }
    const pct = ((index + 1) / totalFrames) * 100;
    if (index + 1 >= nextLog || index === totalFrames - 1) {
      log(`  ${label} ${index + 1}/${totalFrames} frames (${pct.toFixed(0)}%)`);
      nextLog = index + 1 + Math.max(1, Math.floor(totalFrames / 8));
    }
  }
  child.stdin.end();
}

export async function renderMasterVideo({
  browser,
  html,
  timeline,
  audioFile,
  outFile,
  lang = 'en',
  quality = 91,
  log,
}) {
  const locale = getLocale(lang);
  const {context, page} = await openRenderPage(browser, {
    html,
    width: MASTER_WIDTH,
    height: MASTER_HEIGHT,
  });
  const cdp = await context.newCDPSession(page);
  const totalFrames = Math.ceil(timeline.duration * FPS);
  const args = [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-framerate',
    String(FPS),
    '-i',
    '-',
    '-i',
    audioFile,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-profile:v',
    'high',
    '-level',
    '4.0',
    '-r',
    String(FPS),
    '-g',
    String(FPS * 2),
    '-movflags',
    '+faststart',
    '-c:a',
    'copy',
    '-shortest',
    '-metadata',
    `title=${locale.metadata.masterTitle}`,
    '-metadata',
    `comment=Deterministic local render for FinMentor (${locale.lang}). ${totalFrames} frames at ${FPS} fps.`,
    outFile,
  ];
  const ffmpeg = startFfmpeg(args);
  try {
    await pipeFrames({
      child: ffmpeg.child,
      totalFrames,
      label: `master-${locale.lang}`,
      log,
      writeFrame: async (index) => {
        const t = index / FPS;
        await page.evaluate((time) => window.renderAt(time), t);
        return captureJpeg(cdp, quality);
      },
    });
    await ffmpeg.closed;
  } catch (error) {
    try {
      ffmpeg.child.kill('SIGKILL');
    } catch {
      // Ignore kill errors.
    }
    throw error;
  } finally {
    await context.close();
  }
  log(
    `Encoded master video (${locale.lang}) with ${totalFrames} frames (${timeline.duration.toFixed(2)}s).`,
  );
}

export async function embedPosterInMp4({videoFile, posterFile, outFile, log}) {
  const args = [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    videoFile,
    '-i',
    posterFile,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0',
    '-map',
    '1:v:0',
    '-c:v:0',
    'copy',
    '-c:a',
    'copy',
    '-c:v:1',
    'mjpeg',
    '-q:v',
    '2',
    '-disposition:v:1',
    'attached_pic',
    '-movflags',
    '+faststart',
    outFile,
  ];
  const ffmpeg = startFfmpeg(args);
  await ffmpeg.closed;
  log(`Embedded attached_pic poster JPEG into ${outFile}.`);
}

export async function renderLoopVideo({
  browser,
  html,
  outFile,
  lang = 'en',
  quality = 88,
  duration = LOOP_DURATION,
  log,
}) {
  const locale = getLocale(lang);
  const {context, page} = await openRenderPage(browser, {
    html,
    width: LOOP_WIDTH,
    height: LOOP_HEIGHT,
  });
  const cdp = await context.newCDPSession(page);
  const totalFrames = Math.round(duration * FPS);
  // Tuned CRF + maxrate keeps UI typography crisp while ensuring both EN + ES loops
  // together fit comfortably inside the dist/ <= 4300 KB budget (strictly < 5120 KB).
  const args = [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-framerate',
    String(FPS),
    '-i',
    '-',
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '27',
    '-maxrate',
    '420k',
    '-bufsize',
    '840k',
    '-pix_fmt',
    'yuv420p',
    '-profile:v',
    'high',
    '-level',
    '3.1',
    '-r',
    String(FPS),
    '-g',
    String(FPS * 2),
    '-tune',
    'animation',
    '-movflags',
    '+faststart',
    '-metadata',
    `title=${locale.metadata.loopTitle}`,
    outFile,
  ];
  const ffmpeg = startFfmpeg(args);
  try {
    await pipeFrames({
      child: ffmpeg.child,
      totalFrames,
      label: `hero-loop-${locale.lang}`,
      log,
      writeFrame: async (index) => {
        const t = index / FPS;
        await page.evaluate((time) => window.renderAt(time), t);
        return captureJpeg(cdp, quality);
      },
    });
    await ffmpeg.closed;
  } catch (error) {
    try {
      ffmpeg.child.kill('SIGKILL');
    } catch {
      // Ignore kill errors.
    }
    throw error;
  } finally {
    await context.close();
  }
  log(`Encoded hero loop (${locale.lang}) with ${totalFrames} frames (${duration.toFixed(1)}s).`);
}

export async function renderPosterImage({browser, html, outFile, maxBytes = 180000, log}) {
  const {context, page} = await openRenderPage(browser, {
    html,
    width: POSTER_WIDTH,
    height: POSTER_HEIGHT,
  });
  try {
    let chosen = null;
    for (const quality of [88, 84, 80, 76, 72, 68, 64, 60, 56]) {
      const buffer = await page.screenshot({type: 'jpeg', quality});
      if (buffer.length <= maxBytes) {
        fs.writeFileSync(outFile, buffer);
        chosen = {quality, bytes: buffer.length};
        break;
      }
    }
    if (!chosen) {
      throw new Error(`Could not fit poster under ${maxBytes} bytes`);
    }
    log(
      `Rendered poster JPEG at quality ${chosen.quality} (${(chosen.bytes / 1024).toFixed(1)} KB).`,
    );
    return chosen;
  } finally {
    await context.close();
  }
}

export async function renderPreviewFrames({
  browser,
  html,
  width,
  height,
  times,
  outDir,
  format = 'jpeg',
  quality = 88,
}) {
  fs.mkdirSync(outDir, {recursive: true});
  const {context, page} = await openRenderPage(browser, {html, width, height});
  const cdp = await context.newCDPSession(page);
  try {
    const files = [];
    for (const t of times) {
      await page.evaluate((time) => {
        if (window.renderAt) window.renderAt(time);
      }, t);
      const file = `${outDir}/${format === 'png' ? 'png' : 'jpg'}-t${t
        .toFixed(2)
        .padStart(5, '0')}.${format === 'png' ? 'png' : 'jpg'}`;
      if (format === 'png') {
        await page.screenshot({path: file, type: 'png'});
      } else {
        fs.writeFileSync(file, await captureJpeg(cdp, quality));
      }
      files.push(file);
    }
    return files;
  } finally {
    await context.close();
  }
}
