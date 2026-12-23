#!/usr/bin/env node
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import {
  FPS,
  GALLERY_HEIGHT,
  GALLERY_WIDTH,
  LAUNCH_DIR,
  LOOP_DURATION,
  LOOP_HEIGHT,
  LOOP_WIDTH,
  MASTER_HEIGHT,
  MASTER_WIDTH,
  POSTER_HEIGHT,
  POSTER_WIDTH,
  PUBLIC_LAUNCH_DIR,
  ROOT_DIR,
  ensureDir,
  getLocale,
  loadFontCss,
  makeWorkDir,
} from './launch/config.mjs';
import {
  buildMasterAudio,
  buildTimeline,
  formatLoudness,
  formatVttTime,
  prepareVoice,
  probeMedia,
  runProcess,
  writeSrt,
  writeVtt,
} from './launch/audio.mjs';
import {captureApp} from './launch/capture.mjs';
import {buildMasterHtml} from './launch/compositor.mjs';
import {renderGallery} from './launch/gallery.mjs';
import {buildLoopHtml} from './launch/loop.mjs';
import {buildPosterHtml} from './launch/poster.mjs';
import {
  embedPosterInMp4,
  renderLoopVideo,
  renderMasterVideo,
  renderPosterImage,
} from './launch/render.mjs';

const LOG_PREFIX = '[launch-video]';

function log(message) {
  console.log(`${LOG_PREFIX} ${message}`);
}

function parseArgs(argv) {
  const options = {
    lang: 'en',
    baseUrl: process.env.BASE_URL?.trim() || null,
    voiceFile: null,
    musicFile: null,
    noTts: false,
    keepWork: false,
    masterOnly: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--lang') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error('--lang requires en, es, or all');
      }
      options.lang = value.toLowerCase();
      i += 1;
    } else if (arg.startsWith('--lang=')) {
      options.lang = arg.slice('--lang='.length).toLowerCase();
    } else if (arg === '--base-url') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error('--base-url requires a URL value');
      }
      options.baseUrl = value;
      i += 1;
    } else if (arg.startsWith('--base-url=')) {
      options.baseUrl = arg.slice('--base-url='.length);
    } else if (arg === '--voice-file') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error('--voice-file requires a file or directory path');
      }
      options.voiceFile = value;
      i += 1;
    } else if (arg.startsWith('--voice-file=')) {
      options.voiceFile = arg.slice('--voice-file='.length);
    } else if (arg === '--music-file') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error('--music-file requires an audio file path');
      }
      options.musicFile = value;
      i += 1;
    } else if (arg.startsWith('--music-file=')) {
      options.musicFile = arg.slice('--music-file='.length);
    } else if (arg === '--no-tts') {
      options.noTts = true;
    } else if (arg === '--keep-work') {
      options.keepWork = true;
    } else if (arg === '--master-only') {
      options.masterOnly = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  if (!['en', 'es', 'all'].includes(options.lang)) {
    throw new Error(`Invalid --lang "${options.lang}". Use en, es, or all.`);
  }
  if (options.noTts && options.voiceFile) {
    throw new Error('Use either --no-tts or --voice-file, not both.');
  }
  if (options.lang === 'all' && options.voiceFile) {
    throw new Error('Use --voice-file with a single --lang (en or es), not --lang all.');
  }
  return options;
}

function printHelp() {
  console.log(`Usage: node scripts/build-launch-video.mjs [options]

Builds the FinMentor launch media kit with local tools only:
  EN:
    launch/finmentor-ph-16x9.mp4
    launch/finmentor-captions-en.srt
    launch/gallery/*.png (6 slides at ${GALLERY_WIDTH}x${GALLERY_HEIGHT})
    public/launch/finmentor-hero-loop.mp4
    public/launch/finmentor-poster.jpg
    public/launch/finmentor-captions-en.vtt
  ES:
    launch/finmentor-ph-16x9-es.mp4
    launch/finmentor-captions-es.srt
    launch/gallery-es/*.png (6 slides at ${GALLERY_WIDTH}x${GALLERY_HEIGHT})
    public/launch/finmentor-hero-loop-es.mp4
    public/launch/finmentor-poster-es.jpg
    public/launch/finmentor-captions-es.vtt

Options:
  --lang <en|es|all>    Locale(s) to render (default: en).
  --base-url <url>      Use an already running FinMentor server instead of
                        starting a temporary production server.
  --voice-file <path>   Narration audio file, or a directory containing
                        scene-1..9 audio files and optional matching .srt files.
  --music-file <path>   Optional instrumental music bed override (loops as needed).
  --no-tts              Skip narration and use the instrumental bed plus captions.
  --keep-work           Keep the temporary work directory for inspection.
  --master-only         Rebuild only the master video and SRT captions.
  --help                Show this message.

Default narration:
  EN: edge-tts en-US-AndrewMultilingualNeural (-4%)
  ES: edge-tts es-PA-RobertoNeural (-4%)`);
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, timeoutMs = 30000) {
  const started = Date.now();
  let lastError = '';
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(`${baseUrl}/api/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (response.ok) {
        const payload = await response.json();
        if (payload?.status === 'ok') return;
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error.message;
    }
    await delay(250);
  }
  throw new Error(`FinMentor server at ${baseUrl} did not become healthy: ${lastError}`);
}

async function ensureProductionBuild() {
  const distIndex = path.join(ROOT_DIR, 'dist', 'index.html');
  const serverEntry = path.join(ROOT_DIR, 'dist-server', 'server.js');
  if (fs.existsSync(distIndex) && fs.existsSync(serverEntry)) {
    return;
  }
  log('Production build missing; running npm run build first.');
  await runProcess('npm', ['run', 'build'], {
    cwd: ROOT_DIR,
    timeoutMs: 300000,
  });
}

async function startTempServer() {
  await ensureProductionBuild();
  const port = await findFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn('node', ['dist-server/server.js'], {
    cwd: ROOT_DIR,
    env: {...process.env, NODE_ENV: 'production', PORT: String(port), HOST: '127.0.0.1'},
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => {
    output += chunk.toString();
    if (output.length > 4000) output = output.slice(-4000);
  });
  child.stderr.on('data', (chunk) => {
    output += chunk.toString();
    if (output.length > 4000) output = output.slice(-4000);
  });
  try {
    await waitForHealth(baseUrl);
  } catch (error) {
    try {
      child.kill('SIGKILL');
    } catch {
      // Ignore kill errors.
    }
    throw new Error(`${error.message}\nServer output:\n${output}`);
  }
  log(`Started temporary production server at ${baseUrl}`);
  return {
    baseUrl,
    stop: async () => {
      if (child.exitCode !== null) return;
      child.kill('SIGTERM');
      const exited = await Promise.race([
        new Promise((resolve) => child.once('close', () => resolve(true))),
        delay(3000).then(() => false),
      ]);
      if (!exited) {
        try {
          child.kill('SIGKILL');
        } catch {
          // Ignore kill errors.
        }
      }
    },
  };
}

function pngDimensions(file) {
  const buffer = fs.readFileSync(file);
  if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error(`${file} is not a PNG file`);
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bytes: buffer.length,
  };
}

function hasFaststart(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const length = Math.min(size, 2_000_000);
    const buffer = Buffer.alloc(length);
    fs.readSync(fd, buffer, 0, length, 0);
    const moov = buffer.indexOf(Buffer.from('moov'));
    const mdat = buffer.indexOf(Buffer.from('mdat'));
    return moov !== -1 && (mdat === -1 || moov < mdat);
  } finally {
    fs.closeSync(fd);
  }
}

async function measureFrame0Rgb(file) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', [
      '-v',
      'error',
      '-i',
      file,
      '-vframes',
      '1',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ]);
    const chunks = [];
    let stderr = '';
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`ffmpeg frame-0 RGB check failed: ${stderr}`));
        return;
      }
      const buffer = Buffer.concat(chunks);
      const pixels = buffer.length / 3;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let i = 0; i < buffer.length; i += 3) {
        r += buffer[i];
        g += buffer[i + 1];
        b += buffer[i + 2];
      }
      resolve({
        r: Number((r / pixels).toFixed(1)),
        g: Number((g / pixels).toFixed(1)),
        b: Number((b / pixels).toFixed(1)),
      });
    });
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkPrerequisites() {
  for (const binary of ['ffmpeg', 'ffprobe']) {
    try {
      await runProcess(binary, ['-version'], {timeoutMs: 15000});
    } catch {
      throw new Error(`Required tool "${binary}" was not found on PATH.`);
    }
  }
}

function validateCaptions(srtFile, vttFile) {
  const srt = fs.readFileSync(srtFile, 'utf8');
  assert(srt.includes('-->'), 'Master SRT file has no cues');
  assert(!srt.includes('\u2014') && !srt.includes('\u2013'), 'Master SRT contains dash characters');
  if (vttFile) {
    const vtt = fs.readFileSync(vttFile, 'utf8');
    assert(vtt.startsWith('WEBVTT'), 'Hero loop VTT is missing the WEBVTT header');
    assert(vtt.includes('-->'), 'Hero loop VTT has no cues');
    assert(
      !vtt.includes('\u2014') && !vtt.includes('\u2013'),
      'Hero loop VTT contains dash characters',
    );
  }
}

function logVttPreview(locale) {
  log(`Hero loop captions (${locale.lang}): ${locale.loopCaptions.length} cues over ${LOOP_DURATION.toFixed(1)}s`);
  log(
    `  first cue ${formatVttTime(locale.loopCaptions[0].start)} --> ${formatVttTime(
      locale.loopCaptions[0].end,
    )}`,
  );
}

async function validateMaster(file, lang) {
  const media = await probeMedia(file);
  assert(media.video, `Master MP4 (${lang}) has no video stream`);
  assert(
    media.video.codec_name === 'h264',
    `Master video codec (${lang}) is ${media.video.codec_name}, expected h264`,
  );
  assert(
    media.video.width === MASTER_WIDTH && media.video.height === MASTER_HEIGHT,
    `Master dimensions (${lang}) are ${media.video.width}x${media.video.height}`,
  );
  assert(
    media.video.pix_fmt === 'yuv420p',
    `Master pixel format (${lang}) is ${media.video.pix_fmt}`,
  );
  assert(media.audio, `Master MP4 (${lang}) has no audio stream`);
  assert(
    media.attachedPic && media.attachedPic.codec_name === 'mjpeg',
    `Master MP4 (${lang}) is missing mjpeg attached_pic cover stream`,
  );
  assert(
    media.video.r_frame_rate === `${FPS}/1`,
    `Master frame rate (${lang}) is ${media.video.r_frame_rate}`,
  );
  assert(
    media.duration >= 40 && media.duration <= 95,
    `Master duration (${lang}) ${media.duration}s is out of range`,
  );
  assert(hasFaststart(file), `Master MP4 (${lang}) is missing faststart (moov before mdat)`);
  return media;
}

async function validateLoop(file, lang) {
  const media = await probeMedia(file);
  assert(media.video, `Hero loop (${lang}) has no video stream`);
  assert(media.video.codec_name === 'h264', `Hero loop codec (${lang}) is ${media.video.codec_name}`);
  assert(
    media.video.width === LOOP_WIDTH && media.video.height === LOOP_HEIGHT,
    `Hero loop dimensions (${lang}) are ${media.video.width}x${media.video.height}`,
  );
  assert(media.video.pix_fmt === 'yuv420p', `Hero loop pixel format (${lang}) is ${media.video.pix_fmt}`);
  assert(media.video.r_frame_rate === `${FPS}/1`, `Hero loop frame rate (${lang}) is ${media.video.r_frame_rate}`);
  assert(!media.audio, `Hero loop (${lang}) must not contain an audio track`);
  assert(
    media.duration >= 19.9 && media.duration <= 25,
    `Hero loop duration (${lang}) ${media.duration}s is out of range`,
  );
  assert(
    media.sizeBytes <= 1_250_000,
    `Hero loop (${lang}) is ${media.sizeBytes} bytes, over 1.25 MB per-locale budget`,
  );
  assert(hasFaststart(file), `Hero loop MP4 (${lang}) is missing faststart (moov before mdat)`);
  return media;
}

async function validatePoster(file, lang) {
  const bytes = fs.statSync(file).size;
  const buffer = fs.readFileSync(file);
  assert(buffer[0] === 0xff && buffer[1] === 0xd8, `Poster (${lang}) is not a JPEG file`);
  assert(bytes <= 180_000, `Poster (${lang}) is ${bytes} bytes, over 180 KB`);
  const media = await probeMedia(file);
  assert(media.video, `Poster (${lang}) has no readable image stream`);
  assert(
    media.video.width === POSTER_WIDTH && media.video.height === POSTER_HEIGHT,
    `Poster (${lang}) is ${media.video.width}x${media.video.height}, expected ${POSTER_WIDTH}x${POSTER_HEIGHT}`,
  );
  return {bytes};
}

function validateGallery(files, lang) {
  assert(files.length === 6, `Expected 6 gallery slides (${lang}), found ${files.length}`);
  return files.map((file) => {
    const dims = pngDimensions(file);
    assert(
      dims.width === GALLERY_WIDTH && dims.height === GALLERY_HEIGHT,
      `${path.basename(file)} (${lang}) is ${dims.width}x${dims.height}, expected ${GALLERY_WIDTH}x${GALLERY_HEIGHT}`,
    );
    return {file, ...dims};
  });
}

async function buildLocale({lang, baseUrl, workDir, options, fontCss}) {
  const locale = getLocale(lang);
  const startedAt = Date.now();
  const galleryDir = ensureDir(path.join(LAUNCH_DIR, locale.files.galleryDir));
  log(`=== Building locale: ${locale.lang.toUpperCase()} ===`);

  log(`Capturing live app views (${locale.lang}) with Playwright Chromium.`);
  const {screens, meta} = await captureApp({baseUrl, workDir, lang: locale.lang, log});
  assert(meta.mentorRequests === 0, `Capture (${locale.lang}) unexpectedly reached /api/mentor`);

  log(`Preparing narration track (${locale.lang}).`);
  const voice = await prepareVoice({
    lang: locale.lang,
    workDir,
    voiceFile: options.voiceFile,
    noTts: options.noTts,
    log,
  });
  const timeline = buildTimeline({lang: locale.lang, voice});
  log(
    `Timeline (${locale.lang}): ${timeline.duration.toFixed(3)}s, mode=${timeline.mode}, voice=${
      timeline.voiceName ?? 'none'
    }, ${timeline.captions.length} caption cues.`,
  );
  for (const scene of timeline.scenes) {
    log(
      `  ${String(scene.index + 1).padStart(2, '0')} ${scene.id.padEnd(10)} ${scene.start
        .toFixed(2)
        .padStart(6)}s - ${scene.end.toFixed(2).padStart(6)}s (${scene.cues.length} cues)`,
    );
  }

  const srtFile = path.join(LAUNCH_DIR, locale.files.masterSrt);
  writeSrt(timeline.captions, srtFile);
  log(`Wrote ${path.relative(ROOT_DIR, srtFile)}`);

  const {audioFile, bedStats, masterStats} = await buildMasterAudio({
    timeline,
    workDir,
    musicFile: options.musicFile,
    log,
  });

  const masterHtml = buildMasterHtml({screens, meta, timeline, fontCss, lang: locale.lang});
  const rawMasterFile = path.join(workDir, `raw-master-${locale.lang}.mp4`);
  const masterFile = path.join(LAUNCH_DIR, locale.files.masterMp4);

  const browser = await chromium.launch({headless: true});
  let galleryFiles = [];
  let loopFile = null;
  let posterFile = path.join(PUBLIC_LAUNCH_DIR, locale.files.posterJpg);
  let vttFile = null;

  try {
    // Always render poster JPEG first so we can embed it as attached_pic in the master MP4.
    log(`Rendering poster image (${locale.lang}).`);
    const posterHtml = buildPosterHtml({screens, meta, fontCss, lang: locale.lang});
    if (options.masterOnly) {
      posterFile = path.join(workDir, locale.files.posterJpg);
    }
    await renderPosterImage({browser, html: posterHtml, outFile: posterFile, log});

    log(
      `Rendering master video frames (${locale.lang}: ${Math.ceil(
        timeline.duration * FPS,
      )} frames at ${FPS} fps).`,
    );
    await renderMasterVideo({
      browser,
      html: masterHtml,
      timeline,
      audioFile,
      outFile: rawMasterFile,
      lang: locale.lang,
      log,
    });

    log(`Embedding poster cover image into master MP4 (${locale.lang}).`);
    await embedPosterInMp4({
      videoFile: rawMasterFile,
      posterFile,
      outFile: masterFile,
      log,
    });

    if (!options.masterOnly) {
      log(`Rendering gallery slides (${locale.lang}).`);
      galleryFiles = await renderGallery({
        browser,
        screens,
        meta,
        outDir: galleryDir,
        lang: locale.lang,
        log,
      });

      log(`Rendering hero loop (${locale.lang}).`);
      const loop = buildLoopHtml({screens, meta, fontCss, lang: locale.lang});
      loopFile = path.join(PUBLIC_LAUNCH_DIR, locale.files.loopMp4);
      await renderLoopVideo({browser, html: loop.html, outFile: loopFile, lang: locale.lang, log});

      vttFile = path.join(PUBLIC_LAUNCH_DIR, locale.files.loopVtt);
      writeVtt(locale.loopCaptions, vttFile);
      logVttPreview(locale);
      log(`Wrote ${path.relative(ROOT_DIR, vttFile)}`);
    }
  } finally {
    await browser.close();
  }

  validateCaptions(srtFile, vttFile);
  const master = await validateMaster(masterFile, locale.lang);
  const masterRgb = await measureFrame0Rgb(masterFile);
  log(`Master output (${locale.lang}):`);
  log(
    `  ${path.relative(ROOT_DIR, masterFile)}: ${master.video.width}x${master.video.height}, ${
      master.video.r_frame_rate
    }, ${master.video.codec_name}/${master.video.pix_fmt}, ${master.duration.toFixed(3)}s, ${(
      master.sizeBytes /
      1024 /
      1024
    ).toFixed(2)} MB, audio=${master.audio.codec_name} ${master.audio.sample_rate}Hz ${
      master.audio.channels
    }ch, attached_pic=${master.attachedPic.codec_name}`,
  );
  log(`  frame-0 avg RGB: R=${masterRgb.r} G=${masterRgb.g} B=${masterRgb.b}`);
  log(`  bed loudness: ${formatLoudness(bedStats)}`);
  log(`  master loudness: ${formatLoudness(masterStats)}`);

  if (!options.masterOnly) {
    const loop = await validateLoop(loopFile, locale.lang);
    const loopRgb = await measureFrame0Rgb(loopFile);
    log(`Hero loop output (${locale.lang}):`);
    log(
      `  ${path.relative(ROOT_DIR, loopFile)}: ${loop.video.width}x${loop.video.height}, ${
        loop.video.r_frame_rate
      }, ${loop.video.codec_name}/${loop.video.pix_fmt}, ${loop.duration.toFixed(3)}s, ${(
        loop.sizeBytes / 1024
      ).toFixed(1)} KB, audio=none`,
    );
    log(`  frame-0 avg RGB: R=${loopRgb.r} G=${loopRgb.g} B=${loopRgb.b}`);

    const poster = await validatePoster(posterFile, locale.lang);
    log(`Poster output (${locale.lang}):`);
    log(
      `  ${path.relative(ROOT_DIR, posterFile)}: ${POSTER_WIDTH}x${POSTER_HEIGHT}, ${(
        poster.bytes / 1024
      ).toFixed(1)} KB`,
    );

    const gallery = validateGallery(galleryFiles, locale.lang);
    log(`Gallery output (${locale.lang}):`);
    for (const slide of gallery) {
      log(
        `  ${path.relative(ROOT_DIR, slide.file)}: ${slide.width}x${slide.height}, ${(
          slide.bytes / 1024
        ).toFixed(1)} KB`,
      );
    }
  }

  log(`Finished ${locale.lang.toUpperCase()} in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }
  const startedAt = Date.now();
  await checkPrerequisites();
  const workDir = makeWorkDir();
  log(`Work directory: ${workDir}`);
  ensureDir(LAUNCH_DIR);
  ensureDir(PUBLIC_LAUNCH_DIR);

  const langs = options.lang === 'all' ? ['en', 'es'] : [options.lang];
  const fontCss = loadFontCss();

  let server = null;
  try {
    let baseUrl = options.baseUrl;
    if (baseUrl) {
      baseUrl = baseUrl.replace(/\/+$/, '');
      await waitForHealth(baseUrl);
      log(`Using existing server at ${baseUrl}`);
    } else {
      server = await startTempServer();
      baseUrl = server.baseUrl;
    }

    for (const lang of langs) {
      await buildLocale({lang, baseUrl, workDir, options, fontCss});
    }

    log(`All requested locales (${langs.join(', ')}) done in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
  } finally {
    if (server) {
      await server.stop();
    }
    if (options.keepWork) {
      log(`Kept work directory: ${workDir}`);
    } else {
      fs.rmSync(workDir, {recursive: true, force: true});
    }
  }
}

main().catch((error) => {
  console.error(`${LOG_PREFIX} Error: ${error.message}`);
  if (process.env.DEBUG) console.error(error);
  process.exitCode = 1;
});
