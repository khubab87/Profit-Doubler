import { UserLayout } from "@/components/layout/UserLayout";
import {
  useLookupTransferRecipient,
  getLookupTransferRecipientQueryKey,
  useCreateTransfer,
  useListTransferHistory,
  getListTransferHistoryQueryKey,
  getGetWalletQueryKey,
  getGetMeQueryKey,
  getGetDashboardSummaryQueryKey,
  useGetPlatformSettings,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatUSD } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import {
  SendHorizonal, ArrowDownLeft, ArrowUpRight,
  CheckCircle2, Loader2, X, User, History,
  AlertCircle, Ban,
} from "lucide-react";
import { useState, useEffect } from "react";
function useDebounceLocal(value: string, delay = 600) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

type Step = "input" | "confirm" | "success";

export default function Transfer() {
  const { data: settings } = useGetPlatformSettings();
  const [step, setStep] = useState<Step>("input");
  const [recipientId, setRecipientId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [tab, setTab] = useState<"send" | "history">("send");
  const transfersGloballyBlocked = settings?.transfersEnabled === false;

  const debouncedId = useDebounceLocal(recipientId.trim(), 500);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const {
    data: recipient,
    isLoading: lookingUp,
    error: lookupError,
  } = useLookupTransferRecipient(debouncedId, {
    query: {
      queryKey: getLookupTransferRecipientQueryKey(debouncedId),
      enabled: debouncedId.length >= 4,
      retry: false,
    },
  });

  const { data: history, isLoading: historyLoading } = useListTransferHistory();
  const transfer = useCreateTransfer();

  const amountNum = parseFloat(amount) || 0;
  const canProceed = !!recipient && amountNum > 0 && !lookingUp;

  const handleConfirm = () => {
    if (!recipient || amountNum <= 0) return;
    transfer.mutate(
      {
        data: {
          recipientDisplayId: recipient.displayId,
          amount: amountNum,
          note: note.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          setStep("success");
          queryClient.invalidateQueries({ queryKey: getListTransferHistoryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        },
        onError: (err: any) => {
          setStep("input");
          toast({
            title: "Transfer Failed",
            description: err?.response?.data?.error || err.message || "Transfer failed",
            variant: "destructive",
          });
        },
      }
    );
  };

  const handleReset = () => {
    setStep("input");
    setRecipientId("");
    setAmount("");
    setNote("");
    transfer.reset();
  };

  return (
    <UserLayout>
      <div className="flex-1 bg-background">
        {/* Header */}
        <div className="px-5 pt-10 pb-6">
          <h1 className="text-2xl font-black tracking-tight">
            <span className="grad-text">Transfer</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Send funds to any InvestPro user instantly</p>
        </div>

        {/* Global transfer lock banner */}
        {transfersGloballyBlocked && (
          <div className="mx-5 mb-4 flex items-start gap-3 p-4 rounded-xl" style={{ background: 'rgba(255,107,107,0.1)', border: '1px solid rgba(255,107,107,0.25)' }}>
            <Ban className="w-5 h-5 text-[#FF6B6B] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#FF6B6B]">Transfers Temporarily Unavailable</p>
              <p className="text-xs text-muted-foreground mt-0.5">This feature is temporarily unavailable. Please try again later.</p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="px-5 mb-6">
          <div className="flex rounded-2xl p-1 gap-1" style={{ background: 'rgba(255,255,255,0.05)' }}>
            {[
              { key: "send", label: "Send Money", icon: SendHorizonal },
              { key: "history", label: "History", icon: History },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key as "send" | "history")}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all"
                style={tab === key ? {
                  background: 'linear-gradient(135deg, rgba(0,194,255,0.2), rgba(123,97,255,0.2))',
                  color: '#00C2FF',
                  border: '1px solid rgba(0,194,255,0.3)',
                } : { color: 'rgba(255,255,255,0.4)' }}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === "send" ? (
          <div className="px-5 pb-8">
            <AnimatePresence mode="wait">

              {/* ─── Input Step ─── */}
              {step === "input" && (
                <motion.div
                  key="input"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="space-y-4"
                >
                  {/* Recipient ID */}
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
                      Recipient ID
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={recipientId}
                        onChange={e => setRecipientId(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="Enter 6-digit ID"
                        maxLength={6}
                        className="w-full rounded-2xl px-4 py-4 text-base font-mono font-bold tracking-[0.3em] text-center outline-none transition-all"
                        style={{
                          background: 'rgba(255,255,255,0.05)',
                          border: recipient ? '1px solid rgba(0,255,163,0.4)' : lookupError ? '1px solid rgba(255,107,107,0.4)' : '1px solid rgba(255,255,255,0.1)',
                          color: '#fff',
                        }}
                      />
                      {lookingUp && (
                        <div className="absolute right-4 top-1/2 -translate-y-1/2">
                          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                        </div>
                      )}
                      {recipient && !lookingUp && (
                        <div className="absolute right-4 top-1/2 -translate-y-1/2">
                          <CheckCircle2 className="w-4 h-4 text-[#00FFA3]" />
                        </div>
                      )}
                    </div>

                    {/* Recipient preview */}
                    <AnimatePresence>
                      {recipient && !lookingUp && (
                        <motion.div
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          className="mt-2 flex items-center gap-3 rounded-xl px-4 py-3"
                          style={{ background: 'rgba(0,255,163,0.08)', border: '1px solid rgba(0,255,163,0.15)' }}
                        >
                          <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-black"
                            style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)' }}>
                            {recipient.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-foreground">{recipient.displayName}</p>
                            <p className="text-xs text-muted-foreground">ID: #{recipient.displayId}</p>
                          </div>
                          <CheckCircle2 className="w-4 h-4 text-[#00FFA3] ml-auto" />
                        </motion.div>
                      )}
                      {lookupError && debouncedId.length >= 4 && !lookingUp && (
                        <motion.div
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className="mt-2 flex items-center gap-2 rounded-xl px-4 py-2.5"
                          style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.2)' }}
                        >
                          <AlertCircle className="w-4 h-4 text-[#FF6B6B] shrink-0" />
                          <p className="text-xs text-[#FF6B6B]">
                            {(lookupError as any)?.response?.data?.error || "User not found"}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Amount */}
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
                      Amount (USDT)
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-bold">$</span>
                      <input
                        type="number"
                        value={amount}
                        onChange={e => setAmount(e.target.value)}
                        placeholder="0.00"
                        min="0.01"
                        step="0.01"
                        className="w-full rounded-2xl pl-8 pr-16 py-4 text-xl font-black outline-none transition-all"
                        style={{
                          background: 'rgba(255,255,255,0.05)',
                          border: '1px solid rgba(255,255,255,0.1)',
                          color: '#fff',
                        }}
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">USDT</span>
                    </div>
                  </div>

                  {/* Note (optional) */}
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
                      Note <span className="normal-case font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={e => setNote(e.target.value.slice(0, 200))}
                      placeholder="Add a message..."
                      className="w-full rounded-2xl px-4 py-3 text-sm outline-none transition-all"
                      style={{
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        color: '#fff',
                      }}
                    />
                  </div>

                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setStep("confirm")}
                    disabled={!canProceed}
                    className="w-full py-4 rounded-2xl font-black text-sm transition-all disabled:opacity-40"
                    style={{
                      background: canProceed
                        ? 'linear-gradient(135deg, #00C2FF, #7B61FF)'
                        : 'rgba(255,255,255,0.08)',
                      color: canProceed ? '#000' : undefined,
                      boxShadow: canProceed ? '0 4px 24px rgba(0,194,255,0.3)' : 'none',
                    }}
                  >
                    Continue →
                  </motion.button>
                </motion.div>
              )}

              {/* ─── Confirm Step ─── */}
              {step === "confirm" && recipient && (
                <motion.div
                  key="confirm"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-4"
                >
                  <div className="rounded-3xl p-6 text-center"
                    style={{ background: 'linear-gradient(135deg, rgba(0,194,255,0.08), rgba(123,97,255,0.08))', border: '1px solid rgba(0,194,255,0.15)' }}>
                    <div className="w-16 h-16 rounded-full flex items-center justify-center font-black text-xl text-black mx-auto mb-4"
                      style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)' }}>
                      {recipient.displayName.charAt(0).toUpperCase()}
                    </div>
                    <p className="text-xs text-muted-foreground mb-1">Sending to</p>
                    <p className="font-black text-lg text-foreground">{recipient.displayName}</p>
                    <p className="text-sm text-muted-foreground mb-5">#{recipient.displayId}</p>
                    <div className="text-4xl font-black grad-text mb-1">
                      {formatUSD(amountNum)}
                    </div>
                    <p className="text-sm text-muted-foreground">USDT</p>
                    {note && (
                      <p className="mt-3 text-xs text-muted-foreground italic">"{note}"</p>
                    )}
                  </div>

                  <div className="rounded-2xl p-4 space-y-3"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Recipient</span>
                      <span className="font-semibold">{recipient.displayName}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Recipient ID</span>
                      <span className="font-mono font-bold">#{recipient.displayId}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Amount</span>
                      <span className="font-bold text-[#00FFA3]">{formatUSD(amountNum)} USDT</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Fee</span>
                      <span className="font-semibold text-[#00FFA3]">Free</span>
                    </div>
                    <div className="border-t border-white/10 pt-3 flex justify-between text-sm font-bold">
                      <span>Total deducted</span>
                      <span>{formatUSD(amountNum)} USDT</span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setStep("input")}
                      className="flex-1 py-4 rounded-2xl font-bold text-sm"
                      style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}
                    >
                      Edit
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={handleConfirm}
                      disabled={transfer.isPending}
                      className="flex-[2] py-4 rounded-2xl font-black text-sm transition-all disabled:opacity-60"
                      style={{
                        background: 'linear-gradient(135deg, #00C2FF, #7B61FF)',
                        color: '#000',
                        boxShadow: '0 4px 24px rgba(0,194,255,0.3)',
                      }}
                    >
                      {transfer.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                      ) : (
                        "✓ Confirm Transfer"
                      )}
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {/* ─── Success Step ─── */}
              {step === "success" && (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-8"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.1 }}
                    className="w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6"
                    style={{ background: 'linear-gradient(135deg, rgba(0,255,163,0.2), rgba(0,194,255,0.2))', border: '2px solid rgba(0,255,163,0.4)' }}
                  >
                    <CheckCircle2 className="w-12 h-12 text-[#00FFA3]" />
                  </motion.div>
                  <h2 className="text-2xl font-black mb-2">Transfer Sent!</h2>
                  <p className="text-muted-foreground text-sm mb-2">
                    {formatUSD(amountNum)} USDT sent to {recipient?.displayName}
                  </p>
                  <p className="text-xs text-muted-foreground mb-8">#{recipient?.displayId}</p>

                  <div className="flex gap-3">
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={handleReset}
                      className="flex-1 py-4 rounded-2xl font-bold text-sm"
                      style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}
                    >
                      New Transfer
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setTab("history")}
                      className="flex-1 py-4 rounded-2xl font-bold text-sm"
                      style={{ background: 'linear-gradient(135deg, rgba(0,194,255,0.15), rgba(123,97,255,0.15))', border: '1px solid rgba(0,194,255,0.25)', color: '#00C2FF' }}
                    >
                      View History
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          /* ─── History Tab ─── */
          <div className="px-5 pb-8">
            {historyLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <div key={i} className="h-16 rounded-2xl shimmer" />)}
              </div>
            ) : !history || history.length === 0 ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-16"
              >
                <History className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p className="font-semibold text-muted-foreground">No transfers yet</p>
                <p className="text-sm text-muted-foreground mt-1 mb-4">Your transfer history will appear here</p>
                <button
                  onClick={() => setTab("send")}
                  className="text-sm font-bold px-6 py-2.5 rounded-full"
                  style={{ background: 'linear-gradient(135deg, rgba(0,194,255,0.2), rgba(123,97,255,0.2))', color: '#00C2FF', border: '1px solid rgba(0,194,255,0.3)' }}
                >
                  Send your first transfer
                </button>
              </motion.div>
            ) : (
              <div className="space-y-3">
                {history.map((item, i) => {
                  const isSent = item.type === "transfer_out";
                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: i * 0.04 }}
                      className="flex items-center gap-4 rounded-2xl p-4"
                      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                    >
                      <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                        style={{ background: isSent ? 'rgba(255,107,107,0.12)' : 'rgba(0,255,163,0.12)' }}>
                        {isSent
                          ? <ArrowUpRight className="w-5 h-5 text-[#FF6B6B]" />
                          : <ArrowDownLeft className="w-5 h-5 text-[#00FFA3]" />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm">{isSent ? "Sent" : "Received"}</p>
                        {item.note && (
                          <p className="text-xs text-muted-foreground truncate">{item.note}</p>
                        )}
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(item.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-sm" style={{ color: isSent ? '#FF6B6B' : '#00FFA3' }}>
                          {isSent ? "-" : "+"}{formatUSD(item.amount)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">bal: {formatUSD(item.balanceAfter)}</p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </UserLayout>
  );
}
