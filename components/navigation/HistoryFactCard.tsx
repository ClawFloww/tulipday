"use client";

// Klein uitklapbaar kopje onder de instructiebanner: een historisch weetje over
// de plek waar je langskomt. Dichtgeklapt alleen de titel; verdwijnt vanzelf
// als je het niet openklapt.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Landmark, X } from "lucide-react";
import { tap } from "@/lib/haptics";
import { localizedText, type HistoryFact } from "@/lib/navigation/history";
import { IconButton } from "@/components/ui/IconButton";

const AUTO_HIDE_MS = 45_000;

interface Props {
  fact:       HistoryFact;
  locale:     string;
  label:      string;
  /** "Over 300 m" zolang de plek nog vóór je ligt. */
  distanceLabel?: string | null;
  closeLabel: string;
  onClose:    () => void;
}

export default function HistoryFactCard({ fact, locale, label, distanceLabel, closeLabel, onClose }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open) return;
    const id = setTimeout(onClose, AUTO_HIDE_MS);
    return () => clearTimeout(id);
  }, [open, onClose]);

  const title = localizedText(fact.title, locale);

  return (
    <motion.div
      initial={{ y: -8, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -8, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="mt-2 mr-14 overflow-hidden rounded-2xl bg-surface shadow-md"
      role="status"
    >
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => { tap(); setOpen((v) => !v); }}
          aria-expanded={open}
          className="flex min-h-touch flex-1 items-center gap-2.5 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          <Landmark size={18} className="flex-shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-caption text-ink-3">{distanceLabel ? `${label} · ${distanceLabel}` : label}</span>
            <span className="block truncate text-label text-ink">{title}</span>
          </span>
          <ChevronDown size={18} aria-hidden
                       className={`flex-shrink-0 text-ink-3 transition-transform duration-fast ${open ? "rotate-180" : ""}`} />
        </button>
        <IconButton variant="ghost" aria-label={closeLabel} onClick={onClose} className="mr-0.5">
          <X size={16} aria-hidden />
        </IconButton>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="max-h-[40vh] overflow-y-auto border-t border-line px-3 pb-3 pt-2">
              {fact.year_label && <p className="mb-1 font-mono text-caption text-primary">{fact.year_label}</p>}
              <p className="text-body text-ink-2">{localizedText(fact.body, locale)}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
