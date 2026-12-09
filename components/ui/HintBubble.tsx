"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

// Kort uitlegwolkje naast een knop, zodat mensen weten wat die doet.
// Hooguit een paar keer per toestel (teller in localStorage); wie de knop
// gebruikt, ziet het niet meer (markHintDone).
const MAX_SHOWS = 3;
const SHOW_MS = 7000;

export function markHintDone(storageKey: string) {
  localStorage.setItem(storageKey, String(MAX_SHOWS));
}

export function HintBubble({ storageKey, text, side, hidden = false, delayMs = 1500, onOpen }: {
  /** localStorage-sleutel voor de teller van dit wolkje. */
  storageKey: string;
  text: string;
  /** Waar het wolkje staat ten opzichte van de knop. */
  side: "below" | "right";
  /** Even niet tonen (bijv. tijdens de rondleiding). */
  hidden?: boolean;
  delayMs?: number;
  /** Tikken op het wolkje doet hetzelfde als de knop. */
  onOpen: () => void;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (hidden) return;
    const count = Number(localStorage.getItem(storageKey) ?? 0);
    if (count >= MAX_SHOWS) return;
    const start = setTimeout(() => {
      localStorage.setItem(storageKey, String(count + 1));
      setShow(true);
    }, delayMs);
    const end = setTimeout(() => setShow(false), delayMs + SHOW_MS);
    return () => { clearTimeout(start); clearTimeout(end); };
  }, [hidden, storageKey, delayMs]);

  const position = side === "below"
    ? "right-0 top-full mt-2.5"
    : "left-full ml-2.5 top-1/2 -translate-y-1/2";
  const arrow = side === "below"
    ? "-top-1 right-[18px]"
    : "-left-1 top-1/2 -mt-1.5";

  return (
    <div className={`absolute z-30 ${position}`}>
      <AnimatePresence>
        {show && !hidden && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            onClick={() => { markHintDone(storageKey); setShow(false); onOpen(); }}
            className="relative min-h-touch whitespace-nowrap rounded-xl bg-ink px-3 text-caption font-semibold text-surface shadow-lg
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span aria-hidden className={`absolute h-3 w-3 rotate-45 bg-ink ${arrow}`} />
            <span className="relative">{text}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
