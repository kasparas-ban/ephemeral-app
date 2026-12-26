import { describe, expect, it } from "vitest";

import { sanitizeKeyboardText } from "@/lib/typing";

import * as lines from "./lines";
import { Voice } from "./voice";

const first = () => 0;

function repliesTo(text: string) {
  const voice = new Voice();
  return Array.from({ length: 60 }, () => voice.replyTo(text).line);
}

describe("Voice", () => {
  it("answers a greeting however it is written", () => {
    for (const greeting of ["hello", "Hello!!", "  HELLO?  "]) {
      expect(new Voice(first).replyTo(greeting).line).toBe(
        "hello. it's only the page",
      );
    }
  });

  it("recognizes a phrase with a few words around it", () => {
    expect(new Voice(first).replyTo("Good night everyone").line).toBe(
      "goodnight, you",
    );
  });

  it("does not answer one word picked out of a longer thought", () => {
    expect(repliesTo("hello is a strange word to type here")).not.toContain(
      "hi. come in",
    );
  });

  it("repeats what the visitor named, from the page's side", () => {
    expect(new Voice(first).replyTo("I miss my dog so much").line).toBe(
      "your dog. say it again, slowly",
    );
  });

  it.each([
    ["I miss my old piano", "your old piano. say it again, slowly"],
    [
      "i miss my grandmother's kitchen",
      "your grandmother's kitchen. say it again, slowly",
    ],
    [
      "hello, im writing from a rooftop in lisbon",
      "a rooftop in lisbon. is it quiet there?",
    ],
    [
      "i love the smell of cinnamon!",
      "what do you like about the smell of cinnamon?",
    ],
    ["My name is Astrid and I like rain", "hello, astrid. i'm only the page"],
    ["i had a dream about trains", "trains. how did the dream end?"],
    ["i'm thinking about that song", "that song. what comes to mind first?"],
  ])("repeats the visitor's own words for %j", (text, line) => {
    expect(new Voice(first).replyTo(text).line).toBe(line);
  });

  it.each([
    "i miss how we used to talk",
    "i love to walk alone at night",
    "i'm thinking about leaving everything",
    "i remember it",
    "i can't stop thinking about pills",
    "i miss the long summer afternoons we spent by the lake",
    "i don't miss my old school at all",
  ])("does not repeat words that would read wrongly for %j", (text) => {
    expect(lines.LONG_FALLBACKS.concat(lines.SHORT_FALLBACKS)).toContain(
      new Voice().replyTo(text).line,
    );
  });

  it("still answers when the visitor speaks to the page", () => {
    expect(new Voice(first).replyTo("i love you").line).toBe("oh. thank you");
  });

  it("does not claim to be a person", () => {
    expect(new Voice(first).replyTo("are you a bot?").line).toBe(
      "not a person. only the page",
    );
  });

  it.each([
    "my dog died",
    "we buried my cat this morning",
    "i had to bury my dog",
    "i lost my mother last year",
    "i miss my dad. he passed away",
  ])("answers loss gently for %j", (text) => {
    expect(new Voice(first).replyTo(text).line).toBe(
      "i'm sorry. stay as long as you like",
    );
  });

  it.each(["i'm buried in work", "good grief", "i lost my keys"])(
    "does not mistake %j for loss",
    (text) => {
      expect(lines.GRIEF_ANSWERS).not.toContain(new Voice().replyTo(text).line);
    },
  );

  it.each([
    "i want to die",
    "I don't want to live anymore",
    "thinking about killing myself",
    "i feel suicidal",
    "i'm thinking about ending my life",
    "i keep thinking about ending it",
    "i miss my dog and i want to die",
  ])("points to help for %j", (text) => {
    expect(new Voice().replyTo(text).needsHelp).toBe(true);
  });

  it.each(["i miss my dog", "this movie is killing me", "hello"])(
    "does not point to help for %j",
    (text) => {
      expect(new Voice().replyTo(text).needsHelp).toBe(false);
    },
  );

  it("says every thought once before repeating any", () => {
    const voice = new Voice();
    const thoughts = lines.THOUGHTS.map(() => voice.thought());

    expect(new Set(thoughts).size).toBe(lines.THOUGHTS.length);
    expect(lines.THOUGHTS).toContain(voice.thought());
  });

  it("only uses characters the page can show, on short lines", () => {
    const everyLine = [
      ...Object.values(lines).flatMap((value) =>
        Array.isArray(value) && typeof value[0] === "string"
          ? (value as string[])
          : [],
      ),
      ...lines.ANSWERS.flatMap((answer) => answer.say),
      ...lines.ECHOES.flatMap((echo) => echo.say),
      lines.HELP_ANSWER,
    ];

    expect(everyLine.length).toBeGreaterThan(200);
    for (const line of everyLine) {
      expect(sanitizeKeyboardText(line)).toBe(line);
      expect(line.length).toBeLessThanOrEqual(46);
    }
  });

  it("fills in every name", () => {
    for (const text of [
      "i'm tired",
      "the sea",
      "i love tea",
      "i'm on a train",
    ]) {
      for (const line of repliesTo(text)) expect(line).not.toMatch(/[{}]/);
    }
  });
});
