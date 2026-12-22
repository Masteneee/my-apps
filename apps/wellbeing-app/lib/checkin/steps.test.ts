import { describe, expect, it } from "vitest";
import { emptyFields } from "./merge";
import { addMinutes, answeredCount, checkinCardWords, formatMinutes, isStepAnswered, moodFor, spokenSaveStatus, STEPS } from "./steps";

describe("the steps", () => {
  it("go mood → screen time → gratitude → journal → habits", () => {
    expect(STEPS.map((step) => step.id)).toEqual(["mood", "screen", "gratitude", "journal", "habits"]);
  });

  it("count as answered only when something was filled in", () => {
    const empty = emptyFields();
    for (const step of STEPS) expect(isStepAnswered(step.id, empty, 0)).toBe(false);

    expect(isStepAnswered("mood", { ...empty, mood: 1 }, 0)).toBe(true);
    expect(isStepAnswered("screen", { ...empty, screen_time_minutes: 0 }, 0)).toBe(true); // 0 min is an answer
    expect(isStepAnswered("gratitude", { ...empty, gratitude: ["", "  ", "rain"] }, 0)).toBe(true);
    expect(isStepAnswered("gratitude", { ...empty, gratitude: ["", "  ", ""] }, 0)).toBe(false);
    expect(isStepAnswered("journal", { ...empty, journal_text: "  " }, 0)).toBe(false);
    expect(isStepAnswered("habits", empty, 2)).toBe(true);
  });

  it("can be counted for the summary", () => {
    expect(answeredCount({ ...emptyFields(), mood: 4, journal_text: "ok" }, 1)).toBe(3);
  });
});

describe("checkinCardWords (Home's check-in card)", () => {
  it("invites you to start when nothing is saved yet", () => {
    expect(checkinCardWords(false, 0).button).toBe("Start check-in");
  });

  it("says you've checked in once something is saved, even with skipped parts", () => {
    expect(checkinCardWords(true, 1)).toEqual({
      text: "Checked in. 1 of 5 parts answered. Skipped parts are fine.",
      button: "Add or change answers",
    });
  });

  it("says all done when every part is answered", () => {
    expect(checkinCardWords(true, STEPS.length).text).toBe("5 of 5 parts answered. All done for today.");
  });
});

describe("moodFor", () => {
  it("finds the emoji and word for a mood number", () => {
    expect(moodFor(5)?.label).toBe("Great");
    expect(moodFor(null)).toBeNull();
  });
});

describe("screen time helpers", () => {
  it("write minutes for people", () => {
    expect(formatMinutes(null)).toBe("Not set");
    expect(formatMinutes(0)).toBe("0 min");
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(135)).toBe("2 h 15 min");
  });

  it("add and remove time, staying between 0 and 24 h", () => {
    expect(addMinutes(null, 15)).toBe(15);
    expect(addMinutes(10, -15)).toBe(0);
    expect(addMinutes(1430, 15)).toBe(1440);
  });
});

describe("spokenSaveStatus (accessibility pass 2)", () => {
  it("says Saved once, then stays quiet through later saves", () => {
    let spoken = "";
    spoken = spokenSaveStatus(spoken, "saving", true);
    expect(spoken).toBe("");
    spoken = spokenSaveStatus(spoken, "saved", true);
    expect(spoken).toBe("Saved");
    // A second save: same text, so the live region doesn't speak again.
    expect(spokenSaveStatus(spoken, "saving", true)).toBe("Saved");
    expect(spokenSaveStatus(spoken, "saved", true)).toBe("Saved");
  });
  it("speaks up for errors, offline and the sync queue", () => {
    expect(spokenSaveStatus("Saved", "error", true)).toBe("Not saved");
    expect(spokenSaveStatus("Not saved", "saved", true)).toBe("Saved");
    expect(spokenSaveStatus("", "idle", false)).toBe("Offline");
    expect(spokenSaveStatus("Saved", "waiting", false)).toContain("sync when online");
  });
});
