import {after, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_VIDEO_BYTES,
  MediaVaultError,
  clearAllMediaAttachments,
  formatMediaSeconds,
  formatMediaSize,
  listMediaAttachments,
  sanitizeMediaNote,
  sanitizeMediaTitle,
  sanitizeTrimRange,
  validateMediaFile,
} from './mediaVaultService';

const originalIndexedDb = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');

after(() => {
  if (originalIndexedDb) Object.defineProperty(globalThis, 'indexedDB', originalIndexedDb);
  else Reflect.deleteProperty(globalThis, 'indexedDB');
});

describe('mediaVaultService', () => {
  it('accepts the supported image, audio, and video formats within their limits', () => {
    const formats = [
      {name: 'photo.png', type: 'image/png', size: MAX_IMAGE_BYTES, kind: 'image'},
      {name: 'photo.jpg', type: 'image/jpeg', size: 100, kind: 'image'},
      {name: 'photo.webp', type: 'image/webp', size: 100, kind: 'image'},
      {name: 'voice.mp3', type: 'audio/mpeg', size: MAX_AUDIO_BYTES, kind: 'audio'},
      {name: 'voice.m4a', type: 'audio/mp4', size: 100, kind: 'audio'},
      {name: 'voice.wav', type: 'audio/wav', size: 100, kind: 'audio'},
      {name: 'voice.webm', type: 'audio/webm', size: 100, kind: 'audio'},
      {name: 'voice.ogg', type: 'audio/ogg', size: 100, kind: 'audio'},
      {name: 'clip.mp4', type: 'video/mp4', size: 100, kind: 'video'},
      {name: 'clip.webm', type: 'video/webm', size: 100, kind: 'video'},
      {name: 'clip.mov', type: 'video/quicktime', size: MAX_VIDEO_BYTES, kind: 'video'},
    ] as const;

    for (const format of formats) {
      const result = validateMediaFile(format);
      assert.equal(result.ok, true, format.type);
      if (result.ok) {
        assert.equal(result.kind, format.kind);
        assert.equal(result.mimeType, format.type);
      }
    }
  });

  it('rejects SVG, HTML, empty files, unknown types, and files above each limit', () => {
    assert.deepEqual(validateMediaFile({name: 'image.svg', type: 'image/svg+xml', size: 10}), {
      ok: false,
      code: 'unsupported_type',
    });
    assert.deepEqual(validateMediaFile({name: 'page.html', type: 'text/html', size: 10}), {
      ok: false,
      code: 'unsupported_type',
    });
    assert.deepEqual(validateMediaFile({name: 'empty.png', type: 'image/png', size: 0}), {
      ok: false,
      code: 'empty_file',
    });
    assert.deepEqual(validateMediaFile({name: 'photo.png', type: 'application/octet-stream', size: 10}), {
      ok: false,
      code: 'unsupported_type',
    });
    assert.deepEqual(validateMediaFile({name: 'photo.png', type: 'image/png', size: MAX_IMAGE_BYTES + 1}), {
      ok: false,
      code: 'file_too_large',
      maxBytes: MAX_IMAGE_BYTES,
    });
    assert.deepEqual(validateMediaFile({name: 'voice.mp3', type: 'audio/mpeg', size: MAX_AUDIO_BYTES + 1}), {
      ok: false,
      code: 'file_too_large',
      maxBytes: MAX_AUDIO_BYTES,
    });
    assert.deepEqual(validateMediaFile({name: 'clip.mp4', type: 'video/mp4', size: MAX_VIDEO_BYTES + 1}), {
      ok: false,
      code: 'file_too_large',
      maxBytes: MAX_VIDEO_BYTES,
    });
  });

  it('uses only safe extension fallback when the file type is empty', () => {
    assert.deepEqual(validateMediaFile({name: 'folder/PHOTO.JPEG', type: '', size: 100}), {
      ok: true,
      kind: 'image',
      mimeType: 'image/jpeg',
    });
    assert.deepEqual(validateMediaFile({name: 'recording.m4a', type: ' ', size: 100}), {
      ok: true,
      kind: 'audio',
      mimeType: 'audio/mp4',
    });
    assert.deepEqual(validateMediaFile({name: 'page.html', type: '', size: 100}), {
      ok: false,
      code: 'unsupported_type',
    });
    assert.deepEqual(validateMediaFile({name: 'image.svg', type: '', size: 100}), {
      ok: false,
      code: 'unsupported_type',
    });
  });

  it('sanitizes titles and notes and applies their length limits', () => {
    assert.equal(sanitizeMediaTitle('  First\n  image  ', 'photo.png'), 'First image');
    assert.equal(sanitizeMediaTitle('  ', 'folder/holiday photo.jpg'), 'holiday photo');
    assert.equal(sanitizeMediaTitle('x'.repeat(MAX_TITLE_LENGTH + 10), 'photo.png').length, MAX_TITLE_LENGTH);
    assert.equal(sanitizeMediaNote(' hello\u0000\r\n  there '), 'hello\n there');
    assert.equal(sanitizeMediaNote('n'.repeat(MAX_NOTE_LENGTH + 10)).length, MAX_NOTE_LENGTH);
  });

  it('normalizes trim ranges to finite values and known durations', () => {
    assert.deepEqual(sanitizeTrimRange(2.5, 20, 10), {trimStartSec: 2.5, trimEndSec: 10});
    assert.deepEqual(sanitizeTrimRange(-1, 8, 10), {trimEndSec: 8});
    assert.deepEqual(sanitizeTrimRange(3, 2, 10), {});
    assert.deepEqual(sanitizeTrimRange(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN), {});
    assert.deepEqual(sanitizeTrimRange(12, 15, 10), {});
    assert.deepEqual(sanitizeTrimRange(undefined, 5, undefined), {trimEndSec: 5});
  });

  it('formats file sizes and durations for display', () => {
    assert.equal(formatMediaSize(1536, 'en'), '1.5 KB');
    assert.equal(formatMediaSize(1536, 'es'), '1,5 KB');
    assert.equal(formatMediaSize(-1, 'en'), '0 B');
    assert.equal(formatMediaSeconds(9), '00:09');
    assert.equal(formatMediaSeconds(65.9), '01:05');
    assert.equal(formatMediaSeconds(Number.NaN), '00:00');
  });

  it('clears safely when local media storage is unavailable', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {configurable: true, value: undefined});
    await assert.doesNotReject(clearAllMediaAttachments());
    await assert.rejects(
      listMediaAttachments(),
      (error: unknown) => error instanceof MediaVaultError && error.code === 'unavailable',
    );
  });
});
