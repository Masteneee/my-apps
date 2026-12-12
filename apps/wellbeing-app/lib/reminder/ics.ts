// A daily check-in reminder, as a calendar file (.ics).
// Phones can't wake a web app at a set time without a push server, but every
// calendar app can: you download one small file, open it, and your calendar
// reminds you every day at the time you picked. Nothing is sent anywhere.
// Pure functions, tested in ics.test.ts. The card is components/ReminderCard.tsx.
//
// The file follows the calendar standard (RFC 5545): lines end with \r\n,
// times without a "Z" are in the phone's own time zone, and
// RRULE:FREQ=DAILY means "every day, forever" (until you delete the event).

/** "21:00" style, 24 hours. Returns null when it isn't a real time. */
export function cleanReminderTime(text: string): string | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text.trim());
  return match ? `${match[1]}:${match[2]}` : null;
}

/** Ms since 1970 -> "20261211T070000Z" (UTC, for DTSTAMP). */
function utcStamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * The whole .ics text. `today` is "YYYY-MM-DD" (the first reminder),
 * `appUrl` is where the reminder's link points (the check-in page).
 */
export function reminderIcs(time: string, today: string, appUrl: string, nowMs: number): string {
  const start = `${today.replaceAll("-", "")}T${time.replace(":", "")}00`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//my-apps//wellbeing reminder//EN",
    "BEGIN:VEVENT",
    // A fixed id: importing a new time replaces the old reminder in most calendars.
    "UID:daily-checkin@wellbeing-app",
    `DTSTAMP:${utcStamp(nowMs)}`,
    `DTSTART:${start}`,
    "DURATION:PT5M",
    "RRULE:FREQ=DAILY",
    "SUMMARY:A minute for your check-in",
    `URL:${appUrl}`,
    "TRANSP:TRANSPARENT", // shows you as free, so it never blocks your day
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:A minute for your check-in",
    "TRIGGER:PT0M", // at the start time itself
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/**
 * The calendar standard says a line should be at most 75 characters. A longer
 * one (a long app address in URL:) is cut into pieces, and every extra piece
 * starts with "\r\n " (a line break plus one space). Calendar apps glue the
 * pieces back together, so the URL still works. Everything in this file is
 * plain ASCII (1 character = 1 byte), so counting characters is enough.
 */
function foldLine(line: string): string {
  if (line.length <= 75) return line;
  const pieces = [line.slice(0, 75)];
  // 74, not 75: the space at the start of each extra piece counts too.
  for (let i = 75; i < line.length; i += 74) pieces.push(" " + line.slice(i, i + 74));
  return pieces.join("\r\n");
}
