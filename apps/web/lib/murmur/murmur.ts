import { sleep } from "@/lib/sleep";
import type { TypingAction } from "@/lib/types";

import { Voice } from "./voice";

const OPENING_DELAY = 4_000;
const ENTER_REPLY_DELAY = 900;
const PAUSE_REPLY_DELAY = 2_500; // the Visitor stopped typing without Enter
const FIRST_REST = 12_000;
const LONGEST_REST = 60_000;
const REST_GROWTH = 1.5;

export type MurmurOptions = {
  type: (action: TypingAction) => void;
  onNeedsHelp: () => void;
  random?: () => number;
};

/**
 * The page talking to itself while a Visitor is alone. It mutters now and then,
 * stops when the Visitor types, and answers once they pause or press Enter.
 */
export class Murmur {
  private voice: Voice;
  private random: () => number;
  private heard = "";
  private speech = new AbortController();
  private finished = false;

  constructor(private options: MurmurOptions) {
    this.random = options.random ?? Math.random;
    this.voice = new Voice(this.random);
    this.speakAfter(OPENING_DELAY, () => this.voice.opening());
  }

  hear(action: TypingAction) {
    if (this.finished) return;

    switch (action.kind) {
      case "char":
        this.heard += action.char;
        break;
      case "back":
        this.heard = this.heard.slice(0, -1);
        break;
      case "clear":
        this.heard += " "; // keeps words apart if typing goes on before a reply
        break;
    }

    if (this.heard.trim() === "") {
      this.heard = "";
      this.speakAfter(FIRST_REST, () => this.voice.thought());
      return;
    }

    this.speakAfter(
      action.kind === "clear" ? ENTER_REPLY_DELAY : PAUSE_REPLY_DELAY,
      () => this.reply(),
    );
  }

  stop() {
    this.finished = true;
    this.speech.abort();
  }

  private reply() {
    const { line, needsHelp } = this.voice.replyTo(this.heard);
    this.heard = "";

    // Muttering on after this would be careless, so it is the last line.
    if (needsHelp) {
      this.finished = true;
      this.options.onNeedsHelp();
    }
    return line;
  }

  private speakAfter(delay: number, nextLine: () => string) {
    this.speech.abort();
    this.speech = new AbortController();
    void this.speak(delay, nextLine, this.speech.signal);
  }

  private async speak(
    delay: number,
    nextLine: () => string,
    signal: AbortSignal,
  ) {
    await sleep(delay, signal);
    if (signal.aborted) return;
    await this.typeLine(nextLine(), signal);

    let rest = FIRST_REST;
    while (!this.finished) {
      await sleep(rest, signal);
      if (signal.aborted) return;
      await this.typeLine(this.voice.thought(), signal);
      rest = Math.min(rest * REST_GROWTH, LONGEST_REST);
    }
  }

  private async typeLine(line: string, signal: AbortSignal) {
    this.options.type({ kind: "clear" });

    for (const char of line) {
      if (signal.aborted) return;
      this.options.type({ kind: "char", char });
      await sleep(this.pauseAfter(char), signal);
    }
  }

  private pauseAfter(char: string) {
    const pause = 70 + this.random() * 90;
    return ".,?".includes(char) ? pause + 350 : pause;
  }
}
