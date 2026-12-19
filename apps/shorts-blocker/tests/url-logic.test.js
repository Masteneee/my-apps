import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
// url-logic.js uses module.exports (see the comment at its top), so we import
// the whole object and pull the functions out of it.
import ShortsUrl from '../src/url-logic.js';

const { getShortsId, isShortsUrl, shortsToWatchUrl } = ShortsUrl;

const ID = 'dQw4w9WgXcQ'; // a valid 11-character video ID

describe('getShortsId', () => {
  it('reads the ID from a full Shorts URL', () => {
    expect(getShortsId(`https://www.youtube.com/shorts/${ID}`)).toBe(ID);
  });

  it('reads the ID from a relative link, like the ones in YouTube pages', () => {
    expect(getShortsId(`/shorts/${ID}`)).toBe(ID);
  });

  it('ignores query strings and a trailing slash', () => {
    expect(getShortsId(`https://youtube.com/shorts/${ID}/?feature=share`)).toBe(ID);
  });

  it('returns null for a normal video, the Shorts feed, or a bad ID', () => {
    expect(getShortsId(`https://www.youtube.com/watch?v=${ID}`)).toBeNull();
    expect(getShortsId('https://www.youtube.com/shorts/')).toBeNull();
    expect(getShortsId('https://www.youtube.com/shorts/tooShort')).toBeNull();
  });

  it('returns null for other websites', () => {
    expect(getShortsId(`https://example.com/shorts/${ID}`)).toBeNull();
  });

  it('returns null for empty or non-string input instead of crashing', () => {
    expect(getShortsId('')).toBeNull();
    expect(getShortsId(null)).toBeNull();
    expect(getShortsId(undefined)).toBeNull();
  });
});

describe('isShortsUrl', () => {
  it('is true for a Short and false for a normal video', () => {
    expect(isShortsUrl(`/shorts/${ID}`)).toBe(true);
    expect(isShortsUrl(`/watch?v=${ID}`)).toBe(false);
  });

  it('is false for a channel page that has "shorts" in its path', () => {
    expect(isShortsUrl('https://www.youtube.com/@somechannel/shorts')).toBe(false);
  });
});

describe('shortsToWatchUrl', () => {
  it('turns /shorts/ID into /watch?v=ID', () => {
    expect(shortsToWatchUrl(`https://www.youtube.com/shorts/${ID}`)).toBe(
      `https://www.youtube.com/watch?v=${ID}`
    );
  });

  it('keeps the mobile site on mobile', () => {
    expect(shortsToWatchUrl(`https://m.youtube.com/shorts/${ID}`)).toBe(
      `https://m.youtube.com/watch?v=${ID}`
    );
  });

  it('returns null when the URL is not a Short, so nothing gets redirected', () => {
    expect(shortsToWatchUrl(`https://www.youtube.com/watch?v=${ID}`)).toBeNull();
    expect(shortsToWatchUrl('https://www.youtube.com/')).toBeNull();
  });
});

// --- Other sites -------------------------------------------------------------

const {
  getInstagramReelCode,
  instagramRedirectUrl,
  isFacebookReelUrl,
  isSnapchatSpotlightUrl,
} = ShortsUrl;

const CODE = 'C1a2B3c4D5e'; // an Instagram post/reel code

describe('getInstagramReelCode', () => {
  it('reads the code from the three Reel address shapes', () => {
    expect(getInstagramReelCode(`https://www.instagram.com/reel/${CODE}/`)).toBe(CODE);
    expect(getInstagramReelCode(`https://www.instagram.com/reels/${CODE}/`)).toBe(CODE);
    expect(getInstagramReelCode(`https://www.instagram.com/someone/reel/${CODE}/`)).toBe(CODE);
  });

  it('works with relative links from the page', () => {
    expect(getInstagramReelCode(`/reel/${CODE}/?igsh=abc`)).toBe(CODE);
  });

  it('returns null for normal posts, the Reels feed, profiles and other sites', () => {
    expect(getInstagramReelCode(`https://www.instagram.com/p/${CODE}/`)).toBeNull();
    expect(getInstagramReelCode('https://www.instagram.com/reels/')).toBeNull();
    expect(getInstagramReelCode('https://www.instagram.com/someone/')).toBeNull();
    expect(getInstagramReelCode(`https://example.com/reel/${CODE}/`)).toBeNull();
    expect(getInstagramReelCode(null)).toBeNull();
  });
});

describe('instagramRedirectUrl', () => {
  it('opens a single Reel as a normal post', () => {
    expect(instagramRedirectUrl(`https://www.instagram.com/reel/${CODE}/`)).toBe(
      `https://www.instagram.com/p/${CODE}/`
    );
  });

  it('sends the Reels feed back to the home feed', () => {
    expect(instagramRedirectUrl('https://www.instagram.com/reels/')).toBe(
      'https://www.instagram.com/'
    );
  });

  it('leaves normal pages alone (no redirect loop on /p/)', () => {
    expect(instagramRedirectUrl(`https://www.instagram.com/p/${CODE}/`)).toBeNull();
    expect(instagramRedirectUrl('https://www.instagram.com/')).toBeNull();
    expect(instagramRedirectUrl('https://www.instagram.com/someone/reels/')).toBeNull();
  });
});

describe('isFacebookReelUrl', () => {
  it('is true for single Reels, the Reels tab and the Reels feed', () => {
    expect(isFacebookReelUrl('https://www.facebook.com/reel/1234567890')).toBe(true);
    expect(isFacebookReelUrl('https://www.facebook.com/reel/?s=tab')).toBe(true);
    expect(isFacebookReelUrl('https://m.facebook.com/reels/')).toBe(true);
  });

  it('is false for the feed, normal videos and lookalike sites', () => {
    expect(isFacebookReelUrl('https://www.facebook.com/')).toBe(false);
    expect(isFacebookReelUrl('https://www.facebook.com/watch/?v=123')).toBe(false);
    expect(isFacebookReelUrl('https://www.facebook.com/someone/posts/reel')).toBe(false);
    expect(isFacebookReelUrl('https://notfacebook.com/reel/123')).toBe(false);
  });
});

describe('isSnapchatSpotlightUrl', () => {
  it('is true for the Spotlight feed, a Spotlight and a user Spotlight', () => {
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/spotlight')).toBe(true);
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/spotlight/W7_EDlXWTBi')).toBe(true);
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/@someone/spotlight/abc')).toBe(true);
  });

  it('is false for other Snapchat pages and other sites', () => {
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/')).toBe(false);
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/add/someone')).toBe(false);
    expect(isSnapchatSpotlightUrl('https://example.com/spotlight')).toBe(false);
    expect(isSnapchatSpotlightUrl('')).toBe(false);
  });
});

// --- Edge cases --------------------------------------------------------------

describe('redirect edge cases', () => {
  it('redirects a relative Shorts link to the desktop site', () => {
    // Relative links are read as if they were on www.youtube.com (see toUrl).
    expect(shortsToWatchUrl(`/shorts/${ID}`)).toBe(`https://www.youtube.com/watch?v=${ID}`);
  });

  it('keeps the bare youtube.com host when that is where you are', () => {
    expect(shortsToWatchUrl(`https://youtube.com/shorts/${ID}`)).toBe(
      `https://youtube.com/watch?v=${ID}`
    );
  });

  it('never redirects on a lookalike host that only contains "youtube.com"', () => {
    expect(shortsToWatchUrl(`https://youtube.com.example.com/shorts/${ID}`)).toBeNull();
    expect(shortsToWatchUrl(`https://notyoutube.com/shorts/${ID}`)).toBeNull();
  });

  it('accepts IDs with "-" and "_", which real video IDs use', () => {
    expect(getShortsId('/shorts/a-b_c-d_e-f')).toBe('a-b_c-d_e-f');
  });

  it('rejects extra path pieces after the ID', () => {
    expect(getShortsId(`/shorts/${ID}/comments`)).toBeNull();
  });

  it('does not redirect Instagram lookalikes or other sites', () => {
    expect(instagramRedirectUrl(`https://notinstagram.com/reel/${CODE}/`)).toBeNull();
    expect(instagramRedirectUrl('https://example.com/reels/')).toBeNull();
    expect(instagramRedirectUrl('')).toBeNull();
  });

  it('works on Instagram subdomains like m.instagram.com', () => {
    expect(instagramRedirectUrl(`https://m.instagram.com/reel/${CODE}/`)).toBe(
      `https://www.instagram.com/p/${CODE}/`
    );
  });

  it('rejects Instagram codes with characters a real code never has', () => {
    expect(getInstagramReelCode('https://www.instagram.com/reel/abc%20def/')).toBeNull();
  });

  it('returns false instead of crashing for empty or non-string input', () => {
    expect(isFacebookReelUrl(null)).toBe(false);
    expect(isFacebookReelUrl(42)).toBe(false);
    expect(isSnapchatSpotlightUrl(undefined)).toBe(false);
  });

  it('does not treat a Snapchat profile as Spotlight', () => {
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/@someone')).toBe(false);
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/@someone/stories')).toBe(false);
  });
});

// --- Bug hunt (Dec 2026): address variants ----------------------------------

describe('YouTube Shorts address variants', () => {
  it('finds the Short with any query string or #part', () => {
    expect(getShortsId(`https://www.youtube.com/shorts/${ID}?feature=share`)).toBe(ID);
    expect(getShortsId(`https://www.youtube.com/shorts/${ID}?si=abc&t=3`)).toBe(ID);
    expect(getShortsId(`https://youtube.com/shorts/${ID}#comments`)).toBe(ID);
  });

  it('works on m.youtube.com with a query string and a trailing slash', () => {
    expect(shortsToWatchUrl(`https://m.youtube.com/shorts/${ID}/?si=abc`)).toBe(`https://m.youtube.com/watch?v=${ID}`);
  });

  it('drops the Shorts query string from the watch link (no "?si=" tracking carried over)', () => {
    expect(shortsToWatchUrl(`https://www.youtube.com/shorts/${ID}?si=abc`)).toBe(`https://www.youtube.com/watch?v=${ID}`);
  });

  it('ignores upper case in the host name (browsers lower-case it)', () => {
    expect(getShortsId(`https://WWW.YouTube.com/shorts/${ID}`)).toBe(ID);
  });

  it('does not touch YouTube Music, which the extension does not run on', () => {
    expect(getShortsId(`https://music.youtube.com/shorts/${ID}`)).toBeNull();
  });
});

describe('other sites: address variants', () => {
  it('Instagram: a Reel shared with ?igsh= still opens as a post', () => {
    expect(instagramRedirectUrl(`https://www.instagram.com/reel/${CODE}/?igsh=abc`)).toBe(`https://www.instagram.com/p/${CODE}/`);
  });

  it('Instagram: the Reels feed with or without a trailing slash or query goes home', () => {
    expect(instagramRedirectUrl('https://www.instagram.com/reels')).toBe('https://www.instagram.com/');
    expect(instagramRedirectUrl('https://www.instagram.com/reels/?x=1')).toBe('https://www.instagram.com/');
  });

  it('Instagram: "/reel/" with no code is not a Reel and is left alone', () => {
    expect(getInstagramReelCode('https://www.instagram.com/reel/')).toBeNull();
    expect(instagramRedirectUrl('https://www.instagram.com/reel/')).toBeNull();
  });

  it('Facebook: Reels on m. and web. with query strings', () => {
    expect(isFacebookReelUrl('https://m.facebook.com/reel/123/?s=x')).toBe(true);
    expect(isFacebookReelUrl('https://web.facebook.com/reels/')).toBe(true);
    expect(isFacebookReelUrl('https://www.facebook.com/reelsomething')).toBe(false);
  });

  it('Snapchat: Spotlight with a query string or trailing slash', () => {
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/spotlight/abc?share=1')).toBe(true);
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/spotlight/')).toBe(true);
    expect(isSnapchatSpotlightUrl('https://www.snapchat.com/spotlightish')).toBe(false);
  });
});

// hideLinks() first picks links with a quick CSS filter (a[href*="..."]), then asks
// url-logic.js. A Reel address that the filter skips is never even checked, so the
// filter must let through every address shape that getInstagramReelCode accepts.
describe('Instagram link filter in sites/instagram.js', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'sites', 'instagram.js'), 'utf8');
  const filterText = /hideLinks\('a\[href\*="([^"]+)"\]'/.exec(source)[1];

  it.each([`/reel/${CODE}/`, `/reels/${CODE}/`, `/someone/reel/${CODE}/`])('lets %s through', (shape) => {
    expect(getInstagramReelCode(`https://www.instagram.com${shape}`)).toBe(CODE);
    expect(`https://www.instagram.com${shape}`.includes(filterText)).toBe(true);
  });
});
