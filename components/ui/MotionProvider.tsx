"use client";

import { MotionConfig } from "framer-motion";

/** Laat alle framer-motion-animaties de systeeminstelling "minder beweging" volgen. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
