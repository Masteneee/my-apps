// Pure helpers for the YouTube embed. No browser code, so Vitest can test them.

// Every YouTube video ID is exactly 11 characters: letters, digits, "-" or "_".
// Checking it stops a typo (or a whole pasted URL) from building a broken embed.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export function isValidYouTubeId(id: string | undefined | null): id is string {
  return typeof id === 'string' && YOUTUBE_ID.test(id);
}

// youtube-nocookie.com is YouTube's "privacy-enhanced mode": it doesn't set tracking
// cookies until the visitor actually plays the video.
// autoplay=1 is fine here because the iframe only appears after the visitor clicked "Play".
// `start` (seconds) opens the video at that moment, for "jump to the answer".
export function youTubeEmbedUrl(id: string, start?: number): string {
  const from = start && Number.isInteger(start) && start > 0 ? `&start=${start}` : '';
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1${from}`;
}

// 95 -> "1:35" and 3750 -> "1:02:30", like YouTube shows times, for the "jump to the answer" button.
export function clockTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = String(seconds % 60).padStart(2, '0');
  if (hours === 0) return `${minutes}:${secs}`;
  // With hours in front, minutes need two digits too: "1:02:30", not "1:2:30".
  return `${hours}:${String(minutes).padStart(2, '0')}:${secs}`;
}

// answer_at can be written as seconds (65) or the way YouTube shows it ("1:05", "1:02:30").
// This turns either one into seconds, or returns null when it isn't a real time.
// The pattern reads: an optional "hours:" part, then "minutes:", then exactly two digits of seconds.
const CLOCK = /^(?:(\d+):)?(\d+):(\d{2})$/;

export function answerAtSeconds(value: number | string): number | null {
  // isSafeInteger (bug hunt 4): 1e21 is a whole number too, but far past what a
  // computer counts exactly; the button would show "277777777777777800:46:40".
  if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : null;
  const match = CLOCK.exec(value);
  if (!match) return null; // "abc", "", "-1:05", "65" as text...
  const hours = Number(match[1] ?? 0); // ?? 0: no hours part written means 0 hours
  const minutes = Number(match[2]);
  const secs = Number(match[3]);
  if (secs > 59) return null; // "1:75" is not a real time
  // Without an hours part, minutes may go past 59: "75:00" means 75 minutes.
  if (match[1] !== undefined && minutes > 59) return null; // after an hour, minutes stop at 59 too
  const total = hours * 3600 + minutes * 60 + secs;
  // 400 digits of minutes is Infinity seconds, which the button would show as "Infinity:NaN:NaN".
  return Number.isSafeInteger(total) ? total : null;
}

// A normal link for people who'd rather watch on YouTube itself.
export function youTubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}
