"use client";

import type { Ref } from "react";
import { useEffect, useEffectEvent, useImperativeHandle, useRef } from "react";

import { motion } from "motion/react";

import { Murmur } from "@/lib/murmur/murmur";
import type { TypingAction } from "@/lib/types";

import Composition, { type CompositionHandle } from "./composition";

export type MurmurHandle = {
  /** Tells the page what the Visitor is typing. Nothing leaves the browser. */
  hear: (action: TypingAction) => void;
};

/** The page's own words. It has no caret, because nobody is there. */
export default function MurmurEphemeral({
  ref,
  onNeedsHelp,
}: {
  ref?: Ref<MurmurHandle>;
  onNeedsHelp: () => void;
}) {
  const compositionRef = useRef<CompositionHandle>(null);
  const murmurRef = useRef<Murmur | null>(null);
  const handleNeedsHelp = useEffectEvent(onNeedsHelp);

  useImperativeHandle(
    ref,
    () => ({ hear: (action) => murmurRef.current?.hear(action) }),
    [],
  );

  useEffect(() => {
    const murmur = new Murmur({
      type: (action) => compositionRef.current?.apply(action),
      onNeedsHelp: () => handleNeedsHelp(),
    });
    murmurRef.current = murmur;

    return () => {
      murmur.stop();
      murmurRef.current = null;
    };
  }, []);

  return (
    <motion.div
      exit={{ opacity: 0, filter: "blur(8px)" }}
      transition={{ duration: 0.6, ease: "easeIn" }}
    >
      <Composition
        ref={compositionRef}
        textClassName="text-gray-400 italic"
        caretClassName="bg-transparent"
        testId="murmur"
      />
    </motion.div>
  );
}
