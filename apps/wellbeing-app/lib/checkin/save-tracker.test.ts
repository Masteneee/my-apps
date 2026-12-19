// Bug hunt 2 (Dec 2026): a screen that loads waits for saves still on their way.
import { describe, expect, it } from "vitest";
import { savesSettled, trackSave } from "./save-tracker";

describe("bug hunt 2 (Dec 2026): saves before loads", () => {
  it("a load waits for a save that is still on its way", async () => {
    let mood = "old";
    let finish!: () => void;
    trackSave(new Promise<void>((resolve) => (finish = resolve)).then(() => void (mood = "new")));
    // Home starts loading while the check-in save hasn't finished yet...
    const loaded = savesSettled().then(() => mood);
    finish();
    // ...and still reads the new mood.
    expect(await loaded).toBe("new");
  });

  it("a failed save doesn't block the load, and doesn't throw there", async () => {
    const failed = trackSave(Promise.reject(new Error("offline")));
    await expect(savesSettled()).resolves.toBeUndefined();
    await expect(failed).rejects.toThrow("offline");
  });

  it("nothing saving: loads right away", async () => {
    await expect(savesSettled()).resolves.toBeUndefined();
  });

  // Last on purpose: this save never ends, so it stays "in flight" for the rest of the file.
  it("a save stuck on a bad connection doesn't block the load forever", async () => {
    trackSave(new Promise(() => {})); // never finishes
    await expect(savesSettled(10)).resolves.toBeUndefined();
  });
});
