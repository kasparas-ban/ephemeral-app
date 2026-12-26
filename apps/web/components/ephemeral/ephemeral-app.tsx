"use client";

import type { ReactNode } from "react";
import { useRef, useState } from "react";

import { useAtomValue } from "jotai";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import LocalEphemeral from "@/components/ephemeral/local-ephemeral";
import MurmurEphemeral, {
  type MurmurHandle,
} from "@/components/ephemeral/murmur-ephemeral";
import RemoteEphemeral from "@/components/ephemeral/remote-ephemeral";
import useVisibleViewport from "@/hooks/useVisibleViewport";
import type { Placements, Point, Rect, Size } from "@/lib/spatial";
import { layoutUsers } from "@/lib/spatial";
import { connectedUsersAtom, wsClientAtom } from "@/stores/stores";
import { isKeyboardOpenAtom, visibleViewportRectAtom } from "@/stores/viewport";

import InfoOverlay from "../info-overlay/info-overlay";
import HelpLink from "./help-link";

const CANVAS_PADDING = 24;
const EPHEMERAL_GAP = 36;
const EPHEMERAL_SLOT_MAX_SIZE: Size = { width: 240, height: 136 };
const EPHEMERAL_CARET_INSET_RIGHT = 40;
const KEYBOARD_INPUT_GAP = 20;
const KEYBOARD_INPUT_LEFT_OFFSET_INCREASE = 24;
const MURMUR_ID = "murmur";

export default function EphemeralApp() {
  useVisibleViewport();

  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const viewportRect = useAtomValue(visibleViewportRectAtom);
  const reduceMotion = useReducedMotion();

  return (
    <div className="font-sans">
      <main
        inert={isInfoOpen}
        className="fixed overflow-hidden"
        style={{
          left: viewportRect.x,
          top: viewportRect.y,
          width: viewportRect.width,
          height: viewportRect.height,
        }}
      >
        <div className="absolute inset-0 touch-none">
          <EphemeralLayer />
        </div>

        <AnimatePresence initial={false}>
          {!isInfoOpen && (
            <motion.button
              type="button"
              aria-label="Show app information"
              aria-expanded={isInfoOpen}
              onClick={() => setIsInfoOpen(true)}
              className="group absolute top-4 right-4 z-40 inline-flex h-10 w-10 cursor-pointer items-center justify-center focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 focus-visible:outline-none"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              whileTap={{ scale: 0.95 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 0.2, ease: "easeOut" }
              }
            >
              <span
                aria-hidden="true"
                className="flex h-[34px] w-[22px] items-center justify-center bg-neutral-100 text-xl font-bold text-neutral-400 transition-colors group-hover:bg-neutral-200 group-hover:text-neutral-600"
              >
                i
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {isInfoOpen && <InfoOverlay onClose={() => setIsInfoOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}

function EphemeralLayer() {
  const murmurRef = useRef<MurmurHandle>(null);
  const [needsHelp, setNeedsHelp] = useState(false);
  const connectedUsers = useAtomValue(connectedUsersAtom);
  const hasClient = useAtomValue(wsClientAtom) !== null;
  const isKeyboardOpen = useAtomValue(isKeyboardOpenAtom);
  const viewportRect = useAtomValue(visibleViewportRectAtom);
  const slotSize = createEphemeralSlotSize(viewportRect);
  const localRect = createLocalRect(viewportRect, slotSize, isKeyboardOpen);

  // The client only exists in the browser, where random placement is safe.
  const isAlone = hasClient && connectedUsers.length === 0;

  // Remember the last layout so Visitors keep their spot as others come and go.
  const [previousPlacements, setPreviousPlacements] = useState<Placements>(
    () => new Map(),
  );
  const placements = layoutUsers({
    userIds: isAlone ? [MURMUR_ID] : connectedUsers.map((user) => user.id),
    bounds: createCanvasBounds(viewportRect),
    itemSize: slotSize,
    reservedRects: [localRect],
    gap: EPHEMERAL_GAP,
    previous: previousPlacements,
  });
  if (placements !== previousPlacements) setPreviousPlacements(placements);
  const murmurPoint = placements.get(MURMUR_ID);

  return (
    <>
      <EphemeralSlot
        point={localRect}
        size={slotSize}
        testId="local-composition-slot"
      >
        <CompositionAnchor
          slotWidth={slotSize.width}
          alignBottom={isKeyboardOpen}
        >
          <LocalEphemeral
            onAction={(action) => murmurRef.current?.hear(action)}
          />
        </CompositionAnchor>
      </EphemeralSlot>

      {connectedUsers.map((user) => {
        const point = placements.get(user.id);
        if (!point) return null;

        return (
          <EphemeralSlot
            key={user.id}
            point={point}
            size={slotSize}
            testId="remote-composition-slot"
          >
            <CompositionAnchor slotWidth={slotSize.width}>
              <RemoteEphemeral userId={user.id} />
            </CompositionAnchor>
          </EphemeralSlot>
        );
      })}

      <AnimatePresence>
        {murmurPoint && (
          <EphemeralSlot
            key={MURMUR_ID}
            point={murmurPoint}
            size={slotSize}
            testId="murmur-slot"
          >
            <CompositionAnchor slotWidth={slotSize.width}>
              <MurmurEphemeral
                ref={murmurRef}
                onNeedsHelp={() => setNeedsHelp(true)}
              />
            </CompositionAnchor>
          </EphemeralSlot>
        )}
      </AnimatePresence>

      {needsHelp && <HelpLink />}
    </>
  );
}

function EphemeralSlot({
  children,
  point,
  size,
  testId,
}: {
  children: ReactNode;
  point: Point;
  size: Size;
  testId: string;
}) {
  return (
    <div
      data-testid={testId}
      className="pointer-events-none absolute"
      style={{
        width: size.width,
        height: size.height,
        transform: `translate3d(${point.x}px, ${point.y}px, 0)`,
      }}
    >
      {children}
    </div>
  );
}

// Puts the caret at a fixed inset from the slot's right edge; text grows left.
function CompositionAnchor({
  alignBottom = false,
  children,
  slotWidth,
}: {
  alignBottom?: boolean;
  children: ReactNode;
  slotWidth: number;
}) {
  return (
    <div
      className={
        alignBottom
          ? "pointer-events-auto absolute bottom-0 flex"
          : "pointer-events-auto absolute top-1/2 -translate-y-1/2"
      }
      style={{ left: slotWidth - EPHEMERAL_CARET_INSET_RIGHT }}
    >
      {children}
    </div>
  );
}

function createCanvasBounds(size: Size): Rect {
  return {
    x: CANVAS_PADDING,
    y: CANVAS_PADDING,
    width: Math.max(0, size.width - CANVAS_PADDING * 2),
    height: Math.max(0, size.height - CANVAS_PADDING * 2),
  };
}

function createEphemeralSlotSize(size: Size): Size {
  return {
    width: Math.max(
      EPHEMERAL_CARET_INSET_RIGHT,
      Math.min(EPHEMERAL_SLOT_MAX_SIZE.width, size.width / 2),
    ),
    height: EPHEMERAL_SLOT_MAX_SIZE.height,
  };
}

function createLocalRect(
  size: Size,
  slotSize: Size,
  isKeyboardOpen: boolean,
): Rect {
  const bottomInset = isKeyboardOpen ? KEYBOARD_INPUT_GAP : CANVAS_PADDING;
  const centeredX =
    size.width / 2 - slotSize.width + EPHEMERAL_CARET_INSET_RIGHT;
  const keyboardOpenX =
    size.width -
    slotSize.width -
    KEYBOARD_INPUT_GAP +
    EPHEMERAL_CARET_INSET_RIGHT -
    KEYBOARD_INPUT_LEFT_OFFSET_INCREASE;
  const x = isKeyboardOpen ? keyboardOpenX : centeredX;
  const maxX = isKeyboardOpen
    ? keyboardOpenX
    : size.width - slotSize.width - CANVAS_PADDING;

  return {
    x: clamp(x, CANVAS_PADDING, Math.max(CANVAS_PADDING, maxX)),
    y: clamp(
      isKeyboardOpen
        ? size.height - slotSize.height - KEYBOARD_INPUT_GAP
        : size.height / 2 - slotSize.height / 2,
      CANVAS_PADDING,
      Math.max(CANVAS_PADDING, size.height - slotSize.height - bottomInset),
    ),
    ...slotSize,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
