import { useEffect, useState } from "react";
import { useListActivePopups } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { X, Megaphone } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";

const STORAGE_KEY = "investpro_seen_popups";

function getSeenIds(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")); }
  catch { return new Set(); }
}
function markSeen(id: string) {
  try {
    const seen = getSeenIds();
    seen.add(id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...seen]));
  } catch { /* noop */ }
}

export function PromoPopup() {
  const { data: popups = [] } = useListActivePopups();
  const [current, setCurrent] = useState<(typeof popups)[number] | null>(null);
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (popups.length === 0) return undefined;
    const seen = getSeenIds();
    const unseen = popups.find((p) => !seen.has(p.id));
    if (unseen) {
      const t = setTimeout(() => setCurrent(unseen), 1200);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [popups]);

  const handleClose = () => {
    if (current) { markSeen(current.id); setCurrent(null); }
  };

  const handleCta = () => {
    if (!current) return;
    handleClose();
    if (current.ctaUrl) {
      if (current.ctaUrl.startsWith("http")) { window.open(current.ctaUrl, "_blank"); }
      else { setLocation(current.ctaUrl); }
    }
  };

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="relative bg-card rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
            initial={{ opacity: 0, y: 60, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 60, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
          >
            <button onClick={handleClose} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:bg-muted/70 transition-colors z-10">
              <X className="w-4 h-4" />
            </button>

            <div className="bg-gradient-to-br from-secondary/90 to-secondary text-secondary-foreground px-6 pt-7 pb-5 text-center">
              <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Megaphone className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold leading-snug">{current.title}</h2>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-muted-foreground text-center leading-relaxed">{current.message}</p>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={handleClose}>Dismiss</Button>
                {current.ctaLabel && (
                  <Button className="flex-1" onClick={handleCta}>{current.ctaLabel}</Button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
