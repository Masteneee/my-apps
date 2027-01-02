import { describe, expect, it, vi } from "vitest";
import { fetchWithRetry } from "./retry";

const busy = (seconds?: string) => new Response("{}", { status: 429, headers: seconds ? { "Retry-After": seconds } : {} });
const ok = () => new Response("{}", { status: 200 });

/** Answers in order, and a fake wait that only remembers how long it was asked to wait. */
function setup(answers: Response[]) {
  const send = vi.fn(async () => answers.shift()!);
  const pause = vi.fn(async () => {});
  return { send, pause };
}

describe("fetchWithRetry", () => {
  it("waits as long as the server asks, then tries again", async () => {
    const { send, pause } = setup([busy("7"), ok()]);
    expect((await fetchWithRetry(send, 3, pause)).status).toBe(200);
    expect(pause.mock.calls).toEqual([[7000]]);
  });

  it("does not retry any other answer", async () => {
    const { send, pause } = setup([new Response("{}", { status: 404 })]);
    expect((await fetchWithRetry(send, 3, pause)).status).toBe(404);
    expect(send).toHaveBeenCalledTimes(1);
    expect(pause).not.toHaveBeenCalled();
  });

  it("gives up after the last try and hands back the 429", async () => {
    const { send, pause } = setup([busy(), busy(), busy()]);
    expect((await fetchWithRetry(send, 3, pause)).status).toBe(429);
    expect(pause.mock.calls).toEqual([[20000], [20000]]); // no header = 20 seconds
  });
});
