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

// 95 -> "1:35", for the "jump to the answer" button.
export function clockTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// A normal link for people who'd rather watch on YouTube itself.
export function youTubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}
