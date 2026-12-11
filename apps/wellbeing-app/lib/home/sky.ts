// The sky band at the top of the home screen: its colours follow the time
// of day, and a small sun (or moon) moves along an arc, like light through
// the window. Pure functions only, so sky.test.ts can check them.

export type SkyPhase = "night" | "dawn" | "day" | "dusk" | "evening";

export type Sky = {
  phase: SkyPhase;
  /** Colour at the top of the band and where it fades into the page. */
  top: string;
  bottom: string;
  /** Where the sun or moon sits, in % of the band (0,0 = top left). */
  x: number;
  y: number;
  /** true = draw the moon instead of the sun. */
  moon: boolean;
};

const COLOURS: Record<SkyPhase, { top: string; bottom: string }> = {
  night: { top: "#28305a", bottom: "#5b5f8f" }, // deep blue, a little violet
  dawn: { top: "#f2b98f", bottom: "#f7dcc4" }, // apricot
  day: { top: "#a9cbe0", bottom: "#d9e9e4" }, // pale sky into soft green
  dusk: { top: "#e59a7e", bottom: "#c7a1c4" }, // peach into lilac
  evening: { top: "#6b5f9a", bottom: "#b59ab8" }, // lavender, the last light
};

/** Which part of the day it is, from the hour (0 to 23). */
export function skyPhase(hour: number): SkyPhase {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  if (hour >= 20 && hour < 22) return "evening";
  return "night";
}

// The sun is up from 6:00 to 21:00 in this little picture (not real sunrise
// times: they change with the season and the city).
const SUNRISE = 6;
const SUNSET = 21;

export function skyFor(hour: number, minute = 0): Sky {
  const phase = skyPhase(hour);
  const time = hour + minute / 60;
  const up = time >= SUNRISE && time < SUNSET;
  if (!up) {
    // The moon waits in the top right corner all night.
    return { phase, ...COLOURS[phase], x: 82, y: 28, moon: true };
  }
  // 0 at sunrise, 1 at sunset. The sun goes left to right along a hill shape:
  // low at both ends, highest at the middle of the day.
  const t = (time - SUNRISE) / (SUNSET - SUNRISE);
  const x = 8 + t * 84;
  const height = Math.sin(t * Math.PI); // 0 .. 1 .. 0
  const y = 78 - height * 58; // 78% (near the bottom) up to 20%
  return { phase, ...COLOURS[phase], x: round1(x), y: round1(y), moon: false };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
