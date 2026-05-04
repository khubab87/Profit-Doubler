import { UserLayout } from "@/components/layout/UserLayout";
import {
  useCreateWithdrawal,
  useListMyWithdrawals,
  useGetWallet,
  useGetMe,
  useGetPlatformSettings,
  useListWithdrawalNetworks,
  useGetKycStatus,
  getListMyWithdrawalsQueryKey,
  getGetWalletQueryKey,
} from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Wallet,
  AlertCircle,
  Lock,
  ShieldAlert,
  AlertTriangle,
  Clock,
  Ban,
  Info,
} from "lucide-react";
import { formatUSD } from "@/lib/format";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Link } from "wouter";
import { useMemo, useState } from "react";

const withdrawSchema = z.object({
  amount: z.coerce.number().min(0.01, "Amount must be greater than zero"),
  networkId: z.string().min(1, "Select a withdrawal network"),
  walletAddress: z.string().min(5, "Enter your wallet address"),
  withdrawalPassword: z.string().min(1, "Withdrawal password is required"),
});

type WithdrawForm = z.infer<typeof withdrawSchema>;

/** Validate wallet address format per network code (mirrors backend) */
function validateAddress(address: string, networkCode: string): string | null {
  const code = networkCode.toUpperCase();
  if (code === "TRC20") {
    if (!address.startsWith("T")) return "TRC20 address must start with 'T'";
    if (address.length < 30 || address.length > 36) return "Invalid TRC20 address length";
  } else if (code === "BEP20" || code === "ERC20") {
    if (!address.startsWith("0x")) return `${code} address must start with '0x'`;
    if (address.length !== 42) return `Invalid ${code} address length`;
  } else if (code === "SOL") {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) return "Invalid Solana address format";
  }
  return null;
}

/** Calculate fee client-side to mirror backend logic */
function calculateFee(amount: number, feeType: string, feeValue: number, feeMin: number | null, feeMax: number | null): number {
  let fee = 0;
  if (feeType === "fixed") {
    fee = feeValue;
  } else if (feeType === "percentage") {
    fee = amount * (feeValue / 100);
  } else if (feeType === "hybrid") {
    fee = amount * (feeValue / 100);
    if (feeMin != null && fee < feeMin) fee = feeMin;
    if (feeMax != null && fee > feeMax) fee = feeMax;
  }
  return Math.round(fee * 10000) / 10000;
}

function feeLabel(feeType: string, feeValue: number, feeMin: number | null, feeMax: number | null): string {
  if (feeType === "fixed") return `$${feeValue.toFixed(2)} flat fee`;
  if (feeType === "percentage") return `${feeValue}% of amount`;
  if (feeType === "hybrid") {
    const parts = [`${feeValue}%`];
    if (feeMin != null) parts.push(`min $${feeMin}`);
    if (feeMax != null) parts.push(`max $${feeMax}`);
    return parts.join(", ");
  }
  return "";
}

export default function Withdraw() {
  const { data: wallet, isLoading: loadingWallet } = useGetWallet();
  const { data: me } = useGetMe();
  const { data: settings } = useGetPlatformSettings();
  const { data: history, isLoading: loadingHistory } = useListMyWithdrawals();
  const { data: networks, isLoading: loadingNetworks } = useListWithdrawalNetworks();
  const { data: kycStatus } = useGetKycStatus();

  const createWithdrawal = useCreateWithdrawal();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showConfirm, setShowConfirm] = useState(false);
  const [pendingData, setPendingData] = useState<WithdrawForm | null>(null);

  const form = useForm<WithdrawForm>({
    resolver: zodResolver(withdrawSchema) as any,
    defaultValues: { amount: 0, networkId: "", walletAddress: "", withdrawalPassword: "" },
  });

  const amount = form.watch("amount");
  const selectedNetworkId = form.watch("networkId");
  const walletAddress = form.watch("walletAddress");
  const hasWithdrawalPassword = !!me?.hasWithdrawalPassword;
  const minWithdrawal = settings?.minWithdrawal ?? 0;
  const kycRequired = settings?.kycRequired ?? false;
  const kycBlocked = kycRequired && kycStatus?.status !== "approved";
  const globallyBlocked = settings?.withdrawalsEnabled === false;

  const winStart = settings?.withdrawalWindowStart ?? "";
  const winEnd = settings?.withdrawalWindowEnd ?? "";
  const hasWindow = !!(winStart && winEnd);

  const selectedNetwork = networks?.find((n) => n.id === selectedNetworkId);

  // Fee calculation
  const fee = useMemo(() => {
    if (!selectedNetwork || !amount || amount <= 0) return 0;
    return calculateFee(
      amount,
      selectedNetwork.feeType,
      selectedNetwork.feeValue,
      selectedNetwork.feeMin ?? null,
      selectedNetwork.feeMax ?? null,
    );
  }, [amount, selectedNetwork]);

  const netAmount = useMemo(() => {
    const net = amount - fee;
    return net > 0 ? Math.round(net * 100) / 100 : 0;
  }, [amount, fee]);

  // Per-network limit validation
  const effectiveMin = useMemo(() => {
    const netMin = selectedNetwork?.minAmount ?? null;
    return netMin != null ? Math.max(netMin, minWithdrawal) : minWithdrawal;
  }, [selectedNetwork, minWithdrawal]);

  const effectiveMax = selectedNetwork?.maxAmount ?? null;

  const addressError = useMemo(() => {
    if (!walletAddress || walletAddress.length < 5 || !selectedNetwork) return null;
    return validateAddress(walletAddress, selectedNetwork.network);
  }, [walletAddress, selectedNetwork]);

  const amountTooLow = amount > 0 && amount < effectiveMin;
  const amountTooHigh = effectiveMax != null && amount > effectiveMax;
  const insufficientBalance = !!wallet && amount > wallet.balance;
  const feeTooLarge = amount > 0 && fee >= amount;
  const isAmountInvalid = amountTooLow || amountTooHigh || insufficientBalance || feeTooLarge;

  const canSubmit =
    !globallyBlocked &&
    !kycBlocked &&
    !createWithdrawal.isPending &&
    hasWithdrawalPassword &&
    !insufficientBalance &&
    !isAmountInvalid &&
    !addressError &&
    amount > 0 &&
    selectedNetworkId !== "" &&
    walletAddress.length >= 5;

  const onSubmit = (data: WithdrawForm) => {
    if (insufficientBalance) {
      toast({ title: "Insufficient balance", description: "You cannot withdraw more than your available balance.", variant: "destructive" });
      return;
    }
    setPendingData(data);
    setShowConfirm(true);
  };

  const handleConfirm = () => {
    if (!pendingData) return;
    createWithdrawal.mutate(
      { data: { amount: pendingData.amount, networkId: pendingData.networkId, walletAddress: pendingData.walletAddress, withdrawalPassword: pendingData.withdrawalPassword } },
      {
        onSuccess: () => {
          toast({ title: "Withdrawal requested", description: "Your request is pending administrator approval." });
          form.reset({ amount: 0, networkId: pendingData.networkId, walletAddress: "", withdrawalPassword: "" });
          setShowConfirm(false);
          setPendingData(null);
          queryClient.invalidateQueries({ queryKey: getListMyWithdrawalsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        },
        onError: (err: any) => {
          setShowConfirm(false);
          toast({
            title: "Request failed",
            description: err?.response?.data?.error || err.message || "Failed to submit withdrawal request.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved": return "bg-emerald-500/10 text-emerald-600";
      case "rejected": return "bg-rose-500/10 text-rose-600";
      default: return "bg-amber-500/10 text-amber-600";
    }
  };

  return (
    <UserLayout>
      <div className="flex-1 p-4 space-y-6 bg-background">
        <header>
          <h1 className="text-2xl font-bold tracking-tight">Withdraw funds</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Cash out your USDT to any supported network
          </p>
        </header>

        {/* KYC gate */}
        {kycBlocked && (
          <div className="flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
            <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-amber-600 text-sm">Identity Verification Required</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {kycStatus?.status === "pending"
                  ? "Your KYC submission is under review. Withdrawals will be unlocked once approved."
                  : kycStatus?.status === "rejected"
                  ? "Your KYC was not approved. Please re-submit with clearer documents."
                  : "Complete KYC verification to enable withdrawals."}
              </p>
            </div>
            <Link href="/kyc">
              <button className="shrink-0 text-xs font-semibold text-primary hover:underline whitespace-nowrap">
                {kycStatus?.status === "pending" ? "View Status" : "Verify Now"}
              </button>
            </Link>
          </div>
        )}

        {/* Global lock banner */}
        {globallyBlocked && (
          <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/30 rounded-xl">
            <Ban className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-destructive text-sm">Withdrawals Temporarily Unavailable</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                This feature is temporarily unavailable. Please try again later.
              </p>
            </div>
          </div>
        )}

        <Tabs defaultValue="new" className="w-full">
          <TabsList className="w-full grid grid-cols-2 mb-4">
            <TabsTrigger value="new">New Request</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent value="new" className="space-y-4">
            {/* Balance card */}
            <Card className="bg-muted/30 border-none shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Wallet className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Available to withdraw</p>
                    <p className="text-xl font-bold text-foreground">
                      {loadingWallet ? <Loader2 className="w-4 h-4 animate-spin" /> : formatUSD(wallet?.balance || 0)}
                    </p>
                  </div>
                </div>
                {hasWindow && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full">
                    <Clock className="w-3.5 h-3.5" />
                    {winStart} – {winEnd}
                  </div>
                )}
              </CardContent>
            </Card>

            {settings?.withdrawalRules && (
              <Alert className="border-primary/20 bg-primary/5">
                <ShieldAlert className="h-4 w-4 text-primary" />
                <AlertTitle>Withdrawal rules</AlertTitle>
                <AlertDescription className="whitespace-pre-wrap text-sm">
                  {settings.withdrawalRules}
                </AlertDescription>
              </Alert>
            )}

            {/* Network warning */}
            <div className="flex items-start gap-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-600 font-medium">
                Ensure you select the correct network. Sending to the wrong network will result in permanent loss of funds.
              </p>
            </div>

            {!hasWithdrawalPassword && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Set a withdrawal password</AlertTitle>
                <AlertDescription>
                  Before requesting a payout you need to set a withdrawal password in{" "}
                  <Link href="/settings" className="underline font-medium">Account Settings</Link>.
                </AlertDescription>
              </Alert>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Withdrawal details</CardTitle>
                <CardDescription>
                  Global min: {formatUSD(minWithdrawal)} · Processed within 24h
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">

                    {/* Network selector */}
                    <FormField
                      control={form.control}
                      name="networkId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Withdrawal Network</FormLabel>
                          {loadingNetworks ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Loader2 className="w-4 h-4 animate-spin" /> Loading networks…
                            </div>
                          ) : !networks || networks.length === 0 ? (
                            <div className="text-sm text-destructive">No withdrawal networks available. Contact support.</div>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {networks.map((n) => (
                                <button
                                  key={n.id}
                                  type="button"
                                  onClick={() => field.onChange(n.id)}
                                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all ${
                                    field.value === n.id
                                      ? "bg-primary text-primary-foreground border-primary shadow-md"
                                      : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                                  }`}
                                >
                                  <span>{n.name}</span>
                                  <Badge
                                    variant="secondary"
                                    className={`text-[10px] px-1.5 py-0 ${field.value === n.id ? "bg-white/20 text-white" : ""}`}
                                  >
                                    {n.network}
                                  </Badge>
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Per-network info when a network is selected */}
                          {selectedNetwork && (
                            <div className="mt-2 p-3 bg-muted/50 rounded-lg border border-border/50 text-xs space-y-1">
                              <div className="flex items-center gap-1.5 text-muted-foreground font-medium">
                                <Info className="w-3.5 h-3.5" />
                                {selectedNetwork.name} network details
                              </div>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-1.5">
                                <span className="text-muted-foreground">Fee</span>
                                <span className="font-medium text-foreground">
                                  {feeLabel(selectedNetwork.feeType, selectedNetwork.feeValue, selectedNetwork.feeMin ?? null, selectedNetwork.feeMax ?? null)}
                                </span>
                                {selectedNetwork.minAmount != null && (
                                  <>
                                    <span className="text-muted-foreground">Min withdrawal</span>
                                    <span className="font-medium text-foreground">{formatUSD(selectedNetwork.minAmount)}</span>
                                  </>
                                )}
                                {selectedNetwork.maxAmount != null && (
                                  <>
                                    <span className="text-muted-foreground">Max withdrawal</span>
                                    <span className="font-medium text-foreground">{formatUSD(selectedNetwork.maxAmount)}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Amount */}
                    <FormField
                      control={form.control}
                      name="amount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Amount (USDT)</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                              <Input type="number" step="0.01" className="pl-8" placeholder="0.00" {...field} />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Fee breakdown */}
                    {selectedNetwork && amount > 0 && (
                      <div className="rounded-xl border border-border bg-muted/30 overflow-hidden">
                        <div className="px-4 py-3 space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Withdrawal amount</span>
                            <span className="font-medium">{formatUSD(amount)}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Network fee</span>
                            <span className={`font-medium ${fee > 0 ? "text-rose-500" : "text-muted-foreground"}`}>
                              − {formatUSD(fee)}
                            </span>
                          </div>
                          <div className="border-t border-border/60 pt-2 flex justify-between text-sm font-bold">
                            <span>You will receive</span>
                            <span className={netAmount > 0 ? "text-emerald-600" : "text-destructive"}>
                              {formatUSD(netAmount)}
                            </span>
                          </div>
                        </div>
                        <div className="px-4 py-2 bg-amber-500/5 border-t border-amber-500/20 flex items-center gap-1.5">
                          <Info className="w-3 h-3 text-amber-500 shrink-0" />
                          <span className="text-[11px] text-amber-600">Network fees may vary slightly</span>
                        </div>
                      </div>
                    )}

                    {/* Validation errors */}
                    {amountTooLow && amount > 0 && (
                      <Alert variant="destructive" className="py-2">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription className="text-xs">
                          Minimum withdrawal on {selectedNetwork?.name} is {formatUSD(effectiveMin)}.
                        </AlertDescription>
                      </Alert>
                    )}
                    {amountTooHigh && (
                      <Alert variant="destructive" className="py-2">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription className="text-xs">
                          Maximum withdrawal on {selectedNetwork?.name} is {formatUSD(effectiveMax!)}.
                        </AlertDescription>
                      </Alert>
                    )}
                    {insufficientBalance && (
                      <Alert variant="destructive" className="py-2">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription className="text-xs">Amount exceeds available balance.</AlertDescription>
                      </Alert>
                    )}
                    {feeTooLarge && !insufficientBalance && (
                      <Alert variant="destructive" className="py-2">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription className="text-xs">Amount is too small to cover the network fee.</AlertDescription>
                      </Alert>
                    )}

                    {/* Wallet address */}
                    <FormField
                      control={form.control}
                      name="walletAddress"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Wallet Address
                            {selectedNetwork && (
                              <Badge variant="outline" className="ml-2 text-[10px] font-mono">
                                {selectedNetwork.network}
                              </Badge>
                            )}
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder={
                                selectedNetwork?.network === "TRC20" ? "T…"
                                : selectedNetwork?.network === "BEP20" || selectedNetwork?.network === "ERC20" ? "0x…"
                                : selectedNetwork?.network === "SOL" ? "Solana base58 address"
                                : `Your ${selectedNetwork?.network ?? "wallet"} address`
                              }
                              className={`font-mono text-sm ${addressError ? "border-destructive" : ""}`}
                              {...field}
                            />
                          </FormControl>
                          {addressError ? (
                            <p className="text-xs text-destructive flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" /> {addressError}
                            </p>
                          ) : (
                            <FormDescription className="flex items-center gap-1 text-amber-600">
                              <AlertTriangle className="w-3 h-3" />
                              Double-check your address — withdrawals cannot be reversed.
                            </FormDescription>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Withdrawal password */}
                    <FormField
                      control={form.control}
                      name="withdrawalPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5" /> Withdrawal Password
                          </FormLabel>
                          <FormControl>
                            <Input type="password" placeholder="Your withdrawal password" autoComplete="off" {...field} />
                          </FormControl>
                          <FormDescription>Set in Account Settings — different from your sign-in password.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button
                      type="submit"
                      className="w-full h-12 text-base font-bold"
                      disabled={!canSubmit}
                    >
                      Review Withdrawal →
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">
            {loadingHistory ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : !history || history.length === 0 ? (
              <div className="text-center py-12 bg-muted/30 rounded-xl border border-dashed">
                <p className="text-muted-foreground">No withdrawal history.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((w) => (
                  <Card key={w.id} className="overflow-hidden">
                    <div className="p-4 flex justify-between items-start border-b border-border/50">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-bold text-lg text-foreground">{formatUSD(w.amount)}</p>
                          <Badge
                            variant="outline"
                            className={`text-[10px] capitalize border-none ${getStatusColor(w.status)}`}
                          >
                            {w.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs text-muted-foreground">{w.method || "Unknown network"}</p>
                          {w.network && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-mono">
                              {w.network}
                            </Badge>
                          )}
                        </div>
                        {/* Fee breakdown in history */}
                        {(w.fee > 0 || w.netAmount !== w.amount) && (
                          <div className="mt-2 text-xs text-muted-foreground space-y-0.5">
                            <span className="text-rose-500">Fee: {formatUSD(w.fee)}</span>
                            <span className="mx-2">·</span>
                            <span className="text-emerald-600">You receive: {formatUSD(w.netAmount)}</span>
                          </div>
                        )}
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <p>{new Date(w.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="bg-muted/20 px-4 py-2 flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground font-mono truncate">
                        To: {w.destination}
                      </span>
                      {w.adminNote && (
                        <span className="text-xs text-foreground bg-muted p-2 rounded">
                          <span className="font-medium">Admin note:</span> {w.adminNote}
                        </span>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* ─── Confirmation overlay ─── */}
      {showConfirm && pendingData && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl p-6 space-y-4"
            style={{ background: 'rgba(18,18,28,0.97)', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 -8px 40px rgba(0,0,0,0.5)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(255,107,107,0.15)', border: '1px solid rgba(255,107,107,0.3)' }}>
                <AlertTriangle className="w-5 h-5" style={{ color: '#FF6B6B' }} />
              </div>
              <div>
                <h3 className="font-black text-base">Confirm Withdrawal</h3>
                <p className="text-[11px] text-muted-foreground">This action cannot be reversed</p>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div className="divide-y divide-white/5">
                {[
                  { label: "Network", value: selectedNetwork?.name ?? pendingData.networkId, mono: false },
                  { label: "Amount", value: formatUSD(pendingData.amount), mono: false },
                  { label: "Network fee", value: `− ${formatUSD(fee)}`, mono: false, red: true },
                  { label: "You receive", value: formatUSD(netAmount), mono: false, green: true },
                  { label: "To address", value: pendingData.walletAddress, mono: true },
                ].map((row) => (
                  <div key={row.label} className="flex items-start justify-between px-4 py-3 gap-3">
                    <span className="text-xs text-muted-foreground shrink-0">{row.label}</span>
                    <span
                      className={`text-xs font-semibold text-right break-all ${row.mono ? "font-mono" : ""}`}
                      style={row.green ? { color: '#00FFA3' } : row.red ? { color: '#FF6B6B' } : undefined}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.2)' }}>
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-400 leading-relaxed">
                Verify the address carefully. Crypto withdrawals sent to the wrong address are <strong>permanently lost</strong>.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={() => setShowConfirm(false)}
                className="h-12 rounded-2xl text-sm font-semibold transition-all"
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                Go Back
              </button>
              <button
                onClick={handleConfirm}
                disabled={createWithdrawal.isPending}
                className="h-12 rounded-2xl text-sm font-black text-black transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                style={{ background: 'linear-gradient(135deg, #FF6B6B, #FF3366)', boxShadow: '0 0 20px rgba(255,107,107,0.35)' }}
              >
                {createWithdrawal.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  "Confirm & Send"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </UserLayout>
  );
}
