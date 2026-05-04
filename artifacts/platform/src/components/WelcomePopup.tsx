import { useEffect, useState } from "react";
import { useGetMe, useMarkWelcomeSeen } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Gift, X, Zap, TrendingUp, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function WelcomePopup() {
  const { data: me } = useGetMe();
  const markSeen = useMarkWelcomeSeen();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (me && me.hasSeenWelcome === false) {
      const t = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [me]);

  const handleClose = () => {
    setVisible(false);
    markSeen.mutate(undefined);
  };

  return (
    <AnimatePresence>
      {visible && (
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

            <div className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground px-6 pt-8 pb-6 text-center">
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Gift className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold">Welcome to InvestPro!</h2>
              <p className="text-sm text-primary-foreground/80 mt-1">
                Your journey to passive income starts here
              </p>
            </div>

            <div className="p-5 space-y-3">
              {[
                { icon: Zap, label: "Hourly Returns", desc: "Earn passive income every hour from your investments" },
                { icon: TrendingUp, label: "Multiple Plans", desc: "Choose from various investment plans that fit your goals" },
                { icon: Users, label: "Referral Bonuses", desc: "Earn extra by inviting friends to the platform" },
              ].map(({ icon: Icon, label, desc }) => (
                <div key={label} className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl">
                  <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{label}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                </div>
              ))}

              <Button className="w-full mt-2" onClick={handleClose}>
                Get Started
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
