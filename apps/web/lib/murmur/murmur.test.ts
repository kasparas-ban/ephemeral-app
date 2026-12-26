import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TypingAction } from "@/lib/types";

import { Murmur } from "./murmur";

const OPENING = "nobody else is here yet";
const GREETING = "hello. it's only the page";

describe("Murmur", () => {
  let screen: string;
  let onNeedsHelp: () => void;
  let murmur: Murmur;

  beforeEach(() => {
    vi.useFakeTimers();
    screen = "";
    onNeedsHelp = vi.fn();
    murmur = new Murmur({
      type: (action) => {
        if (action.kind === "char") screen += action.char;
        if (action.kind === "clear") screen = "";
      },
      onNeedsHelp,
      random: () => 0,
    });
  });

  afterEach(() => {
    murmur.stop();
    vi.useRealTimers();
  });

  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const hear = (text: string) => {
    for (const char of text) murmur.hear({ kind: "char", char });
  };
  const press = (kind: Exclude<TypingAction["kind"], "char">) =>
    murmur.hear({ kind });

  it("waits a moment, then types letter by letter", async () => {
    await wait(3_000);
    expect(screen).toBe("");

    await wait(1_200);
    expect(screen.length).toBeGreaterThan(0);
    expect(screen.length).toBeLessThan(OPENING.length);
    expect(OPENING.startsWith(screen)).toBe(true);

    await wait(5_000);
    expect(screen).toBe(OPENING);
  });

  it("mutters something new after a rest", async () => {
    await wait(8_000);
    expect(screen).toBe(OPENING);

    await wait(18_000);
    expect(screen).not.toBe("");
    expect(screen).not.toBe(OPENING);
  });

  it("trails off when the visitor starts typing", async () => {
    await wait(4_500);
    const unfinished = screen;

    hear("h");
    await wait(1_000);

    expect(screen).toBe(unfinished);
  });

  it("answers after Enter", async () => {
    hear("hello");
    press("clear");
    await wait(5_000);

    expect(screen).toBe(GREETING);
  });

  it("answers after a pause without Enter", async () => {
    hear("hello");
    await wait(2_000);
    expect(screen).toBe("");

    await wait(5_000);
    expect(screen).toBe(GREETING);
  });

  it("answers what is left after corrections", async () => {
    hear("hellooo");
    press("back");
    press("back");
    press("clear");
    await wait(5_000);

    expect(screen).toBe(GREETING);
  });

  it("points to help once, then stays quiet", async () => {
    hear("i want to die");
    press("clear");
    await wait(8_000);
    const lastLine = screen;

    expect(onNeedsHelp).toHaveBeenCalledOnce();
    expect(lastLine).not.toBe("");

    hear("hello");
    press("clear");
    await wait(120_000);
    expect(screen).toBe(lastLine);
  });

  it("says nothing after it is stopped", async () => {
    murmur.stop();
    await wait(60_000);

    expect(screen).toBe("");
  });
});
