import { UserLayout } from "@/components/layout/UserLayout";
import {
  useListPaymentMethods,
  useCreateDeposit,
  useListMyDeposits,
  useGetPlatformSettings,
  getListMyDepositsQueryKey,
} from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Copy, CheckCircle2, Upload, Image as ImageIcon, ChevronRight, Clock, ArrowLeft } from "lucide-react";
import { useState, useEffect, useRef, useCallback } from "react";
import { formatUSD } from "@/lib/format";
import { motion, AnimatePresence } from "framer-motion";
import QRCode from "qrcode";

const depositSchema = z.object({
  methodId: z.string().min(1),
  amount: z.coerce.number().min(1),
  txReference: z.string().min(1),
  screenshotUrl: z.string().min(1),
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const NETWORKS = [
  { id: "trc20", label: "TRC-20", sub: "TRON Network", color: "#E84142", icon: "🔴" },
  { id: "bep20", label: "BEP-20", sub: "BSC Network", color: "#F0B90B", icon: "🟡" },
  { id: "sol",   label: "SOL",    sub: "Solana Network", color: "#9945FF", icon: "🟣" },
];

const COUNTDOWN_SECS = 15 * 60; // 15 minutes

function QRCanvas({ value }: { value: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current && value) {
      QRCode.toCanvas(ref.current, value, {
        width: 180,
        margin: 2,
        color: { dark: "#000000", light: "#ffffff" },
      }).catch(() => {});
    }
  }, [value]);
  return <canvas ref={ref} className="rounded-xl" />;
}

function Countdown({ seconds }: { seconds: number }) {
  const [remaining, setRemaining] = useState(seconds);
  useEffect(() => {
    if (remaining <= 0) return;
    const t = setInterval(() => setRemaining(r => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const m = Math.floor(remaining / 60);
  const s = remaining % 60;
  const pct = (remaining / seconds) * 100;
  const isUrgent = remaining < 120;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-24 h-24">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2.5" />
          <circle
            cx="18" cy="18" r="15.9" fill="none"
            stroke={isUrgent ? "#FF6B6B" : "#00C2FF"}
            strokeWidth="2.5"
            strokeDasharray="100"
            strokeDashoffset={100 - pct}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <Clock className="w-4 h-4 mb-0.5" style={{ color: isUrgent ? '#FF6B6B' : '#00C2FF' }} />
          <span className="text-sm font-black tabular-nums" style={{ color: isUrgent ? '#FF6B6B' : '#00C2FF' }}>
            {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
          </span>
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground text-center">
        {remaining > 0 ? "Waiting for blockchain confirmation..." : "Session expired. Please start again."}
      </p>
    </div>
  );
}

export default function Deposit() {
  const { data: methods, isLoading: loadingMethods } = useListPaymentMethods();
  const { data: history, isLoading: loadingHistory } = useListMyDeposits();
  const { data: settings } = useGetPlatformSettings();
  const createDeposit = useCreateDeposit();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Multi-step state
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [enteredAmount, setEnteredAmount] = useState("");
  const [selectedNetwork, setSelectedNetwork] = useState<string>("");
  const [selectedMethodId, setSelectedMethodId] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [txRef, setTxRef] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const numAmount = parseFloat(enteredAmount) || 0;
  const minDeposit = settings?.minDeposit ?? 10;
  const screenshotFileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  // Filter payment methods for the selected network
  const activeMethodsForNetwork = (methods?.filter(m => m.active && m.network === selectedNetwork) || []);

  // Auto-select first matching method when network changes
  useEffect(() => {
    if (activeMethodsForNetwork.length > 0) {
      setSelectedMethodId(activeMethodsForNetwork[0].id);
    } else {
      setSelectedMethodId("");
    }
  }, [selectedNetwork]);

  const selectedMethod = methods?.find(m => m.id === selectedMethodId);
  const walletAddress = selectedMethod?.address ?? "";

  const copyAddress = useCallback(() => {
    navigator.clipboard.writeText(walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Address copied!", duration: 2000 });
  }, [walletAddress, toast]);

  const handleSubmitDeposit = () => {
    if (!txRef.trim()) {
      toast({ title: "Enter transaction ID", variant: "destructive" });
      return;
    }
    if (!screenshotUrl) {
      toast({ title: "Upload payment screenshot", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    createDeposit.mutate(
      { data: { methodId: selectedMethodId || activeMethodsForNetwork[0]?.id || "", amount: numAmount, txReference: txRef, screenshotUrl } },
      {
        onSuccess: () => {
          toast({ title: "Deposit submitted!", description: "Pending admin approval. Usually within 30 minutes." });
          setStep(1);
          setEnteredAmount("");
          setSelectedNetwork("");
          setTxRef("");
          setScreenshotUrl("");
          queryClient.invalidateQueries({ queryKey: getListMyDepositsQueryKey() });
        },
        onError: (err: any) => {
          toast({ title: "Submission failed", description: err.message, variant: "destructive" });
        },
        onSettled: () => setSubmitting(false),
      },
    );
  };

  const handleScreenshotFile = useCallback(async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "File too large (max 10 MB)", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${basePath}/api/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(err.error ?? "Upload failed");
      }
      const { url } = await res.json() as { url: string };
      setScreenshotUrl(url);
      toast({ title: "Screenshot uploaded ✓" });
    } catch (e: any) {
      toast({ title: e?.message ?? "Upload failed. Try again.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }, [basePath, toast]);

  const getStatusColor = (status: string) => {
    if (status === "approved") return { color: "#00FFA3", bg: "rgba(0,255,163,0.1)" };
    if (status === "rejected") return { color: "#FF6B6B", bg: "rgba(255,107,107,0.1)" };
    return { color: "#FFD166", bg: "rgba(255,209,102,0.1)" };
  };

  const stepLabels = ["Amount", "Network", "Send & Confirm"];

  return (
    <UserLayout>
      <div className="flex-1 bg-background">
        {/* Header */}
        <div className="px-5 pt-10 pb-6">
          <h1 className="text-2xl font-black tracking-tight">
            <span className="grad-text">Deposit USDT</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Fast · Secure · Blockchain-powered</p>
        </div>

        <Tabs defaultValue="new" className="w-full">
          <div className="px-5 mb-5">
            <TabsList className="w-full grid grid-cols-2 h-10 rounded-xl"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <TabsTrigger value="new" className="rounded-lg text-xs font-semibold data-[state=active]:text-black"
                style={{ ['--tw-shadow' as any]: 'none' }}>New Deposit</TabsTrigger>
              <TabsTrigger value="history" className="rounded-lg text-xs font-semibold data-[state=active]:text-black">History</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="new" className="px-5 pb-8">

            {/* Step indicator */}
            <div className="flex items-center gap-2 mb-6">
              {stepLabels.map((label, i) => {
                const n = i + 1;
                const isDone = step > n;
                const isActive = step === n;
                return (
                  <div key={n} className="flex items-center gap-2 flex-1">
                    <div className="flex flex-col items-center gap-1">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all`}
                        style={{
                          background: isDone ? '#00FFA3' : isActive ? 'linear-gradient(135deg, #00C2FF, #7B61FF)' : 'rgba(255,255,255,0.08)',
                          color: isDone || isActive ? '#000' : 'rgba(255,255,255,0.4)',
                        }}>
                        {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : n}
                      </div>
                      <span className={`text-[9px] font-semibold whitespace-nowrap ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {label}
                      </span>
                    </div>
                    {i < stepLabels.length - 1 && (
                      <div className="flex-1 h-0.5 rounded-full mb-4"
                        style={{ background: step > n ? '#00FFA3' : 'rgba(255,255,255,0.08)' }} />
                    )}
                  </div>
                );
              })}
            </div>

            {loadingMethods ? (
              <div className="space-y-3">
                <div className="h-24 rounded-2xl shimmer" />
                <div className="h-24 rounded-2xl shimmer" />
              </div>
            ) : (
              <AnimatePresence mode="wait">

                {/* STEP 1: Amount */}
                {step === 1 && (
                  <motion.div key="step1" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-5">
                    {settings?.depositRules && (
                      <div className="rounded-2xl p-4" style={{ background: 'rgba(0,194,255,0.08)', border: '1px solid rgba(0,194,255,0.2)' }}>
                        <p className="text-xs font-semibold mb-1" style={{ color: '#00C2FF' }}>📋 Deposit Rules</p>
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap">{settings.depositRules}</p>
                      </div>
                    )}

                    <div>
                      <label className="text-sm font-semibold block mb-2">Enter deposit amount</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-muted-foreground">USDT</span>
                        <Input
                          type="number"
                          value={enteredAmount}
                          onChange={e => setEnteredAmount(e.target.value)}
                          className="pl-14 h-16 text-2xl font-black rounded-2xl"
                          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
                          placeholder="0.00"
                          min={10}
                          step="0.01"
                        />
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">Minimum deposit: {minDeposit} USDT</p>
                    </div>

                    {/* Quick amounts */}
                    <div className="grid grid-cols-4 gap-2">
                      {[50, 100, 500, 1000].map(amt => (
                        <motion.button
                          key={amt}
                          whileTap={{ scale: 0.94 }}
                          onClick={() => setEnteredAmount(amt.toString())}
                          className="py-2 rounded-xl text-xs font-bold transition-all"
                          style={{
                            background: enteredAmount === amt.toString() ? 'linear-gradient(135deg, #00C2FF, #7B61FF)' : 'rgba(255,255,255,0.06)',
                            color: enteredAmount === amt.toString() ? '#000' : undefined,
                          }}
                        >
                          {amt}
                        </motion.button>
                      ))}
                    </div>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setStep(2)}
                      disabled={numAmount < minDeposit}
                      className="w-full py-4 rounded-2xl font-black text-sm text-black disabled:opacity-40 flex items-center justify-center gap-2"
                      style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)', boxShadow: '0 4px 20px rgba(0,194,255,0.3)' }}
                    >
                      Continue <ChevronRight className="w-4 h-4" />
                    </motion.button>
                  </motion.div>
                )}

                {/* STEP 2: Network */}
                {step === 2 && (
                  <motion.div key="step2" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-4">
                    <button onClick={() => setStep(1)} className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                      <ArrowLeft className="w-3.5 h-3.5" /> Back
                    </button>

                    <div className="rounded-2xl p-4 text-center mb-4"
                      style={{ background: 'linear-gradient(135deg, rgba(0,194,255,0.1), rgba(123,97,255,0.1))', border: '1px solid rgba(0,194,255,0.2)' }}>
                      <p className="text-xs text-muted-foreground mb-1">Depositing</p>
                      <p className="text-3xl font-black grad-text">{formatUSD(numAmount)}</p>
                    </div>

                    <p className="text-sm font-semibold">Select network</p>

                    {NETWORKS.map(net => (
                      <motion.button
                        key={net.id}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setSelectedNetwork(net.id)}
                        className="w-full rounded-2xl p-4 flex items-center gap-4 text-left transition-all"
                        style={{
                          background: selectedNetwork === net.id ? `${net.color}15` : 'rgba(255,255,255,0.04)',
                          border: `1px solid ${selectedNetwork === net.id ? net.color + '50' : 'rgba(255,255,255,0.07)'}`,
                        }}
                      >
                        <span className="text-2xl">{net.icon}</span>
                        <div className="flex-1">
                          <p className="font-bold">{net.label}</p>
                          <p className="text-xs text-muted-foreground">{net.sub}</p>
                        </div>
                        {selectedNetwork === net.id && <CheckCircle2 className="w-5 h-5" style={{ color: net.color }} />}
                      </motion.button>
                    ))}

                    {/* Payment method selector if multiple active */}
                    {activeMethodsForNetwork.length > 1 && (
                      <div>
                        <p className="text-sm font-semibold mb-2">Payment channel</p>
                        <div className="space-y-2">
                          {activeMethodsForNetwork.map(m => (
                            <button key={m.id} onClick={() => setSelectedMethodId(m.id)}
                              className="w-full rounded-xl p-3 flex items-center justify-between text-sm"
                              style={{
                                background: selectedMethodId === m.id ? 'rgba(0,194,255,0.1)' : 'rgba(255,255,255,0.04)',
                                border: `1px solid ${selectedMethodId === m.id ? 'rgba(0,194,255,0.3)' : 'rgba(255,255,255,0.07)'}`,
                              }}>
                              <span>{m.label}</span>
                              {selectedMethodId === m.id && <CheckCircle2 className="w-4 h-4" style={{ color: '#00C2FF' }} />}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setStep(3)}
                      disabled={!selectedNetwork}
                      className="w-full py-4 rounded-2xl font-black text-sm text-black disabled:opacity-40 flex items-center justify-center gap-2"
                      style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)', boxShadow: '0 4px 20px rgba(0,194,255,0.3)' }}
                    >
                      Get Wallet Address <ChevronRight className="w-4 h-4" />
                    </motion.button>
                  </motion.div>
                )}

                {/* STEP 3: Send + Confirm */}
                {step === 3 && (
                  <motion.div key="step3" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-5">
                    <button onClick={() => setStep(2)} className="flex items-center gap-1 text-xs text-muted-foreground">
                      <ArrowLeft className="w-3.5 h-3.5" /> Back
                    </button>

                    {/* Summary */}
                    <div className="flex gap-3">
                      <div className="flex-1 rounded-2xl p-3 text-center"
                        style={{ background: 'rgba(0,194,255,0.08)', border: '1px solid rgba(0,194,255,0.2)' }}>
                        <p className="text-[10px] text-muted-foreground mb-1">Amount</p>
                        <p className="font-black text-lg grad-text">{formatUSD(numAmount)}</p>
                      </div>
                      <div className="flex-1 rounded-2xl p-3 text-center"
                        style={{ background: 'rgba(123,97,255,0.08)', border: '1px solid rgba(123,97,255,0.2)' }}>
                        <p className="text-[10px] text-muted-foreground mb-1">Network</p>
                        <p className="font-black text-lg" style={{ color: '#7B61FF' }}>
                          {NETWORKS.find(n => n.id === selectedNetwork)?.label || selectedNetwork.toUpperCase()}
                        </p>
                      </div>
                    </div>

                    {/* Countdown */}
                    <div className="flex justify-center py-2">
                      <Countdown seconds={COUNTDOWN_SECS} />
                    </div>

                    {walletAddress ? (
                      <>
                        {/* QR code */}
                        <div className="flex flex-col items-center gap-3 py-4 rounded-2xl"
                          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                          <QRCanvas value={walletAddress} />
                          <p className="text-[10px] text-muted-foreground">Scan to get wallet address</p>
                        </div>

                        {/* Address */}
                        <div>
                          <p className="text-xs font-semibold mb-2">Wallet address ({NETWORKS.find(n => n.id === selectedNetwork)?.label})</p>
                          <div className="flex items-center gap-2 p-3 rounded-2xl"
                            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                            <code className="text-xs flex-1 break-all font-mono text-foreground">{walletAddress}</code>
                            <motion.button
                              whileTap={{ scale: 0.9 }}
                              onClick={copyAddress}
                              className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-all"
                              style={{ background: copied ? 'rgba(0,255,163,0.15)' : 'rgba(0,194,255,0.15)' }}
                            >
                              {copied ? <CheckCircle2 className="w-4 h-4" style={{ color: '#00FFA3' }} /> : <Copy className="w-4 h-4" style={{ color: '#00C2FF' }} />}
                            </motion.button>
                          </div>
                          {selectedMethod?.instructions && (
                            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{selectedMethod.instructions}</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="rounded-2xl p-4 text-center"
                        style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.2)' }}>
                        <p className="text-sm font-semibold" style={{ color: '#FF6B6B' }}>No deposit address available</p>
                        <p className="text-xs text-muted-foreground mt-1">The admin hasn't configured a deposit address for this network yet. Please try a different network or contact support.</p>
                      </div>
                    )}

                    {/* Transaction ID */}
                    <div>
                      <label className="text-sm font-semibold block mb-2">Transaction ID / Hash</label>
                      <Input
                        value={txRef}
                        onChange={e => setTxRef(e.target.value)}
                        placeholder="Paste your transaction hash here"
                        className="rounded-2xl"
                        style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
                      />
                    </div>

                    {/* Screenshot upload */}
                    <div>
                      <label className="text-sm font-semibold block mb-2">Payment screenshot</label>
                      <input
                        ref={screenshotFileRef}
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleScreenshotFile(f);
                          e.target.value = "";
                        }}
                      />
                      {screenshotUrl ? (
                        <div className="flex items-center gap-3 p-3 rounded-2xl"
                          style={{ background: 'rgba(0,255,163,0.08)', border: '1px solid rgba(0,255,163,0.2)' }}>
                          <ImageIcon className="w-5 h-5 shrink-0" style={{ color: '#00FFA3' }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold" style={{ color: '#00FFA3' }}>Screenshot uploaded ✓</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => screenshotFileRef.current?.click()}
                            className="text-xs underline text-muted-foreground shrink-0"
                          >
                            Replace
                          </button>
                        </div>
                      ) : (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          onClick={() => screenshotFileRef.current?.click()}
                          disabled={uploading}
                          className="w-full rounded-2xl flex flex-col items-center justify-center gap-2 py-8 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
                          style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.12)' }}
                        >
                          {uploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
                          <span>{uploading ? "Uploading..." : "Upload payment screenshot"}</span>
                        </motion.button>
                      )}
                    </div>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={handleSubmitDeposit}
                      disabled={submitting || !txRef.trim() || !screenshotUrl}
                      className="w-full py-4 rounded-2xl font-black text-sm text-black disabled:opacity-40 flex items-center justify-center gap-2"
                      style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)', boxShadow: '0 4px 20px rgba(0,194,255,0.3)' }}
                    >
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit Deposit"}
                    </motion.button>
                  </motion.div>
                )}

              </AnimatePresence>
            )}
          </TabsContent>

          {/* HISTORY */}
          <TabsContent value="history" className="px-5 pb-8">
            {loadingHistory ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <div key={i} className="h-20 rounded-2xl shimmer" />)}
              </div>
            ) : !history || history.length === 0 ? (
              <div className="text-center py-12 rounded-2xl"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.1)' }}>
                <p className="text-muted-foreground text-sm">No deposit history yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((dep) => {
                  const sc = getStatusColor(dep.status);
                  return (
                    <motion.div
                      key={dep.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl overflow-hidden"
                      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                    >
                      <div className="p-4 flex justify-between items-center">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-bold text-lg">{formatUSD(dep.amount)}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full capitalize"
                              style={{ background: sc.bg, color: sc.color }}>
                              {dep.status}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">{dep.methodLabel}</p>
                        </div>
                        <p className="text-xs text-muted-foreground">{new Date(dep.createdAt).toLocaleDateString()}</p>
                      </div>
                      <div className="px-4 pb-3 space-y-1">
                        <p className="text-xs text-muted-foreground truncate">Ref: {dep.txReference}</p>
                        {dep.screenshotUrl && (
                          <a href={`${basePath}/api/storage${dep.screenshotUrl}`} target="_blank" rel="noopener noreferrer"
                            className="text-xs inline-flex items-center gap-1 underline" style={{ color: '#00C2FF' }}>
                            <ImageIcon className="w-3 h-3" /> View screenshot
                          </a>
                        )}
                        {dep.adminNote && (
                          <p className="text-xs p-2 rounded-lg mt-1"
                            style={{ background: 'rgba(255,255,255,0.05)' }}>
                            <span className="font-semibold">Note: </span>{dep.adminNote}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </UserLayout>
  );
}
