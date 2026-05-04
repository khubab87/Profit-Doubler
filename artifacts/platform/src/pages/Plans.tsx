import { UserLayout } from "@/components/layout/UserLayout";
import {
  useListPlans,
  useCreateInvestment,
  useGetWallet,
  getGetWalletQueryKey,
  getListInvestmentsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { formatUSD } from "@/lib/format";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Loader2, TrendingUp, Clock, Zap, X, AlertCircle, Wallet } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";

const CARD_GRADIENTS = [
  { from: "#00C2FF", to: "#0072FF" },
  { from: "#7B61FF", to: "#B721FF" },
  { from: "#00FFA3", to: "#00C2FF" },
  { from: "#FFD166", to: "#FF6B6B" },
];

export default function Plans() {
  const { data: plans, isLoading } = useListPlans();
  const { data: wallet } = useGetWallet();
  const createInvestment = useCreateInvestment();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [amount, setAmount] = useState<string>("");
  const [step, setStep] = useState<"enter" | "confirm">("enter");

  const selectedPlan = plans?.find(p => p.id === selectedPlanId);
  const numAmount = parseFloat(amount) || 0;
  const expectedHourlyEarning = selectedPlan ? (numAmount * selectedPlan.hourlyRatePercent) / 100 : 0;
  const expectedTotalEarning = selectedPlan ? expectedHourlyEarning * selectedPlan.durationHours : 0;
  const expectedROI = selectedPlan ? selectedPlan.hourlyRatePercent * selectedPlan.durationHours : 0;
  const isInsufficient = !!(wallet && numAmount > 0 && numAmount > wallet.balance);
  const isValidAmount = !!(
    selectedPlan &&
    numAmount >= selectedPlan.minAmount &&
    (!selectedPlan.maxAmount || numAmount <= selectedPlan.maxAmount) &&
    !isInsufficient
  );

  const openSheet = (planId: string) => {
    const plan = plans?.find(p => p.id === planId);
    if (plan) {
      setSelectedPlanId(planId);
      setAmount(plan.minAmount.toString());
      setStep("enter");
    }
  };

  const closeSheet = () => {
    setSelectedPlanId(null);
    setAmount("");
    setStep("enter");
  };

  const handleInvest = () => {
    if (!selectedPlan) return;
    createInvestment.mutate(
      { data: { planId: selectedPlan.id, amount: numAmount } },
      {
        onSuccess: () => {
          toast({ title: "🚀 Investment started!", description: `${formatUSD(numAmount)} is now earning in ${selectedPlan.name}.` });
          closeSheet();
          queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListInvestmentsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        },
        onError: (err: any) => {
          toast({ title: "Investment failed", description: err.message || "Please try again.", variant: "destructive" });
        },
      }
    );
  };

  return (
    <UserLayout>
      <div className="flex-1 bg-background">
        {/* Header */}
        <div className="px-5 pt-10 pb-5">
          <h1 className="text-2xl font-black tracking-tight mb-1">
            <span className="grad-text">Investment Plans</span>
          </h1>
          <p className="text-sm text-muted-foreground">Hourly returns, compounding gains</p>
        </div>

        {/* Balance bar */}
        <div className="mx-5 mb-5 rounded-2xl px-4 py-3 flex items-center justify-between"
          style={{ background: 'rgba(0,194,255,0.08)', border: '1px solid rgba(0,194,255,0.2)' }}>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Wallet className="w-3.5 h-3.5" />
            Available to invest
          </div>
          <span className="font-bold text-sm" style={{ color: '#00C2FF' }}>
            {formatUSD(wallet?.balance || 0)}
          </span>
        </div>

        {isLoading ? (
          <div className="px-5 space-y-4 pb-8">
            {[1, 2, 3].map(i => <div key={i} className="h-56 rounded-3xl shimmer" />)}
          </div>
        ) : (
          <div className="px-5 space-y-4 pb-8">
            {plans?.map((plan, idx) => {
              const grad = CARD_GRADIENTS[idx % CARD_GRADIENTS.length];
              const isPopular = plan.badge?.toLowerCase().includes("popular") || idx === 1;
              const isBestValue = idx === 2;
              const totalROI = (plan.hourlyRatePercent * plan.durationHours).toFixed(0);
              return (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.08 }}
                  whileHover={{ scale: 1.01, y: -2 }}
                  className="rounded-3xl overflow-hidden relative"
                  style={{
                    background: `linear-gradient(135deg, ${grad.from}18, ${grad.to}0c)`,
                    border: isBestValue ? `1px solid ${grad.from}55` : `1px solid ${grad.from}35`,
                    boxShadow: isBestValue
                      ? `0 0 36px ${grad.from}22, 0 8px 32px ${grad.from}18`
                      : `0 8px 32px ${grad.from}15`,
                  }}
                  data-testid={`card-plan-${plan.id}`}
                >
                  {/* Top accent bar */}
                  <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${grad.from}, ${grad.to})` }} />

                  {isPopular && (
                    <div className="absolute top-4 right-4 text-[10px] font-black px-2.5 py-1 rounded-full text-black"
                      style={{ background: `linear-gradient(135deg, ${grad.from}, ${grad.to})` }}>
                      🔥 Most Popular
                    </div>
                  )}

                  {!isPopular && idx === 2 && (
                    <div className="absolute top-4 right-4 text-[10px] font-black px-2.5 py-1 rounded-full text-black flex items-center gap-1"
                      style={{ background: `linear-gradient(135deg, ${grad.from}, ${grad.to})` }}>
                      ⭐ Best Value
                    </div>
                  )}

                  {plan.badge && !isPopular && idx !== 2 && (
                    <div className="absolute top-4 right-4 text-[10px] font-bold px-2.5 py-1 rounded-full"
                      style={{ background: `${grad.from}22`, color: grad.from, border: `1px solid ${grad.from}40` }}>
                      {plan.badge}
                    </div>
                  )}

                  <div className="p-5">
                    <div className="mb-4">
                      <h3 className="text-lg font-black text-foreground">{plan.name}</h3>
                      {plan.description && (
                        <p className="text-xs text-muted-foreground mt-0.5">{plan.description}</p>
                      )}
                      <p className="text-xs font-bold mt-1.5" style={{ color: '#00FFA3' }}>
                        Earn ~{totalROI}% in {plan.durationHours} hours
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-3 mb-5">
                      <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(0,0,0,0.2)' }}>
                        <TrendingUp className="w-4 h-4 mx-auto mb-1" style={{ color: grad.from }} />
                        <p className="text-[10px] text-muted-foreground">Hourly ROI</p>
                        <p className="font-black text-base" style={{ color: grad.from }}>{plan.hourlyRatePercent}%</p>
                      </div>
                      <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(0,0,0,0.2)' }}>
                        <Clock className="w-4 h-4 mx-auto mb-1" style={{ color: grad.to }} />
                        <p className="text-[10px] text-muted-foreground">Duration</p>
                        <p className="font-black text-base" style={{ color: grad.to }}>{plan.durationHours}h</p>
                      </div>
                      <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(0,0,0,0.2)' }}>
                        <Zap className="w-4 h-4 mx-auto mb-1" style={{ color: '#00FFA3' }} />
                        <p className="text-[10px] text-muted-foreground">Total ROI</p>
                        <p className="font-black text-base profit-green">
                          {(plan.hourlyRatePercent * plan.durationHours).toFixed(0)}%
                        </p>
                      </div>
                    </div>

                    <div className="mb-4">
                      <span className="text-xs text-muted-foreground">
                        Min: <span className="font-semibold text-foreground">{formatUSD(plan.minAmount)}</span>
                        {" · Max: "}
                        <span className="font-semibold text-foreground">
                          {plan.maxAmount ? formatUSD(plan.maxAmount) : "Unlimited"}
                        </span>
                      </span>
                    </div>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => openSheet(plan.id)}
                      className="w-full py-3.5 rounded-2xl font-bold text-sm text-black"
                      style={{
                        background: `linear-gradient(135deg, ${grad.from}, ${grad.to})`,
                        boxShadow: `0 4px 20px ${grad.from}50`,
                      }}
                      data-testid={`button-invest-${plan.id}`}
                    >
                      🚀 Start Earning Now
                    </motion.button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── Investment bottom sheet ─── */}
      <AnimatePresence>
        {selectedPlan && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
              style={{ zIndex: 9998 }}
              onClick={closeSheet}
            />

            {/* Sheet — flex column so button stays pinned at bottom */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto rounded-t-3xl flex flex-col"
              style={{
                zIndex: 9999,
                maxHeight: "90dvh",
                background: 'hsl(222,40%,10%)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderBottom: 'none',
              }}
            >
              {/* ── Drag handle ── */}
              <div className="flex justify-center pt-3 pb-1 shrink-0">
                <div className="w-10 h-1 rounded-full bg-white/20" />
              </div>

              {/* ── Header row ── */}
              <div className="px-5 pt-2 pb-3 flex items-center justify-between shrink-0 border-b border-white/5">
                <div>
                  <h3 className="font-black text-lg leading-tight">{selectedPlan.name}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {selectedPlan.hourlyRatePercent}% hourly · {selectedPlan.durationHours}h duration
                  </p>
                </div>
                <button
                  onClick={closeSheet}
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 ml-3"
                  style={{ background: 'rgba(255,255,255,0.08)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* ── Scrollable content area (NO button here) ── */}
              <div className="flex-1 overflow-y-auto px-5 py-4" style={{ WebkitOverflowScrolling: 'touch' }}>
                <AnimatePresence mode="wait">
                  {step === "enter" ? (
                    <motion.div
                      key="enter"
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      className="space-y-4"
                    >
                      {/* Balance info */}
                      <div className="rounded-2xl p-4"
                        style={{ background: 'rgba(0,194,255,0.08)', border: '1px solid rgba(0,194,255,0.2)' }}>
                        <div className="flex justify-between text-sm mb-2">
                          <span className="text-muted-foreground">Your balance</span>
                          <span className="font-bold" style={{ color: '#00C2FF' }}>
                            {formatUSD(wallet?.balance || 0)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm mb-2">
                          <span className="text-muted-foreground">Min deposit</span>
                          <span className="font-semibold">{formatUSD(selectedPlan.minAmount)}</span>
                        </div>
                        {selectedPlan.maxAmount && (
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Max deposit</span>
                            <span className="font-semibold">{formatUSD(selectedPlan.maxAmount)}</span>
                          </div>
                        )}
                      </div>

                      {/* Amount input */}
                      <div>
                        <label className="text-sm font-semibold block mb-2">
                          Investment Amount (USDT)
                        </label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground select-none">
                            USDT
                          </span>
                          <Input
                            type="number"
                            value={amount}
                            onChange={e => setAmount(e.target.value)}
                            className="pl-14 h-14 text-xl font-bold rounded-2xl"
                            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)' }}
                            placeholder="0.00"
                            min={selectedPlan.minAmount}
                            max={selectedPlan.maxAmount || undefined}
                            data-testid="input-invest-amount"
                          />
                        </div>
                      </div>

                      {/* Quick fill buttons */}
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          selectedPlan.minAmount,
                          selectedPlan.minAmount * 2,
                          selectedPlan.minAmount * 5,
                          selectedPlan.minAmount * 10,
                        ].map(amt => (
                          <motion.button
                            key={amt}
                            whileTap={{ scale: 0.92 }}
                            onClick={() => setAmount(amt.toString())}
                            className="py-2 rounded-xl text-xs font-bold transition-all"
                            style={{
                              background: parseFloat(amount) === amt
                                ? 'linear-gradient(135deg, #00C2FF, #7B61FF)'
                                : 'rgba(255,255,255,0.06)',
                              color: parseFloat(amount) === amt ? '#000' : undefined,
                            }}
                          >
                            {amt >= 1000 ? `${(amt / 1000).toFixed(amt % 1000 === 0 ? 0 : 1)}k` : amt}
                          </motion.button>
                        ))}
                      </div>

                      {/* Insufficient balance warning */}
                      {isInsufficient && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="rounded-xl p-3 flex items-start gap-2"
                          style={{ background: 'rgba(255,107,107,0.1)', border: '1px solid rgba(255,107,107,0.25)' }}
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: '#FF6B6B' }} />
                          <p className="text-xs leading-relaxed" style={{ color: '#FF6B6B' }}>
                            Insufficient balance. You need{" "}
                            <strong>{formatUSD(numAmount - (wallet?.balance || 0))}</strong> more.{" "}
                            <Link href="/deposit" className="underline font-bold" onClick={closeSheet}>
                              Deposit now →
                            </Link>
                          </p>
                        </motion.div>
                      )}

                      {/* Expected earnings preview */}
                      {numAmount >= selectedPlan.minAmount && !isInsufficient && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="rounded-2xl p-4"
                          style={{ background: 'rgba(0,255,163,0.06)', border: '1px solid rgba(0,255,163,0.2)' }}
                        >
                          <p className="text-xs font-semibold mb-3" style={{ color: '#00FFA3' }}>
                            📊 Expected Earnings
                          </p>
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Per hour</span>
                              <span className="font-bold profit-green">+{formatUSD(expectedHourlyEarning)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Total ({selectedPlan.durationHours}h)</span>
                              <span className="font-bold profit-green">+{formatUSD(expectedTotalEarning)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Total ROI</span>
                              <span className="font-bold profit-green">{expectedROI.toFixed(1)}%</span>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {/* Spacer so content isn't hidden behind sticky footer */}
                      <div className="h-2" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="confirm"
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      className="space-y-4"
                    >
                      {/* Big amount display */}
                      <div
                        className="rounded-2xl p-6 text-center"
                        style={{
                          background: 'linear-gradient(135deg, rgba(0,194,255,0.1), rgba(123,97,255,0.1))',
                          border: '1px solid rgba(0,194,255,0.2)',
                        }}
                      >
                        <p className="text-muted-foreground text-sm mb-1">You are investing</p>
                        <p className="text-4xl font-black grad-text mb-1">{formatUSD(numAmount)}</p>
                        <p className="text-xs text-muted-foreground">
                          in <span className="text-foreground font-semibold">{selectedPlan.name}</span>
                        </p>
                      </div>

                      {/* Summary rows */}
                      <div
                        className="rounded-2xl overflow-hidden divide-y"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                      >
                        {[
                          { label: "Hourly earnings", value: `+${formatUSD(expectedHourlyEarning)}`, color: '#00FFA3' },
                          { label: "Total earnings", value: `+${formatUSD(expectedTotalEarning)}`, color: '#00FFA3' },
                          { label: "Duration", value: `${selectedPlan.durationHours} hours` },
                          { label: "Hourly rate", value: `${selectedPlan.hourlyRatePercent}%` },
                          { label: "Deducted from balance", value: `-${formatUSD(numAmount)}`, color: '#FF6B6B' },
                        ].map(row => (
                          <div
                            key={row.label}
                            className="flex justify-between items-center px-4 py-3"
                            style={{ borderColor: 'rgba(255,255,255,0.05)' }}
                          >
                            <span className="text-sm text-muted-foreground">{row.label}</span>
                            <span
                              className="text-sm font-bold"
                              style={row.color ? { color: row.color } : undefined}
                            >
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Spacer */}
                      <div className="h-2" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* ── Sticky footer — always visible ── */}
              <div
                className="shrink-0 px-5 pt-3 pb-8 border-t"
                style={{
                  borderColor: 'rgba(255,255,255,0.06)',
                  background: 'hsl(222,40%,10%)',
                }}
              >
                {step === "enter" ? (
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setStep("confirm")}
                    disabled={!isValidAmount}
                    className="w-full h-14 rounded-2xl font-black text-base text-black transition-all disabled:opacity-40"
                    style={{
                      background: 'linear-gradient(135deg, #00C2FF, #7B61FF)',
                      boxShadow: isValidAmount ? '0 4px 24px rgba(0,194,255,0.4)' : 'none',
                    }}
                  >
                    {!isValidAmount && numAmount > 0 && numAmount < selectedPlan.minAmount
                      ? `Minimum is ${formatUSD(selectedPlan.minAmount)}`
                      : isInsufficient
                      ? "Insufficient Balance"
                      : "Review Investment →"}
                  </motion.button>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setStep("enter")}
                      className="h-14 rounded-2xl font-semibold text-sm transition-all"
                      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}
                    >
                      ← Back
                    </button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={handleInvest}
                      disabled={createInvestment.isPending}
                      className="h-14 rounded-2xl font-black text-sm text-black transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      style={{
                        background: 'linear-gradient(135deg, #00C2FF, #7B61FF)',
                        boxShadow: '0 4px 24px rgba(0,194,255,0.4)',
                      }}
                      data-testid="button-confirm-invest"
                    >
                      {createInvestment.isPending ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        "🚀 Start Earning Now"
                      )}
                    </motion.button>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </UserLayout>
  );
}
