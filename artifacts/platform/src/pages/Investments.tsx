import { UserLayout } from "@/components/layout/UserLayout";
import {
  useListInvestments,
  useClaimInvestmentEarnings,
  getListInvestmentsQueryKey,
  getGetWalletQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatUSD } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2, Clock, TrendingUp, Zap, Activity } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, useCallback } from "react";

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function formatCountdown(targetMs: number, nowMs: number): string {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

/**
 * Compute the live-accumulating earnings for the CURRENT hourly cycle.
 * pendingEarnings from backend covers already-completed claimable cycles;
 * this returns what's accruing RIGHT NOW in the active cycle window.
 */
function calcLiveEarning(inv: {
  amount: number;
  hourlyRatePercent: number;
  lastClaimAt: string | null;
  startedAt: string;
  endsAt: string;
  status: string;
  pendingEarnings: number;
}, nowMs: number): number {
  if (inv.status !== "active") return inv.pendingEarnings;

  const endsAtMs = new Date(inv.endsAt).getTime();
  const effectiveNow = Math.min(nowMs, endsAtMs);

  // Start of the current earning cycle
  const cycleStartMs = inv.lastClaimAt
    ? new Date(inv.lastClaimAt).getTime()
    : new Date(inv.startedAt).getTime();

  const elapsedSeconds = Math.max(0, (effectiveNow - cycleStartMs) / 1000);
  const earningPerSecond = (inv.amount * (inv.hourlyRatePercent / 100)) / 3600;

  // Live amount accumulating in the current cycle (on top of any already-claimable pending)
  return inv.pendingEarnings + earningPerSecond * elapsedSeconds;
}

function calculateProgress(start: string | Date, end: string | Date) {
  const startTime = new Date(start).getTime();
  const endTime = new Date(end).getTime();
  const now = Date.now();
  if (now >= endTime) return 100;
  if (now <= startTime) return 0;
  return Math.min(100, Math.max(0, ((now - startTime) / (endTime - startTime)) * 100));
}

interface FloatingBubble { id: number; amount: string; x: number; }
let nextBubbleId = 0;

export default function Investments() {
  const { data: investments, isLoading } = useListInvestments();
  const claim = useClaimInvestmentEarnings();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const now = useNow(250);
  const [bubbles, setBubbles] = useState<FloatingBubble[]>([]);

  const spawnBubble = useCallback((amount: string) => {
    const id = nextBubbleId++;
    const x = 20 + Math.random() * 60;
    setBubbles(prev => [...prev, { id, amount, x }]);
    setTimeout(() => setBubbles(prev => prev.filter(b => b.id !== id)), 2000);
  }, []);

  const handleClaim = (id: string) => {
    claim.mutate({ id }, {
      onSuccess: (res) => {
        spawnBubble(formatUSD(res.claimed));
        toast({ title: "Claimed!", description: `${formatUSD(res.claimed)} added to your wallet.` });
        queryClient.invalidateQueries({ queryKey: getListInvestmentsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: (err: any) => {
        toast({ title: "Claim failed", description: err.message, variant: "destructive" });
      },
    });
  };

  const CARD_GRADIENTS = [
    { from: "#00C2FF", to: "#0072FF" },
    { from: "#7B61FF", to: "#B721FF" },
    { from: "#00FFA3", to: "#00C2FF" },
    { from: "#FFD166", to: "#FF6B6B" },
  ];

  return (
    <UserLayout>
      <div className="flex-1 bg-background relative">

        {/* Floating claim bubbles */}
        <AnimatePresence>
          {bubbles.map((bubble) => (
            <motion.div
              key={bubble.id}
              initial={{ opacity: 1, y: 0, scale: 0.8 }}
              animate={{ opacity: 0, y: -160, scale: 1.3 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.8, ease: "easeOut" }}
              className="fixed z-50 pointer-events-none"
              style={{ left: `${bubble.x}%`, top: "40%" }}
            >
              <div className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-black text-black"
                style={{ background: 'linear-gradient(135deg, #00FFA3, #00C2FF)', boxShadow: '0 0 24px rgba(0,255,163,0.5)' }}>
                <CheckCircle2 className="w-4 h-4" />
                +{bubble.amount}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Header */}
        <div className="px-5 pt-10 pb-6">
          <h1 className="text-2xl font-black tracking-tight">
            <span className="grad-text">My Investments</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Claim hourly profits as they accumulate</p>
        </div>

        {isLoading ? (
          <div className="px-5 space-y-4">
            {[1, 2].map(i => <div key={i} className="h-52 rounded-3xl shimmer" />)}
          </div>
        ) : !investments || investments.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mx-5 rounded-3xl p-12 text-center"
            style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.1)' }}
          >
            <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-bold text-foreground mb-1">No investments yet</p>
            <p className="text-sm text-muted-foreground mb-4">Start earning hourly returns today.</p>
            <a href="/plans">
              <button className="px-6 py-3 rounded-full font-black text-sm text-black grad">
                Browse Plans
              </button>
            </a>
          </motion.div>
        ) : (
          <div className="px-5 pb-8 space-y-4">
            <AnimatePresence initial={false}>
              {investments.map((inv, index) => {
                const progress = calculateProgress(inv.startedAt, inv.endsAt);
                const isActive = inv.status === "active";
                const nextClaimMs = inv.nextClaimAt ? new Date(inv.nextClaimAt).getTime() : 0;
                const canClaim = inv.pendingEarnings > 0;
                const countdown = formatCountdown(nextClaimMs, now.getTime());
                const grad = CARD_GRADIENTS[index % CARD_GRADIENTS.length];
                const liveEarning = calcLiveEarning(inv, now.getTime());
                const isEarning = isActive && !canClaim;

                return (
                  <motion.div
                    key={inv.id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="rounded-3xl overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${grad.from}15, ${grad.to}0a)`,
                      border: `1px solid ${grad.from}30`,
                    }}
                    data-testid={`card-my-inv-${inv.id}`}
                  >
                    {/* Top accent */}
                    <div className="h-0.5" style={{ background: `linear-gradient(90deg, ${grad.from}, ${grad.to})` }} />

                    <div className="p-5">
                      {/* Header row */}
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-black text-base">{inv.planName}</h3>
                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                              style={{ background: isActive ? 'rgba(0,255,163,0.15)' : 'rgba(255,255,255,0.08)', color: isActive ? '#00FFA3' : '#999' }}>
                              {isActive ? "● ACTIVE" : "COMPLETED"}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">{inv.hourlyRatePercent}% hourly · {inv.durationHours}h cycle</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-muted-foreground mb-0.5">Invested</p>
                          <p className="font-black" style={{ color: grad.from }}>{formatUSD(inv.amount)}</p>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="mb-4">
                        <div className="flex justify-between text-[10px] text-muted-foreground mb-1.5">
                          <span>{new Date(inv.startedAt).toLocaleDateString()}</span>
                          <span className="font-semibold text-foreground">{Math.round(progress)}% complete</span>
                          <span>{new Date(inv.endsAt).toLocaleDateString()}</span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${progress}%` }}
                            transition={{ duration: 1, ease: "easeOut" }}
                            className="h-full rounded-full"
                            style={{ background: `linear-gradient(90deg, ${grad.from}, ${grad.to})` }}
                          />
                        </div>
                      </div>

                      {/* Earnings row */}
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="rounded-2xl p-3" style={{ background: 'rgba(0,0,0,0.2)' }}>
                          <p className="text-[10px] text-muted-foreground mb-1">Total earned</p>
                          <p className="font-black text-sm" style={{ color: grad.from }}>{formatUSD(inv.totalEarned)}</p>
                        </div>

                        {/* Live earning or ready-to-claim tile */}
                        {isEarning ? (
                          <div className="rounded-2xl p-3 relative overflow-hidden"
                            style={{ background: 'rgba(0,255,163,0.06)', border: '1px solid rgba(0,255,163,0.15)' }}>
                            {/* Pulsing dot */}
                            <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#00FFA3] animate-pulse" />
                            <p className="text-[10px] mb-1 flex items-center gap-1" style={{ color: '#00FFA3' }}>
                              <Activity className="w-3 h-3" /> Earning
                            </p>
                            <p className="font-black text-sm tabular-nums" style={{ color: '#00FFA3' }}>
                              +{formatUSD(liveEarning)}
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-2xl p-3" style={{ background: 'rgba(0,0,0,0.2)' }}>
                            <p className="text-[10px] text-muted-foreground mb-1 flex items-center gap-1">
                              <Zap className="w-3 h-3" /> Ready to claim
                            </p>
                            <motion.p
                              key={Math.round(inv.pendingEarnings * 100)}
                              initial={{ scale: 0.9 }}
                              animate={{ scale: 1 }}
                              className="font-black text-sm profit-green"
                            >
                              +{formatUSD(inv.pendingEarnings)}
                            </motion.p>
                          </div>
                        )}
                      </div>

                      {/* Countdown or claim button — visible for active plans and completed plans with pending earnings */}
                      {(isActive || canClaim) && (
                        <>
                          {isEarning && (
                            <div className="flex items-center justify-between rounded-2xl px-4 py-2.5 mb-3"
                              style={{ background: 'rgba(0,255,163,0.05)', border: '1px solid rgba(0,255,163,0.12)' }}>
                              <div className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>
                                <Clock className="w-4 h-4" />
                                <span>Claim in <span className="font-mono font-bold text-foreground">{countdown}</span></span>
                              </div>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                style={{ background: 'rgba(0,255,163,0.15)', color: '#00FFA3' }}>
                                Earning in progress
                              </span>
                            </div>
                          )}
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            onClick={() => handleClaim(inv.id)}
                            disabled={!canClaim || (claim.isPending && claim.variables?.id === inv.id)}
                            className="w-full py-3.5 rounded-2xl font-black text-sm transition-all disabled:opacity-40"
                            style={{
                              background: canClaim ? `linear-gradient(135deg, ${grad.from}, ${grad.to})` : 'rgba(255,255,255,0.06)',
                              color: canClaim ? '#000' : undefined,
                              boxShadow: canClaim ? `0 4px 20px ${grad.from}50` : 'none',
                            }}
                            data-testid={`button-claim-${inv.id}`}
                          >
                            {claim.isPending && claim.variables?.id === inv.id ? (
                              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                            ) : canClaim ? (
                              `⚡ Claim ${formatUSD(inv.pendingEarnings)}`
                            ) : (
                              <span className="flex items-center justify-center gap-2 opacity-60">
                                <Activity className="w-4 h-4" /> Earning in progress…
                              </span>
                            )}
                          </motion.button>
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </UserLayout>
  );
}
