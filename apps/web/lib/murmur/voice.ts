import {
  type Answer,
  ANSWERS,
  ECHOES,
  GRIEF_ANSWERS,
  HELP_ANSWER,
  LONG_FALLBACKS,
  NAMES,
  OPENINGS,
  SHORT_FALLBACKS,
  THOUGHTS,
} from "./lines";

export type Reply = {
  line: string;
  /** The Visitor may be in danger and should be shown where to find help. */
  needsHelp: boolean;
};

type Phrase = {
  text: string;
  answer: Answer;
  name?: { key: string; value: string };
};

const NEEDS_HELP =
  /\b(kill(ing)? myself|suicid(e|al)|kms|(want|wanna|going|gonna) (to )?die|end(ing)? (my life|it all)|(about|of) ending it|(hurt(ing)?|harm(ing)?|cut(ting)?) myself|self harm|(dont|do not) (want to|wanna) (live|be alive|exist|be here anymore)|better off dead|no reason to live)\b/;
const GRIEF =
  /\b(died|dead|dying|death|funeral|passed away|cancer|killed|miscarriage|grieving|(bury|buried) (my|our|him|her|them)|lost (my|our) (mother|mom|mum|father|dad|brother|sister|son|daughter|baby|wife|husband|grandmother|grandma|grandfather|grandpa|friend|dog|cat))\b/;

const LONG_TEXT_WORDS = 4;
const MAX_EXTRA_WORDS = 2;

const CLAUSE_BREAK =
  /[^a-z0-9' -]+| - | (?:but|because|when|since|so|who|which) | and (?=i\b)/;
const LEAD_IN = /^(?:(?:hello|hi|hey|oh|well|sometimes|lately|today) )+/;
const TRAILING_WORDS =
  /(?: (?:a lot|very much|too|today|tonight|now|right now|lately|again|already|sometimes|every day))+$/;
// Words that would read wrongly, or carelessly, when the page says them back.
const NOT_A_TOPIC =
  /^(?:to|it|him|her|them|us|someone|nothing|no|not|how|what|where|why|if|my own|\w+ing)\b|^(?:this|that|these|those)$|\b(?:i|im|ive|me|myself|you|your|he|she|we|they)\b/;
const MAX_TOPIC_LENGTH = 30;

const ECHO_STARTS = ECHOES.flatMap((echo) =>
  echo.to.map((phrase) => ({
    start: withoutApostrophes(phrase.replace("{topic}", "")),
    lines: echo.say,
  })),
);

// Longest first, so the most specific phrase wins.
const PHRASES = ANSWERS.flatMap(expandPhrases).sort(
  (a, b) => b.text.length - a.text.length,
);

/** Chooses what the page says, without repeating itself until it runs out. */
export class Voice {
  private said = new Set<string>();

  constructor(private random: () => number = Math.random) {}

  opening(): string {
    return this.pick(OPENINGS);
  }

  thought(): string {
    return this.pick(THOUGHTS);
  }

  replyTo(visitorText: string): Reply {
    const text = normalize(visitorText);

    if (NEEDS_HELP.test(text)) return { line: HELP_ANSWER, needsHelp: true };

    return { line: this.pick(findLines(visitorText)), needsHelp: false };
  }

  private pick(lines: string[]): string {
    let unsaid = lines.filter((line) => !this.said.has(line));
    if (unsaid.length === 0) {
      for (const line of lines) this.said.delete(line);
      unsaid = lines;
    }

    const line = unsaid[Math.floor(this.random() * unsaid.length)];
    this.said.add(line);
    return line;
  }
}

function findLines(visitorText: string): string[] {
  const text = normalize(visitorText);

  if (GRIEF.test(text)) return GRIEF_ANSWERS;

  const echo = findEcho(visitorText);
  if (echo) return echo;

  const phrase = PHRASES.find((candidate) => matches(text, candidate.text));
  if (phrase) return phrase.answer.say.map((line) => fillName(line, phrase));

  return countWords(text) >= LONG_TEXT_WORDS ? LONG_FALLBACKS : SHORT_FALLBACKS;
}

function findEcho(visitorText: string): string[] | undefined {
  for (const part of visitorText.toLowerCase().split(CLAUSE_BREAK)) {
    const words = part
      .trim()
      .replace(/ +/g, " ")
      .replace(LEAD_IN, "")
      .split(" ");
    const plainWords = `${withoutApostrophes(words.join(" "))} `;

    for (const { start, lines } of ECHO_STARTS) {
      if (!plainWords.startsWith(start)) continue;

      const topic = words
        .slice(countWords(start.trim()))
        .join(" ")
        .replace(TRAILING_WORDS, "");
      if (!canEcho(topic)) continue;

      return lines.map((line) => line.replace("{topic}", fromPageSide(topic)));
    }
  }
}

function canEcho(topic: string): boolean {
  return (
    topic !== "" && topic.length <= MAX_TOPIC_LENGTH && !NOT_A_TOPIC.test(topic)
  );
}

function fromPageSide(words: string): string {
  return words.replace(/\b(?:my|our)\b/g, "your");
}

// Allows a few extra words around a phrase, as in "good night everyone", but
// not so many that the phrase is no longer what the text is about.
function matches(text: string, phrase: string): boolean {
  if (!` ${text} `.includes(` ${phrase} `)) return false;

  const phraseWords = countWords(phrase);
  const extraWords = countWords(text) - phraseWords;
  return extraWords <= Math.min(phraseWords - 1, MAX_EXTRA_WORDS);
}

function expandPhrases(answer: Answer): Phrase[] {
  return answer.to.flatMap((phrase): Phrase[] => {
    const key = /\{(\w+)\}/.exec(phrase)?.[1];
    if (!key) return [{ text: normalize(phrase), answer }];

    return NAMES[key].map((value) => ({
      text: normalize(phrase.replace(`{${key}}`, value)),
      answer,
      name: { key, value },
    }));
  });
}

function fillName(line: string, { name }: Phrase): string {
  if (!name) return line;
  return line.replace(`{${name.key}}`, fromPageSide(name.value));
}

function normalize(text: string): string {
  return withoutApostrophes(text.toLowerCase())
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function withoutApostrophes(text: string): string {
  return text.replaceAll("'", "");
}

function countWords(text: string): number {
  return text === "" ? 0 : text.split(" ").length;
}
