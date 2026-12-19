import { describe, expect, it } from 'vitest';
import { answerAtSeconds, clockTime, isValidYouTubeId, youTubeEmbedUrl, youTubeWatchUrl } from './youtube';

describe('isValidYouTubeId', () => {
  it('accepts a real-looking 11 character ID', () => {
    expect(isValidYouTubeId('dQw4w9WgXcQ')).toBe(true);
    expect(isValidYouTubeId('a-b_c123XYZ')).toBe(true);
  });

  it('rejects empty, missing, wrong length and pasted URLs', () => {
    expect(isValidYouTubeId('')).toBe(false);
    expect(isValidYouTubeId(undefined)).toBe(false);
    expect(isValidYouTubeId(null)).toBe(false);
    expect(isValidYouTubeId('dQw4w9WgXc')).toBe(false); // 10 characters
    expect(isValidYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe(false);
  });
});

describe('YouTube URLs', () => {
  it('embeds from the privacy-enhanced nocookie domain', () => {
    expect(youTubeEmbedUrl('dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1');
  });

  it('builds a normal watch link', () => {
    expect(youTubeWatchUrl('dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  });
});

describe('jump to the answer', () => {
  it('adds a start time only when it makes sense', () => {
    expect(youTubeEmbedUrl('dQw4w9WgXcQ', 95)).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&start=95');
    expect(youTubeEmbedUrl('dQw4w9WgXcQ', 0)).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1');
    expect(youTubeEmbedUrl('dQw4w9WgXcQ', 2.5)).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1');
  });

  it('writes seconds as a clock', () => {
    expect(clockTime(95)).toBe('1:35');
    expect(clockTime(7)).toBe('0:07');
  });

  it('adds hours for times of an hour or more', () => {
    expect(clockTime(3600)).toBe('1:00:00');
    expect(clockTime(3750)).toBe('1:02:30');
    expect(clockTime(3599)).toBe('59:59');
  });

  it('reads answer_at as seconds or as a YouTube-style time', () => {
    expect(answerAtSeconds(65)).toBe(65);
    expect(answerAtSeconds(0)).toBe(0);
    expect(answerAtSeconds('1:05')).toBe(65);
    expect(answerAtSeconds('0:07')).toBe(7);
    expect(answerAtSeconds('1:02:30')).toBe(3750);
  });

  it('rejects answer_at values that are not a real time', () => {
    expect(answerAtSeconds('1:75')).toBeNull(); // seconds go up to 59
    expect(answerAtSeconds('1:75:00')).toBeNull(); // so do minutes after an hour
    expect(answerAtSeconds('abc')).toBeNull();
    expect(answerAtSeconds('')).toBeNull();
    expect(answerAtSeconds('-1:05')).toBeNull();
    expect(answerAtSeconds(-5)).toBeNull();
    expect(answerAtSeconds(2.5)).toBeNull();
  });
});

// ---------- Bug hunt (Dec 2026) ----------
// youtube_id must be the bare ID. These are the ways a whole address usually gets pasted
// by mistake; each one must be refused, so the build stops with the "11 character ID" message.
describe('pasted YouTube addresses are refused', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=30s',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'dQw4w9WgXcQ?si=abc',
    ' dQw4w9WgXcQ', // a space in front
    'dQw4w9WgXcQ1', // 12 characters
    'dQw4w9WgXc!', // a character an ID never has
  ])('%s', (pasted) => {
    expect(isValidYouTubeId(pasted)).toBe(false);
  });
});

describe('answer_at edge cases', () => {
  it('accepts the smallest and largest real times', () => {
    expect(answerAtSeconds('0:00')).toBe(0);
    expect(answerAtSeconds('59:59')).toBe(3599);
    expect(answerAtSeconds('1:00:00')).toBe(3600);
    expect(answerAtSeconds('90:00')).toBe(5400); // no hours part: minutes may go past 59, like YouTube allows
  });

  it('refuses one-digit seconds, spaces and NaN', () => {
    expect(answerAtSeconds('1:5')).toBeNull();
    expect(answerAtSeconds(' 1:05')).toBeNull();
    expect(answerAtSeconds('1:05 ')).toBeNull();
    expect(answerAtSeconds(Number.NaN)).toBeNull();
  });

  it('round-trips: clockTime of the seconds gives back the same text', () => {
    for (const text of ['0:07', '1:05', '59:59', '1:00:00', '1:02:30']) {
      expect(clockTime(answerAtSeconds(text) as number)).toBe(text);
    }
  });

  it('never adds a start time that is not a whole positive number', () => {
    expect(youTubeEmbedUrl('dQw4w9WgXcQ', -5)).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1');
    expect(youTubeEmbedUrl('dQw4w9WgXcQ', Number.NaN)).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1');
  });
});
