import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {
  SCENE_LEAD,
  SCENE_TAIL,
  SINGLE_LEAD,
  SINGLE_TAIL,
  cleanText,
  getLocale,
} from './config.mjs';

export function runProcess(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let timer = null;
    if (options.timeoutMs) {
      timer = setTimeout(() => {
        try {
          child.kill('SIGKILL');
        } catch {
          // Ignore kill errors on already-exited processes.
        }
      }, options.timeoutMs);
    }
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      if (options.onStdout) options.onStdout(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      if (options.onStderr) options.onStderr(chunk);
    });
    child.on('error', (error) => {
      if (timer) clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code, signal) => {
      if (timer) clearTimeout(timer);
      if (code === 0 || options.allowFailure) {
        resolve({code, signal, stdout, stderr});
        return;
      }
      reject(
        new Error(
          `${command} exited with code ${code}${signal ? ` (${signal})` : ''}: ${stderr.slice(-1600)}`,
        ),
      );
    });
    if (options.input !== undefined) {
      child.stdin.end(options.input);
    } else {
      child.stdin.end();
    }
  });
}

export async function probeDuration(file) {
  const {stdout} = await runProcess(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=nw=1:nk=1',
      file,
    ],
    {timeoutMs: 30000},
  );
  const value = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Could not read audio duration from ${file}`);
  }
  return value;
}

export async function probeMedia(file) {
  const {stdout} = await runProcess('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration,size,bit_rate:stream=index,codec_name,codec_type,width,height,pix_fmt,r_frame_rate,sample_rate,channels:stream_disposition=attached_pic',
    '-of',
    'json',
    file,
  ]);
  const parsed = JSON.parse(stdout);
  const streams = parsed.streams ?? [];
  const video = streams.find(
    (s) => s.codec_type === 'video' && !(s.disposition && s.disposition.attached_pic === 1),
  );
  const attachedPic = streams.find(
    (s) => s.codec_type === 'video' && s.disposition && s.disposition.attached_pic === 1,
  );
  const audio = streams.find((s) => s.codec_type === 'audio');
  const format = parsed.format ?? {};
  return {
    duration: Number.parseFloat(format.duration ?? '0'),
    sizeBytes: Number.parseInt(format.size ?? '0', 10),
    bitRate: Number.parseInt(format.bit_rate ?? '0', 10),
    video: video ?? null,
    attachedPic: attachedPic ?? null,
    audio: audio ?? null,
    streams,
  };
}

export async function measureLoudness(file) {
  const {stderr} = await runProcess(
    'ffmpeg',
    [
      '-hide_banner',
      '-nostats',
      '-i',
      file,
      '-af',
      'volumedetect,ebur128=peak=true',
      '-f',
      'null',
      '-',
    ],
    {timeoutMs: 60000, allowFailure: false},
  );
  const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/i);
  const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/i);
  const iMatch = stderr.match(/Integrated loudness:\s*[\s\S]*?I:\s*([-\d.]+)\s*LUFS/i);
  const lraMatch = stderr.match(/Loudness range:\s*[\s\S]*?LRA:\s*([-\d.]+)\s*LU/i);
  const tpMatch = stderr.match(/True peak:\s*[\s\S]*?Peak:\s*([-\d.]+)\s*dBFS/i);
  return {
    meanVolumeDb: meanMatch ? Number.parseFloat(meanMatch[1]) : null,
    maxVolumeDb: maxMatch ? Number.parseFloat(maxMatch[1]) : null,
    integratedLufs: iMatch ? Number.parseFloat(iMatch[1]) : null,
    lraLu: lraMatch ? Number.parseFloat(lraMatch[1]) : null,
    truePeakDbfs: tpMatch ? Number.parseFloat(tpMatch[1]) : null,
  };
}

export function formatLoudness(stats) {
  const parts = [];
  if (stats.meanVolumeDb !== null) parts.push(`mean=${stats.meanVolumeDb.toFixed(1)} dB`);
  if (stats.maxVolumeDb !== null) parts.push(`max=${stats.maxVolumeDb.toFixed(1)} dB`);
  if (stats.integratedLufs !== null) parts.push(`I=${stats.integratedLufs.toFixed(1)} LUFS`);
  if (stats.lraLu !== null) parts.push(`LRA=${stats.lraLu.toFixed(1)} LU`);
  if (stats.truePeakDbfs !== null) parts.push(`TP=${stats.truePeakDbfs.toFixed(1)} dBFS`);
  return parts.join(', ');
}

function findOnPath(name) {
  const dirs = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  const home = process.env.HOME;
  if (home) dirs.push(path.join(home, '.local', 'bin'));
  for (const dir of dirs) {
    const candidate = path.join(dir, name);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      // Keep searching.
    }
  }
  return null;
}

function findPiperVoice() {
  if (process.env.PIPER_VOICE && fs.existsSync(process.env.PIPER_VOICE)) {
    return process.env.PIPER_VOICE;
  }
  const home = process.env.HOME;
  if (!home) return null;
  const candidates = [
    path.join(home, '.local/share/piper-voices'),
    path.join(home, '.local/share/piper'),
  ];
  for (const dir of candidates) {
    if (!fs.existsSync(dir)) continue;
    const stack = [dir];
    while (stack.length) {
      const current = stack.pop();
      let entries = [];
      try {
        entries = fs.readdirSync(current, {withFileTypes: true});
      } catch {
        continue;
      }
      for (const entry of entries) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.isFile() && entry.name.endsWith('.onnx')) {
          return full;
        }
      }
    }
  }
  return null;
}

export function detectTts() {
  const edgeTts = findOnPath('edge-tts');
  const piper = findOnPath('piper');
  const piperVoice = piper ? findPiperVoice() : null;
  return {
    edgeTts,
    piper: piper && piperVoice ? piper : null,
    piperVoice,
  };
}

export function parseSrt(raw) {
  const cues = [];
  const blocks = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  for (const block of blocks) {
    const lines = block.split('\n');
    const timeIndex = lines.findIndex((line) => line.includes('-->'));
    if (timeIndex === -1) continue;
    const timeLine = lines[timeIndex];
    const match = timeLine.match(
      /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/,
    );
    if (!match) continue;
    const toSeconds = (h, m, s, ms) =>
      Number(h) * 3600 +
      Number(m) * 60 +
      Number(s) +
      Number(ms.padEnd(3, '0')) / 1000;
    const start = toSeconds(match[1], match[2], match[3], match[4]);
    const end = toSeconds(match[5], match[6], match[7], match[8]);
    const text = cleanText(lines.slice(timeIndex + 1).join(' '));
    if (!text || end <= start) continue;
    cues.push({start, end, text});
  }
  return cues;
}

function formatTimestamp(seconds, separator) {
  const clamped = Math.max(0, seconds);
  const totalMs = Math.round(clamped * 1000);
  const hours = Math.floor(totalMs / 3600000);
  const minutes = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  const pad = (value, width = 2) => String(value).padStart(width, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}${separator}${pad(ms, 3)}`;
}

export function formatSrtTime(seconds) {
  return formatTimestamp(seconds, ',');
}

export function formatVttTime(seconds) {
  return formatTimestamp(seconds, '.');
}

export function writeSrt(cues, outFile) {
  const body = cues
    .map(
      (cue, index) =>
        `${index + 1}\n${formatSrtTime(cue.start)} --> ${formatSrtTime(cue.end)}\n${cleanText(cue.text)}\n`,
    )
    .join('\n');
  fs.writeFileSync(outFile, body, 'utf8');
}

export function writeVtt(cues, outFile) {
  const body = cues
    .map(
      (cue, index) =>
        `${index + 1}\n${formatVttTime(cue.start)} --> ${formatVttTime(cue.end)}\n${cleanText(cue.text)}\n`,
    )
    .join('\n');
  fs.writeFileSync(outFile, `WEBVTT\n\n${body}`, 'utf8');
}

function estimateCues(text, start, duration) {
  const sentences = cleanText(text)
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const list = sentences.length ? sentences : [cleanText(text)];
  const totalChars = list.reduce((sum, sentence) => sum + sentence.length, 0) || 1;
  let cursor = start;
  return list.map((sentence) => {
    const span = duration * (sentence.length / totalChars);
    const cue = {start: cursor, end: cursor + span, text: sentence};
    cursor += span;
    return cue;
  });
}

function estimateSilentDuration(text) {
  const cleaned = cleanText(text);
  const words = cleaned.split(/\s+/).filter(Boolean).length;
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean).length || 1;
  return Math.max(2.4, words / 2.25 + sentences * 0.25);
}

async function synthesizeEdgeScene(edgeTts, voice, rate, text, outBase, log) {
  const media = `${outBase}.mp3`;
  const subtitles = `${outBase}.srt`;
  const maxAttempts = 8;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      fs.rmSync(media, {force: true});
      fs.rmSync(subtitles, {force: true});
      await runProcess(
        edgeTts,
        [
          '--voice',
          voice,
          `--rate=${rate}`,
          '--text',
          text,
          '--write-media',
          media,
          '--write-subtitles',
          subtitles,
        ],
        {timeoutMs: 60000},
      );
      if (fs.existsSync(media) && fs.statSync(media).size > 512) {
        const duration = await probeDuration(media);
        const cues = fs.existsSync(subtitles)
          ? parseSrt(fs.readFileSync(subtitles, 'utf8'))
          : [];
        return {audioFile: media, duration, cues};
      }
      throw new Error('edge-tts returned empty media');
    } catch (error) {
      if (attempt === maxAttempts) {
        throw error;
      }
      log(
        `  edge-tts retry ${attempt}/${maxAttempts - 1}: ${String(error.message).slice(0, 110)}`,
      );
      await delay(Math.min(6000, 900 * attempt));
    }
  }
  throw new Error('edge-tts failed');
}

async function synthesizePiperScene(piper, voice, text, outBase) {
  const media = `${outBase}.wav`;
  fs.rmSync(media, {force: true});
  await runProcess(piper, ['--model', voice, '--output_file', media], {
    input: `${text}\n`,
    timeoutMs: 120000,
  });
  if (!fs.existsSync(media) || fs.statSync(media).size < 512) {
    throw new Error('piper returned empty media');
  }
  const duration = await probeDuration(media);
  return {audioFile: media, duration, cues: []};
}

export function extractVoiceTexts(lang = 'en') {
  return getLocale(lang).scenes.map((scene) => scene.narration);
}

export async function prepareVoice({lang = 'en', workDir, voiceFile, noTts, log}) {
  const locale = getLocale(lang);
  const scenes = locale.scenes;

  if (voiceFile) {
    const resolved = path.resolve(voiceFile);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Voice file not found: ${resolved}`);
    }
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      const pattern = /^scene-(\d+)\.(mp3|wav|m4a|aac|ogg|flac)$/i;
      const found = new Map();
      for (const name of fs.readdirSync(resolved)) {
        const match = name.match(pattern);
        if (!match) continue;
        const index = Number.parseInt(match[1], 10);
        if (index >= 1 && index <= scenes.length && !found.has(index)) {
          found.set(index, path.join(resolved, name));
        }
      }
      const missing = [];
      for (let i = 1; i <= scenes.length; i += 1) {
        if (!found.has(i)) missing.push(i);
      }
      if (missing.length) {
        throw new Error(
          `Voice directory ${resolved} is missing scene-<n>.<ext> for scene(s): ${missing.join(', ')}`,
        );
      }
      const sceneAudio = [];
      for (let i = 1; i <= scenes.length; i += 1) {
        const audioFile = found.get(i);
        const duration = await probeDuration(audioFile);
        const srtFile = audioFile.replace(/\.[^.]+$/, '.srt');
        const cues = fs.existsSync(srtFile)
          ? parseSrt(fs.readFileSync(srtFile, 'utf8'))
          : [];
        sceneAudio.push({audioFile, duration, cues});
      }
      log(`Using per-scene voice recordings from ${resolved}`);
      return {kind: 'per-scene', sceneAudio, single: null, voiceName: 'custom-per-scene'};
    }
    const duration = await probeDuration(resolved);
    const srtFile = resolved.replace(/\.[^.]+$/, '.srt');
    const cues = fs.existsSync(srtFile)
      ? parseSrt(fs.readFileSync(srtFile, 'utf8'))
      : [];
    log(
      `Using single narration track ${resolved} (${duration.toFixed(2)}s, ${
        cues.length ? `${cues.length} SRT cues` : 'no SRT, proportional captions'
      })`,
    );
    return {
      kind: 'single',
      sceneAudio: null,
      single: {audioFile: resolved, duration, cues},
      voiceName: 'custom-single',
    };
  }

  if (noTts) {
    log('Voice disabled with --no-tts; using instrumental bed and burned-in captions.');
    return {kind: 'silent', reason: 'disabled', voiceName: null};
  }

  const tts = detectTts();
  if (tts.edgeTts) {
    log(
      `Synthesizing ${lang.toUpperCase()} narration with edge-tts voice ${locale.voice} (${locale.rate}).`,
    );
    const ttsDir = path.join(workDir, `tts-${lang}`);
    fs.mkdirSync(ttsDir, {recursive: true});
    try {
      const sceneAudio = [];
      for (let i = 0; i < scenes.length; i += 1) {
        const scene = scenes[i];
        const outBase = path.join(ttsDir, `scene-${i + 1}`);
        const result = await synthesizeEdgeScene(
          tts.edgeTts,
          locale.voice,
          locale.rate,
          scene.narration,
          outBase,
          log,
        );
        log(`  scene ${i + 1}/${scenes.length} ${result.duration.toFixed(2)}s`);
        sceneAudio.push(result);
      }
      return {kind: 'per-scene', sceneAudio, single: null, voiceName: locale.voice};
    } catch (error) {
      log(`edge-tts failed after retries: ${String(error.message).slice(0, 180)}`);
      if (tts.piper && tts.piperVoice && lang === 'en') {
        log('Trying piper fallback for narration.');
        try {
          const sceneAudio = [];
          for (let i = 0; i < scenes.length; i += 1) {
            const outBase = path.join(ttsDir, `scene-${i + 1}-piper`);
            const result = await synthesizePiperScene(
              tts.piper,
              tts.piperVoice,
              scenes[i].narration,
              outBase,
            );
            log(`  piper scene ${i + 1}/${scenes.length} ${result.duration.toFixed(2)}s`);
            sceneAudio.push(result);
          }
          return {kind: 'per-scene', sceneAudio, single: null, voiceName: 'piper'};
        } catch (piperError) {
          log(`piper failed: ${String(piperError.message).slice(0, 160)}`);
        }
      }
      return {kind: 'silent', reason: 'tts-failed', voiceName: null};
    }
  }

  if (tts.piper && tts.piperVoice && lang === 'en') {
    log(`Synthesizing narration with piper (${tts.piperVoice}).`);
    const ttsDir = path.join(workDir, `tts-${lang}`);
    fs.mkdirSync(ttsDir, {recursive: true});
    try {
      const sceneAudio = [];
      for (let i = 0; i < scenes.length; i += 1) {
        const outBase = path.join(ttsDir, `scene-${i + 1}-piper`);
        const result = await synthesizePiperScene(
          tts.piper,
          tts.piperVoice,
          scenes[i].narration,
          outBase,
        );
        log(`  piper scene ${i + 1}/${scenes.length} ${result.duration.toFixed(2)}s`);
        sceneAudio.push(result);
      }
      return {kind: 'per-scene', sceneAudio, single: null, voiceName: 'piper'};
    } catch (error) {
      log(`piper failed: ${String(error.message).slice(0, 160)}`);
      return {kind: 'silent', reason: 'tts-failed', voiceName: null};
    }
  }

  log('No edge-tts or piper voice found; using silent fallback with instrumental bed and burned-in captions.');
  return {kind: 'silent', reason: 'not-installed', voiceName: null};
}

function normalizeSceneCues(cues, audioStart, sceneStart, sceneEnd) {
  const minStart = sceneStart + 0.04;
  const maxEnd = sceneEnd - 0.06;
  return cues
    .map((cue) => {
      const start = Math.max(minStart, audioStart + cue.start);
      const end = Math.min(maxEnd, audioStart + cue.end);
      return {start, end, text: cleanText(cue.text)};
    })
    .filter((cue) => cue.text.length > 0 && cue.end > cue.start + 0.08);
}

export function buildTimeline({lang = 'en', voice}) {
  const scenes = getLocale(lang).scenes;
  const scenesOut = [];
  const captions = [];
  let duration = 0;

  if (voice.kind === 'single') {
    const weights = scenes.map(
      (scene) => scene.narration.replace(/\s+/g, '').length || 1,
    );
    const weightSum = weights.reduce((sum, value) => sum + value, 0);
    const audioDuration = voice.single.duration;
    let cursor = SINGLE_LEAD;
    for (let i = 0; i < scenes.length; i += 1) {
      const scene = scenes[i];
      const segment = (audioDuration * weights[i]) / weightSum;
      const start = i === 0 ? 0 : cursor;
      const audioStart = cursor;
      const end =
        i === scenes.length - 1 ? cursor + segment + SINGLE_TAIL : cursor + segment;
      cursor += segment;
      let cues = [];
      if (voice.single.cues.length) {
        const overlapping = voice.single.cues
          .filter((cue) => cue.end > audioStart && cue.start < audioStart + segment)
          .map((cue) => ({
            start: Math.max(cue.start, audioStart) - audioStart,
            end: Math.min(cue.end, audioStart + segment) - audioStart,
            text: cue.text,
          }));
        cues = normalizeSceneCues(overlapping, audioStart, start, end);
      } else {
        const estimated = estimateCues(scene.narration, audioStart, segment);
        cues = normalizeSceneCues(
          estimated.map((cue) => ({
            start: cue.start - audioStart,
            end: cue.end - audioStart,
            text: cue.text,
          })),
          audioStart,
          start,
          end,
        );
      }
      scenesOut.push({
        ...scene,
        index: i,
        start,
        end,
        duration: end - start,
        audioStart,
        audioDuration: segment,
        audioFile: i === 0 ? voice.single.audioFile : null,
        cues,
      });
      captions.push(...cues);
    }
    duration = cursor + SINGLE_TAIL;
    if (voice.single.cues.length) {
      const offset = SINGLE_LEAD;
      const mapped = voice.single.cues
        .map((cue) => {
          const start = Math.max(0.04, offset + cue.start);
          const end = Math.min(duration - 0.06, offset + cue.end);
          return {start, end, text: cleanText(cue.text)};
        })
        .filter((cue) => cue.end > cue.start + 0.08);
      captions.length = 0;
      captions.push(...mapped);
    }
    return {
      lang,
      mode: 'single',
      voiceName: voice.voiceName ?? null,
      scenes: scenesOut,
      captions,
      duration,
      audioTracks: voice.single.audioFile
        ? [
            {
              file: voice.single.audioFile,
              start: SINGLE_LEAD,
              duration: audioDuration,
            },
          ]
        : [],
    };
  }

  let cursor = 0;
  const audioTracks = [];
  for (let i = 0; i < scenes.length; i += 1) {
    const scene = scenes[i];
    let audioDuration;
    let audioFile = null;
    let rawCues = [];
    if (voice.kind === 'per-scene') {
      const entry = voice.sceneAudio[i];
      audioDuration = entry.duration;
      audioFile = entry.audioFile;
      rawCues = entry.cues ?? [];
    } else {
      audioDuration = estimateSilentDuration(scene.narration);
    }
    const sceneDuration = SCENE_LEAD + audioDuration + SCENE_TAIL;
    const start = cursor;
    const end = cursor + sceneDuration;
    const audioStart = start + SCENE_LEAD;
    let cues;
    if (rawCues.length) {
      cues = normalizeSceneCues(rawCues, audioStart, start, end);
    } else {
      const estimated = estimateCues(scene.narration, 0, audioDuration);
      cues = normalizeSceneCues(estimated, audioStart, start, end);
    }
    scenesOut.push({
      ...scene,
      index: i,
      start,
      end,
      duration: sceneDuration,
      audioStart,
      audioDuration,
      audioFile,
      cues,
    });
    captions.push(...cues);
    if (audioFile) {
      audioTracks.push({file: audioFile, start: audioStart, duration: audioDuration});
    }
    cursor = end;
  }
  duration = cursor;
  return {
    lang,
    mode: voice.kind,
    voiceName: voice.voiceName ?? null,
    scenes: scenesOut,
    captions,
    duration,
    audioTracks,
  };
}

/**
 * Deterministic 48 kHz stereo fintech instrumental bed (~92 BPM).
 * Layers:
 *   1. Soft detuned chord pad with warm stereo spread (Cmaj9 - Am9 - Fmaj9 - G6add9)
 *   2. Gentle electric-piano / pluck arpeggio synced to 92 BPM
 *   3. Subtle warm low pulse on beats 1 and 3
 *   4. Resolved harmonic cadence (Fmaj9 -> G6add9 -> Cmaj9) synced to the final logo outro
 *   5. Gentle two-pole low-pass smoothing + warm loudness scaling
 */
export function generateAmbientWav(durationSec, outFile, options = {}) {
  const sampleRate = 48000;
  const frames = Math.ceil(durationSec * sampleRate);
  const channels = 2;
  const bpm = 92;
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;
  const chordLen = barSec * 2;
  const twoPi = Math.PI * 2;
  const outroStartSec =
    typeof options.outroStartSec === 'number' && Number.isFinite(options.outroStartSec)
      ? Math.max(0, Math.min(durationSec - 3.5, options.outroStartSec))
      : Math.max(0, durationSec - 7.0);

  // Progression: Cmaj9, Am9, Fmaj9, G6add9 (calm, warm, modern fintech palette)
  const loopChords = [
    {bass: 65.41, pad: [130.81, 196.0, 246.94, 293.66, 329.63], arp: [261.63, 329.63, 392.0, 493.88, 587.33, 392.0, 493.88, 329.63]},
    {bass: 55.0, pad: [110.0, 164.81, 196.0, 246.94, 261.63], arp: [220.0, 261.63, 329.63, 392.0, 493.88, 329.63, 392.0, 261.63]},
    {bass: 87.31, pad: [174.61, 220.0, 261.63, 329.63, 392.0], arp: [261.63, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63, 261.63]},
    {bass: 98.0, pad: [146.83, 196.0, 246.94, 293.66, 329.63], arp: [246.94, 293.66, 392.0, 440.0, 493.88, 392.0, 293.66, 329.63]},
  ];
  const outroChords = [
    // Fmaj9 (warm lift)
    {bass: 87.31, pad: [174.61, 220.0, 261.63, 329.63, 392.0], arp: [261.63, 329.63, 440.0, 523.25]},
    // G6add9 (gentle tension)
    {bass: 98.0, pad: [146.83, 196.0, 246.94, 293.66, 329.63], arp: [246.94, 293.66, 392.0, 493.88]},
    // Cmaj9 (warm resolved tonic cadence)
    {bass: 65.41, pad: [130.81, 196.0, 246.94, 293.66, 329.63, 392.0], arp: [261.63, 329.63, 392.0, 523.25]},
  ];

  // Build chord event timeline up to outro, then resolve cleanly on the final logo outro.
  const chordEvents = [];
  let cursor = 0;
  let idx = 0;
  while (cursor + chordLen * 0.72 < outroStartSec) {
    const c = loopChords[idx % loopChords.length];
    chordEvents.push({start: cursor, end: Math.min(outroStartSec, cursor + chordLen), chord: c, isFinal: false});
    cursor += chordLen;
    idx += 1;
  }
  if (cursor < outroStartSec) {
    const c = loopChords[idx % loopChords.length];
    chordEvents.push({start: cursor, end: outroStartSec, chord: c, isFinal: false});
  }
  const outroSpan = Math.max(3.5, durationSec - outroStartSec);
  const fEnd = outroStartSec + outroSpan * 0.24;
  const gEnd = outroStartSec + outroSpan * 0.48;
  chordEvents.push({start: outroStartSec, end: fEnd, chord: outroChords[0], isFinal: false});
  chordEvents.push({start: fEnd, end: gEnd, chord: outroChords[1], isFinal: false});
  chordEvents.push({start: gEnd, end: durationSec, chord: outroChords[2], isFinal: true});

  // Precompute soft electric-piano / pluck note events synchronized to 92 BPM.
  const stepSec = beatSec * 0.5;
  const arpNotes = [];
  let stepIdx = 0;
  for (const ev of chordEvents) {
    if (ev.isFinal) {
      // Final resolved arpeggio flourish into sustained tonic pad.
      const finalOffsets = [0, 0.24, 0.52, 0.88];
      ev.chord.arp.forEach((freq, i) => {
        const start = ev.start + finalOffsets[i];
        if (start < durationSec - 0.6) {
          arpNotes.push({
            start,
            freq,
            dur: Math.max(1.8, durationSec - start),
            amp: i === finalOffsets.length - 1 ? 0.34 : 0.25,
            pan: (i - 1.5) * 0.22,
          });
        }
      });
      break;
    }
    let tNote = ev.start;
    let localStep = 0;
    while (tNote < ev.end - 0.08) {
      // Gentle breathing pattern: play most eighth-note slots, leave light space on beat 4.5.
      const skip = localStep % 8 === 6 && stepIdx % 16 !== 14;
      if (!skip) {
        const freq = ev.chord.arp[localStep % ev.chord.arp.length];
        const accent = localStep % 4 === 0 ? 1.0 : localStep % 2 === 0 ? 0.82 : 0.64;
        arpNotes.push({
          start: tNote,
          freq,
          dur: Math.min(1.65, beatSec * 2.1),
          amp: 0.22 * accent,
          pan: Math.sin(stepIdx * 0.9) * 0.38,
        });
      }
      tNote += stepSec;
      localStep += 1;
      stepIdx += 1;
    }
  }

  // Float buffers for clean filtering and normalization.
  const leftBuf = new Float32Array(frames);
  const rightBuf = new Float32Array(frames);
  const chordOverlap = 0.95;

  // 1. Warm detuned stereo chord pad
  for (let ei = 0; ei < chordEvents.length; ei += 1) {
    const ev = chordEvents[ei];
    const startFrame = Math.max(0, Math.floor(Math.max(0, ev.start - 0.15) * sampleRate));
    const endFrame = Math.min(
      frames,
      Math.ceil((ev.isFinal ? durationSec : ev.end + chordOverlap) * sampleRate),
    );
    const padNotes = ev.chord.pad;
    const dur = ev.end - ev.start;
    for (let f = startFrame; f < endFrame; f += 1) {
      const t = f / sampleRate;
      const local = t - ev.start;
      let env = 1;
      if (local < chordOverlap) {
        const x = Math.max(0, Math.min(1, (local + 0.15) / (chordOverlap + 0.15)));
        env *= x * x * (3 - 2 * x);
      }
      if (!ev.isFinal && local > dur) {
        const x = Math.max(0, Math.min(1, 1 - (local - dur) / chordOverlap));
        env *= x * x * (3 - 2 * x);
      }
      if (ev.isFinal && local > dur - 0.2) {
        env *= 1;
      }
      let l = 0;
      let r = 0;
      for (let n = 0; n < padNotes.length; n += 1) {
        const freq = padNotes[n];
        const detune = 0.0038 + (n % 2) * 0.0014;
        const phase = (ei * 3.1 + n * 1.13) % twoPi;
        const w = 1 / (1 + n * 0.28);
        const sL =
          Math.sin(twoPi * freq * (1 - detune) * t + phase) +
          0.22 * Math.sin(twoPi * freq * 2 * (1 - detune * 0.6) * t + phase * 1.3);
        const sR =
          Math.sin(twoPi * freq * (1 + detune) * t + phase + 0.45) +
          0.2 * Math.sin(twoPi * freq * 2 * (1 + detune * 0.6) * t + phase + 0.8);
        l += sL * w;
        r += sR * w;
      }
      const lfo = 0.88 + 0.12 * Math.sin(twoPi * 0.11 * t);
      const gain = 0.145 * env * lfo;
      leftBuf[f] += l * gain;
      rightBuf[f] += r * gain;
    }
  }

  // 2. Gentle electric-piano / pluck arpeggio
  for (const note of arpNotes) {
    const startFrame = Math.max(0, Math.floor(note.start * sampleRate));
    const endFrame = Math.min(frames, Math.ceil((note.start + note.dur) * sampleRate));
    const attack = 0.012;
    const decayRate = 3.2 / note.dur;
    const panL = Math.cos(((note.pan + 1) * Math.PI) / 4);
    const panR = Math.sin(((note.pan + 1) * Math.PI) / 4);
    for (let f = startFrame; f < endFrame; f += 1) {
      const local = f / sampleRate - note.start;
      const att = local < attack ? local / attack : 1;
      const bodyEnv = Math.exp(-local * decayRate);
      const overtoneEnv = Math.exp(-local * decayRate * 2.4);
      const tone =
        Math.sin(twoPi * note.freq * local) * 0.78 +
        Math.sin(twoPi * note.freq * 2 * local) * 0.24 * overtoneEnv +
        Math.sin(twoPi * note.freq * 3 * local) * 0.07 * overtoneEnv * overtoneEnv;
      const v = tone * att * bodyEnv * note.amp;
      leftBuf[f] += v * panL;
      rightBuf[f] += v * panR;
    }
  }

  // 3. Subtle warm low pulse (~92 BPM on beats 1 and 3, plus sustained root on final cadence)
  for (let ei = 0; ei < chordEvents.length; ei += 1) {
    const ev = chordEvents[ei];
    const bassFreq = ev.chord.bass;
    if (ev.isFinal) {
      const startFrame = Math.max(0, Math.floor(ev.start * sampleRate));
      const endFrame = frames;
      for (let f = startFrame; f < endFrame; f += 1) {
        const local = f / sampleRate - ev.start;
        const att = Math.min(1, local / 0.08);
        const rel = Math.exp(-local * 0.42);
        const sub =
          Math.sin(twoPi * bassFreq * local) * 0.8 +
          Math.sin(twoPi * bassFreq * 2 * local) * 0.18;
        const v = sub * att * rel * 0.22;
        leftBuf[f] += v;
        rightBuf[f] += v;
      }
      continue;
    }
    let pulseTime = ev.start;
    const pulsePeriod = beatSec * 2;
    while (pulseTime < ev.end - 0.12) {
      const startFrame = Math.max(0, Math.floor(pulseTime * sampleRate));
      const pulseDur = Math.min(pulsePeriod * 0.92, ev.end - pulseTime);
      const endFrame = Math.min(frames, Math.ceil((pulseTime + pulseDur) * sampleRate));
      for (let f = startFrame; f < endFrame; f += 1) {
        const local = f / sampleRate - pulseTime;
        const att = Math.min(1, local / 0.035);
        const rel = Math.exp(-local * 2.1);
        const sub =
          Math.sin(twoPi * bassFreq * local) * 0.82 +
          Math.sin(twoPi * bassFreq * 2 * local) * 0.16;
        const v = sub * att * rel * 0.21;
        leftBuf[f] += v;
        rightBuf[f] += v;
      }
      pulseTime += pulsePeriod;
    }
  }

  // 4. Gentle two-stage one-pole low-pass filter (~1800 Hz warmth) + master fade
  const cutoffHz = 1850;
  const rc = 1 / (twoPi * cutoffHz);
  const dt = 1 / sampleRate;
  const alpha = dt / (rc + dt);
  let lpL1 = 0;
  let lpL2 = 0;
  let lpR1 = 0;
  let lpR2 = 0;
  let peak = 0.0001;
  for (let f = 0; f < frames; f += 1) {
    const t = f / sampleRate;
    lpL1 += alpha * (leftBuf[f] - lpL1);
    lpL2 += alpha * (lpL1 - lpL2);
    lpR1 += alpha * (rightBuf[f] - lpR1);
    lpR2 += alpha * (lpR1 - lpR2);
    const fadeIn = Math.min(1, t / 0.75);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 1.8));
    const env = fadeIn * fadeIn * (3 - 2 * fadeIn) * (fadeOut * fadeOut * (3 - 2 * fadeOut));
    const l = lpL2 * env;
    const r = lpR2 * env;
    leftBuf[f] = l;
    rightBuf[f] = r;
    const abs = Math.max(Math.abs(l), Math.abs(r));
    if (abs > peak) peak = abs;
  }

  // 5. Normalize raw bed to a warm, clearly audible -2.5 dBFS peak with soft tanh headroom.
  const targetPeak = 0.75;
  const normGain = targetPeak / peak;
  const data = Buffer.alloc(frames * channels * 2);
  for (let f = 0; f < frames; f += 1) {
    const l = Math.tanh(leftBuf[f] * normGain * 1.05) / Math.tanh(1.05);
    const r = Math.tanh(rightBuf[f] * normGain * 1.05) / Math.tanh(1.05);
    const offset = f * channels * 2;
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l)) * 32767), offset);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r)) * 32767), offset + 2);
  }

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * channels * 2, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  fs.writeFileSync(outFile, Buffer.concat([header, data]));
}

export async function buildMasterAudio({timeline, workDir, musicFile = null, log}) {
  const langTag = timeline.lang ?? 'en';
  const audioOut = path.join(workDir, `master-audio-${langTag}.m4a`);
  let bedFile;
  let loopMusic = false;

  if (musicFile) {
    const resolvedMusic = path.resolve(musicFile);
    if (!fs.existsSync(resolvedMusic)) {
      throw new Error(`Music file not found: ${resolvedMusic}`);
    }
    bedFile = resolvedMusic;
    loopMusic = true;
    log(`Using custom music file override: ${resolvedMusic}`);
  } else {
    bedFile = path.join(workDir, `instrumental-${langTag}.wav`);
    const lastScene = timeline.scenes[timeline.scenes.length - 1];
    const outroStartSec = lastScene ? lastScene.start : Math.max(0, timeline.duration - 7.0);
    log(
      `Synthesizing deterministic 48kHz stereo instrumental bed (92 BPM, cadence at ${outroStartSec.toFixed(2)}s).`,
    );
    generateAmbientWav(timeline.duration, bedFile, {outroStartSec});
  }

  const bedStats = await measureLoudness(bedFile);
  log(`Instrumental bed loudness: ${formatLoudness(bedStats)}`);

  const tracks = timeline.audioTracks;
  const args = ['-y'];
  for (const track of tracks) {
    args.push('-i', track.file);
  }
  if (loopMusic) {
    args.push('-stream_loop', '-1');
  }
  args.push('-i', bedFile);

  const filters = [];
  const musicIndex = tracks.length;
  const fadeOutStart = Math.max(0, timeline.duration - 2.0);
  const musicGain = tracks.length ? '0.46' : '0.88';

  filters.push(
    `[${musicIndex}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${timeline.duration.toFixed(3)},asetpts=PTS-STARTPTS,volume=${musicGain},afade=t=in:st=0:d=0.9,afade=t=out:st=${fadeOutStart.toFixed(3)}:d=2.0[mus_pre]`,
  );

  if (tracks.length) {
    tracks.forEach((track, index) => {
      const delayMs = Math.max(0, Math.round(track.start * 1000));
      filters.push(
        `[${index}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay=${delayMs}|${delayMs},apad=whole_dur=${timeline.duration.toFixed(3)}[n${index}]`,
      );
    });
    const labels = tracks.map((_, index) => `[n${index}]`).join('');
    // Combine voice tracks onto a single narration bus and split for sidechain ducking.
    filters.push(
      `${labels}amix=inputs=${tracks.length}:normalize=0:dropout_transition=0,volume=1.18,asplit=2[vox][vox_sc]`,
    );
    // Sidechain ducking: music stays clearly audible during intro, pauses, and outro,
    // and ducks smoothly beneath active narration without masking voice clarity.
    filters.push(
      '[mus_pre][vox_sc]sidechaincompress=threshold=0.025:ratio=5:attack=45:release=360:makeup=1[mus_duck]',
    );
    filters.push(
      '[vox][mus_duck]amix=inputs=2:normalize=0:dropout_transition=0,alimiter=limit=0.95,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]',
    );
  } else {
    filters.push(
      '[mus_pre]alimiter=limit=0.95,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]',
    );
  }

  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[aout]',
    '-t',
    timeline.duration.toFixed(3),
    '-ar',
    '48000',
    '-ac',
    '2',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    audioOut,
  );
  await runProcess('ffmpeg', args, {timeoutMs: 180000});

  const masterStats = await measureLoudness(audioOut);
  const modeLabel = tracks.length ? 'voice + sidechain-ducked instrumental' : 'instrumental only';
  log(`Mixed master audio (${timeline.duration.toFixed(2)}s, ${modeLabel}).`);
  log(`Master audio loudness: ${formatLoudness(masterStats)}`);
  return {audioFile: audioOut, bedStats, masterStats};
}
