import { UserLayout } from "@/components/layout/UserLayout";
import {
  useGetMe,
  useSetWithdrawalPassword,
  useSetup2fa,
  useEnable2fa,
  useDisable2fa,
  useGetSupportContact,
  getGetMeQueryKey,
  useGetKycStatus,
  useGetReferralStats,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";

import { useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, LogOut, Mail, KeyRound, ShieldCheck, Hash,
  User, Settings, Shield, MessageCircle,
  ExternalLink, QrCode, CheckCircle2,
  Phone, Users, HelpCircle, Copy, TrendingUp,
  Wallet, BadgeCheck, AlertCircle, ChevronRight, X
} from "lucide-react";
import QRCode from "qrcode";
import { Link, useLocation } from "wouter";

type Tab = "info" | "security" | "settings" | "support";

const TABS: { id: Tab; label: string; icon: typeof User }[] = [
  { id: "info", label: "Info", icon: User },
  { id: "security", label: "Security", icon: Shield },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "support", label: "Support", icon: MessageCircle },
];

const FAQS = [
  {
    q: "How do I deposit funds?",
    a: "Go to Wallet → Deposit. Choose a payment method, send the exact amount to the address shown, then upload a screenshot of your transaction. Deposits are approved within 5–30 minutes.",
  },
  {
    q: "When can I withdraw?",
    a: "Withdrawals are processed within 24 hours. You must have a verified withdrawal method set up and meet the minimum withdrawal amount.",
  },
  {
    q: "How does the referral program work?",
    a: "Share your unique referral link. When friends make their first approved deposit, you earn a bonus percentage credited directly to your wallet.",
  },
  {
    q: "What is the daily check-in bonus?",
    a: "Log in every day and claim your check-in bonus. Consecutive days increase your streak — missing a day resets it.",
  },
  {
    q: "How is my profit calculated?",
    a: "Each investment plan has an hourly rate. Profits accumulate every hour and can be claimed from My Investments.",
  },
  {
    q: "Is my account secure?",
    a: "Yes. We use secure password hashing, a separate withdrawal PIN, and optional Google 2FA for extra protection.",
  },
  {
    q: "What do I do if I have an issue?",
    a: "Contact support on Telegram or WhatsApp. Include your Account ID so we can assist you faster.",
  },
];

function QRCodeCanvas({ uri }: { uri: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvasRef.current && uri) {
      QRCode.toCanvas(canvasRef.current, uri, {
        width: 200,
        margin: 2,
        color: { dark: "#000000", light: "#ffffff" },
      }).catch(() => {});
    }
  }, [uri]);
  return <canvas ref={canvasRef} className="rounded-xl border shadow-sm" />;
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="bg-card border border-border/60 rounded-2xl p-3 flex flex-col gap-1.5">
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-[11px] text-muted-foreground leading-none">{label}</p>
      <p className="text-sm font-bold leading-none">{value}</p>
    </div>
  );
}

function SignOutModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-6"
      onClick={onCancel}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        transition={{ type: "spring", duration: 0.3 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center">
            <LogOut className="w-5 h-5 text-red-500" />
          </div>
          <button onClick={onCancel} className="text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
        <h3 className="font-bold text-lg mb-1">Sign Out?</h3>
        <p className="text-muted-foreground text-sm mb-6">
          You'll need to sign in again to access your account.
        </p>
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="destructive" className="flex-1" onClick={onConfirm}>
            Sign Out
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function AccountSettings() {
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const initialTab = (params.get("tab") as Tab) || "info";
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  const { data: profile, isLoading } = useGetMe();
  const { data: contact } = useGetSupportContact();
  const { data: referralStats } = useGetReferralStats();
  const { data: kycStatus } = useGetKycStatus();
  const { signOut } = useAuth();
  const setWithdrawalPwd = useSetWithdrawalPassword();
  const setup2fa = useSetup2fa();
  const enable2fa = useEnable2fa();
  const disable2fa = useDisable2fa();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [loginCurrent, setLoginCurrent] = useState("");
  const [loginNew, setLoginNew] = useState("");
  const [loginConfirm, setLoginConfirm] = useState("");
  const [loginPending, setLoginPending] = useState(false);

  const [wdCurrent, setWdCurrent] = useState("");
  const [wdNew, setWdNew] = useState("");
  const [wdConfirm, setWdConfirm] = useState("");

  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [totpToken, setTotpToken] = useState("");
  const [disableToken, setDisableToken] = useState("");
  const [showDisable, setShowDisable] = useState(false);

  const hasWithdrawalPwd = !!profile?.hasWithdrawalPassword;
  const twoFaEnabled = !!profile?.twoFaEnabled;

  const switchTab = useCallback(
    (t: Tab) => {
      setActiveTab(t);
      setLocation(`/profile?tab=${t}`, { replace: true });
    },
    [setLocation],
  );

  function copyToClipboard(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    toast({ title: `${label} copied!` });
  }

  async function handleChangeLoginPassword() {
    if (loginNew.length < 8) {
      toast({ title: "Too short", description: "Password must be at least 8 characters.", variant: "destructive" });
      return;
    }
    if (loginNew !== loginConfirm) {
      toast({ title: "Mismatch", description: "New passwords do not match.", variant: "destructive" });
      return;
    }
    setLoginPending(true);
    try {
      const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${BASE}/api/me/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ currentPassword: loginCurrent, newPassword: loginNew }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Update failed", description: data.error || "Failed to update password.", variant: "destructive" });
        return;
      }
      toast({ title: "Login password updated" });
      setLoginCurrent(""); setLoginNew(""); setLoginConfirm("");
    } catch (err: any) {
      toast({ title: "Update failed", description: err?.message, variant: "destructive" });
    } finally {
      setLoginPending(false);
    }
  }

  function handleChangeWithdrawalPassword() {
    if (wdNew.length < 4) {
      toast({ title: "Too short", description: "Withdrawal password must be at least 4 characters.", variant: "destructive" });
      return;
    }
    if (wdNew !== wdConfirm) {
      toast({ title: "Mismatch", description: "Withdrawal passwords do not match.", variant: "destructive" });
      return;
    }
    setWithdrawalPwd.mutate(
      { data: { currentPassword: hasWithdrawalPwd ? wdCurrent : undefined, newPassword: wdNew } },
      {
        onSuccess: () => {
          toast({ title: hasWithdrawalPwd ? "Withdrawal password updated" : "Withdrawal password set" });
          setWdCurrent(""); setWdNew(""); setWdConfirm("");
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        },
        onError: (err: any) => toast({ title: "Failed", description: err?.message, variant: "destructive" }),
      },
    );
  }

  function handleSetup2fa() {
    setup2fa.mutate(undefined, {
      onSuccess: (res) => { setTotpUri(res.otpAuthUri); setTotpToken(""); },
      onError: (err: any) => toast({ title: "Setup failed", description: err?.message, variant: "destructive" }),
    });
  }

  function handleEnable2fa() {
    if (totpToken.length !== 6) { toast({ title: "Enter 6-digit code", variant: "destructive" }); return; }
    enable2fa.mutate(
      { data: { token: totpToken } },
      {
        onSuccess: () => {
          toast({ title: "2FA enabled", description: "Google Authenticator is now active." });
          setTotpUri(null); setTotpToken("");
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        },
        onError: (err: any) => toast({ title: "Invalid code", description: err?.message, variant: "destructive" }),
      },
    );
  }

  function handleDisable2fa() {
    if (disableToken.length !== 6) { toast({ title: "Enter 6-digit code", variant: "destructive" }); return; }
    disable2fa.mutate(
      { data: { token: disableToken } },
      {
        onSuccess: () => {
          toast({ title: "2FA disabled" });
          setShowDisable(false); setDisableToken("");
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        },
        onError: (err: any) => toast({ title: "Invalid code", description: err?.message, variant: "destructive" }),
      },
    );
  }

  function formatNum(n?: number) {
    if (n === undefined || n === null) return "—";
    return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  const kycBadge = () => {
    if (kycStatus?.status === "approved") return { label: "Verified", cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30", icon: <BadgeCheck className="w-3 h-3" /> };
    if (kycStatus?.status === "pending") return { label: "Under Review", cls: "bg-amber-500/15 text-amber-400 border-amber-500/30", icon: <AlertCircle className="w-3 h-3" /> };
    if (kycStatus?.status === "rejected") return { label: "Rejected", cls: "bg-red-500/15 text-red-400 border-red-500/30", icon: <AlertCircle className="w-3 h-3" /> };
    return { label: "Not Verified", cls: "bg-muted text-muted-foreground border-border", icon: <AlertCircle className="w-3 h-3" /> };
  };

  const kyc = kycBadge();

  return (
    <UserLayout>
      <div className="flex-1 bg-background">
        {/* Premium Gradient Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-violet-600 to-purple-700 pt-10 pb-24 px-4">
          <div className="absolute inset-0 opacity-20">
            <div className="absolute top-0 left-1/4 w-48 h-48 bg-white rounded-full blur-3xl" />
            <div className="absolute bottom-0 right-1/4 w-32 h-32 bg-white rounded-full blur-3xl" />
          </div>
          <div className="relative">
            <h1 className="text-2xl font-bold tracking-tight text-white">Account</h1>
            <p className="text-white/70 text-sm mt-0.5">Manage your profile & preferences</p>
          </div>
        </div>

        {/* Profile card overlapping header */}
        <div className="px-4 -mt-16 relative z-10 mb-3">
          {isLoading ? (
            <div className="h-28 bg-muted animate-pulse rounded-2xl" />
          ) : (
            <Card className="shadow-xl border border-border/60">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="relative shrink-0">
                  <Avatar className="w-16 h-16 ring-2 ring-primary/30 ring-offset-2 ring-offset-background">
                    <AvatarImage src={profile?.imageUrl || undefined} />
                    <AvatarFallback className="text-lg font-bold bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                      {profile?.firstName?.charAt(0) || profile?.email?.charAt(0)?.toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  {twoFaEnabled && (
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center ring-2 ring-background">
                      <ShieldCheck className="w-3 h-3 text-white" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="font-bold text-base leading-tight truncate">
                    {[profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || "Investor"}
                  </h2>
                  <p className="text-muted-foreground text-xs truncate flex items-center gap-1 mt-0.5">
                    <Mail className="w-3 h-3 shrink-0" />
                    {profile?.email}
                  </p>
                  <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                    <button
                      onClick={() => profile?.displayId && copyToClipboard(profile.displayId, "Account ID")}
                      className="flex items-center gap-1 text-[10px] font-mono bg-muted/60 hover:bg-muted px-2 py-0.5 rounded-full transition-colors"
                    >
                      <Hash className="w-2.5 h-2.5" />
                      {profile?.displayId}
                      <Copy className="w-2.5 h-2.5 text-muted-foreground" />
                    </button>
                    <Link href="/kyc">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full border cursor-pointer ${kyc.cls}`}>
                        {kyc.icon}
                        {kyc.label}
                      </span>
                    </Link>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
                      Active
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Stats row */}
        {!isLoading && (
          <div className="px-4 mb-3 grid grid-cols-2 gap-2">
            <StatCard
              label="Balance"
              value={`$${formatNum(profile?.balance)}`}
              icon={Wallet}
              color="bg-blue-500/10 text-blue-400"
            />
            <StatCard
              label="Total Profit"
              value={`$${formatNum(profile?.totalEarned)}`}
              icon={TrendingUp}
              color="bg-emerald-500/10 text-emerald-400"
            />
            <StatCard
              label="Total Deposited"
              value={`$${formatNum(profile?.totalDeposited)}`}
              icon={Wallet}
              color="bg-violet-500/10 text-violet-400"
            />
            <StatCard
              label="Referral Earned"
              value={`$${formatNum(referralStats?.totalBonusEarned)}`}
              icon={Users}
              color="bg-amber-500/10 text-amber-400"
            />
          </div>
        )}

        {/* Tab selector */}
        <div className="px-4 mb-4">
          <div className="grid grid-cols-4 bg-muted/50 rounded-xl p-1 gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => switchTab(tab.id)}
                className={`relative flex flex-col items-center justify-center py-2.5 rounded-lg text-[10px] font-semibold transition-all gap-1 ${
                  activeTab === tab.id
                    ? "bg-gradient-to-b from-primary/20 to-primary/10 text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? "text-primary" : ""}`} />
                {tab.label}
                {activeTab === tab.id && (
                  <motion.div
                    layoutId="tab-indicator"
                    className="absolute bottom-0.5 w-6 h-0.5 bg-primary rounded-full"
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.16 }}
            className="px-4 pb-6 space-y-3"
          >
            {/* ────── PERSONAL INFO ────── */}
            {activeTab === "info" && (
              <>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <User className="w-4 h-4 text-primary" /> Personal Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-0 divide-y divide-border/50">
                    {[
                      {
                        label: "Full Name",
                        value: [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || "—",
                        copy: false,
                      },
                      { label: "Email", value: profile?.email || "—", copy: true },
                      { label: "Account ID", value: profile?.displayId || "—", mono: true, copy: true },
                      {
                        label: "Member Since",
                        value: profile?.joinedAt ? new Date(profile.joinedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "—",
                        copy: false,
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between py-3 gap-3">
                        <span className="text-sm text-muted-foreground shrink-0">{row.label}</span>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`text-sm font-medium truncate ${row.mono ? "font-mono" : ""}`}>
                            {row.value}
                          </span>
                          {row.copy && row.value !== "—" && (
                            <button
                              onClick={() => copyToClipboard(row.value, row.label)}
                              className="shrink-0 text-muted-foreground hover:text-primary transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between py-3 gap-3">
                      <span className="text-sm text-muted-foreground">Referral Code</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-mono font-bold text-primary">
                          {profile?.referralCode || "—"}
                        </span>
                        {profile?.referralCode && (
                          <button
                            onClick={() => copyToClipboard(profile.referralCode, "Referral code")}
                            className="text-muted-foreground hover:text-primary transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* KYC Status CTA */}
                <Link href="/kyc">
                  <div className={`flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-all hover:opacity-90 ${
                    kycStatus?.status === "approved"
                      ? "bg-emerald-500/10 border-emerald-500/30"
                      : kycStatus?.status === "pending"
                      ? "bg-amber-500/10 border-amber-500/30"
                      : kycStatus?.status === "rejected"
                      ? "bg-red-500/10 border-red-500/30"
                      : "bg-blue-500/10 border-blue-500/30"
                  }`}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      kycStatus?.status === "approved" ? "bg-emerald-500/15 text-emerald-400"
                      : kycStatus?.status === "pending" ? "bg-amber-500/15 text-amber-400"
                      : kycStatus?.status === "rejected" ? "bg-red-500/15 text-red-400"
                      : "bg-blue-500/15 text-blue-400"
                    }`}>
                      {kycStatus?.status === "approved" ? <BadgeCheck className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold">
                        {kycStatus?.status === "approved" ? "Identity Verified"
                          : kycStatus?.status === "pending" ? "Verification Under Review"
                          : kycStatus?.status === "rejected" ? "Verification Rejected"
                          : "Verify Your Identity"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {kycStatus?.status === "approved" ? "Your account is fully verified"
                          : kycStatus?.status === "pending" ? "Review takes 24–48 hours"
                          : kycStatus?.status === "rejected" ? "Please resubmit your documents"
                          : "Tap to complete KYC and unlock full access"}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                  </div>
                </Link>

                <Button
                  variant="outline"
                  className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/50"
                  onClick={() => setShowSignOutModal(true)}
                >
                  <LogOut className="w-4 h-4 mr-2" /> Sign Out
                </Button>
              </>
            )}

            {/* ────── SECURITY ────── */}
            {activeTab === "security" && (
              <>
                {/* Security status overview */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Shield className="w-4 h-4 text-primary" /> Security Overview
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40">
                      <div className="flex items-center gap-2">
                        <QrCode className={`w-4 h-4 ${twoFaEnabled ? "text-emerald-400" : "text-muted-foreground"}`} />
                        <span className="text-sm">Google 2FA</span>
                      </div>
                      <Badge
                        className={
                          twoFaEnabled
                            ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                            : "bg-muted text-muted-foreground border-border"
                        }
                        variant="outline"
                      >
                        {twoFaEnabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40">
                      <div className="flex items-center gap-2">
                        <KeyRound className={`w-4 h-4 ${hasWithdrawalPwd ? "text-emerald-400" : "text-amber-400"}`} />
                        <span className="text-sm">Withdrawal PIN</span>
                      </div>
                      <Badge
                        className={
                          hasWithdrawalPwd
                            ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                            : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                        }
                        variant="outline"
                      >
                        {hasWithdrawalPwd ? "Set" : "Not Set"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                {/* Google 2FA */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <QrCode className="w-4 h-4" /> Google Authenticator
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {twoFaEnabled
                        ? "Two-factor authentication is protecting your account."
                        : "Add an extra layer of security using an authenticator app."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {twoFaEnabled ? (
                      <>
                        <div className="flex items-center gap-3 p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                          <p className="text-sm text-emerald-400 font-medium">2FA is active on your account.</p>
                        </div>
                        {!showDisable ? (
                          <Button variant="outline" className="w-full" onClick={() => setShowDisable(true)}>
                            Disable 2FA
                          </Button>
                        ) : (
                          <div className="space-y-3">
                            <p className="text-sm text-muted-foreground">Enter your authenticator code to disable 2FA:</p>
                            <Input
                              placeholder="6-digit code"
                              value={disableToken}
                              onChange={(e) => setDisableToken(e.target.value.replace(/\D/g, "").slice(0, 6))}
                              className="text-center text-lg font-mono tracking-widest"
                              maxLength={6}
                            />
                            <div className="flex gap-2">
                              <Button variant="outline" className="flex-1" onClick={() => { setShowDisable(false); setDisableToken(""); }}>Cancel</Button>
                              <Button variant="destructive" className="flex-1" onClick={handleDisable2fa} disabled={disable2fa.isPending}>
                                {disable2fa.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Disable
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {!totpUri ? (
                          <Button className="w-full" onClick={handleSetup2fa} disabled={setup2fa.isPending}>
                            {setup2fa.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <QrCode className="w-4 h-4 mr-2" />}
                            Set Up 2FA
                          </Button>
                        ) : (
                          <div className="space-y-4">
                            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                              <li>Open Google Authenticator</li>
                              <li>Tap + → Scan QR code</li>
                              <li>Scan the code below</li>
                              <li>Enter the 6-digit code</li>
                            </ol>
                            <div className="flex justify-center">
                              <QRCodeCanvas uri={totpUri} />
                            </div>
                            <Input
                              placeholder="Enter 6-digit code from app"
                              value={totpToken}
                              onChange={(e) => setTotpToken(e.target.value.replace(/\D/g, "").slice(0, 6))}
                              className="text-center text-lg font-mono tracking-widest"
                              maxLength={6}
                            />
                            <Button className="w-full" onClick={handleEnable2fa} disabled={enable2fa.isPending || totpToken.length !== 6}>
                              {enable2fa.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                              <CheckCircle2 className="w-4 h-4 mr-2" /> Verify & Enable
                            </Button>
                            <Button variant="ghost" className="w-full text-muted-foreground" onClick={() => { setTotpUri(null); setTotpToken(""); }}>
                              Cancel
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>

                {/* Login Password */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <KeyRound className="w-4 h-4" /> Change Login Password
                    </CardTitle>
                    <CardDescription className="text-xs">Used when signing in to InvestPro.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <Label htmlFor="login-current" className="text-xs">Current password</Label>
                      <Input id="login-current" type="password" value={loginCurrent} onChange={(e) => setLoginCurrent(e.target.value)} autoComplete="current-password" />
                    </div>
                    <div>
                      <Label htmlFor="login-new" className="text-xs">New password</Label>
                      <Input id="login-new" type="password" value={loginNew} onChange={(e) => setLoginNew(e.target.value)} autoComplete="new-password" />
                    </div>
                    <div>
                      <Label htmlFor="login-confirm" className="text-xs">Confirm new password</Label>
                      <Input id="login-confirm" type="password" value={loginConfirm} onChange={(e) => setLoginConfirm(e.target.value)} autoComplete="new-password" />
                    </div>
                    <Button className="w-full" onClick={handleChangeLoginPassword} disabled={loginPending || !loginCurrent || !loginNew}>
                      {loginPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Update Password
                    </Button>
                  </CardContent>
                </Card>

                {/* Withdrawal PIN */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4" />
                      {hasWithdrawalPwd ? "Change Withdrawal PIN" : "Set Withdrawal PIN"}
                    </CardTitle>
                    <CardDescription className="text-xs">Required when requesting a payout. Separate from login password.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {hasWithdrawalPwd && (
                      <div>
                        <Label htmlFor="wd-current" className="text-xs">Current PIN</Label>
                        <Input id="wd-current" type="password" value={wdCurrent} onChange={(e) => setWdCurrent(e.target.value)} />
                      </div>
                    )}
                    <div>
                      <Label htmlFor="wd-new" className="text-xs">New PIN (min 4 chars)</Label>
                      <Input id="wd-new" type="password" value={wdNew} onChange={(e) => setWdNew(e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="wd-confirm" className="text-xs">Confirm PIN</Label>
                      <Input id="wd-confirm" type="password" value={wdConfirm} onChange={(e) => setWdConfirm(e.target.value)} />
                    </div>
                    <Button className="w-full" onClick={handleChangeWithdrawalPassword} disabled={setWithdrawalPwd.isPending || !wdNew || !wdConfirm || (hasWithdrawalPwd && !wdCurrent)}>
                      {setWithdrawalPwd.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      {hasWithdrawalPwd ? "Update PIN" : "Set PIN"}
                    </Button>
                  </CardContent>
                </Card>
              </>
            )}

            {/* ────── SETTINGS ────── */}
            {activeTab === "settings" && (
              <>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-primary" /> About InvestPro
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-0 divide-y divide-border/50">
                    {[
                      { label: "Platform", value: "InvestPro" },
                      { label: "Currency", value: "USDT (TRC-20 / BEP-20)" },
                      { label: "Version", value: "2.0" },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between py-3">
                        <span className="text-sm text-muted-foreground">{row.label}</span>
                        <span className="text-sm font-medium">{row.value}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Button
                  variant="outline"
                  className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/50"
                  onClick={() => setShowSignOutModal(true)}
                >
                  <LogOut className="w-4 h-4 mr-2" /> Sign Out
                </Button>
              </>
            )}

            {/* ────── SUPPORT ────── */}
            {activeTab === "support" && (
              <>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-primary" /> Contact Support
                    </CardTitle>
                    <CardDescription className="text-xs">Reach our team on your preferred channel — we respond fast.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {contact?.telegramUrl && (
                      <a href={contact.telegramUrl} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 rounded-xl border border-border/60 hover:bg-muted/40 transition-colors">
                        <div className="w-10 h-10 rounded-xl bg-sky-500/10 flex items-center justify-center shrink-0">
                          <MessageCircle className="w-5 h-5 text-sky-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold">Telegram Support</p>
                          <p className="text-xs text-muted-foreground">Fastest replies — chat directly</p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />
                      </a>
                    )}
                    {contact?.telegramGroupUrl && (
                      <a href={contact.telegramGroupUrl} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 rounded-xl border border-border/60 hover:bg-muted/40 transition-colors">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5 text-indigo-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold">Telegram Community</p>
                          <p className="text-xs text-muted-foreground">Join our investor group channel</p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />
                      </a>
                    )}
                    {contact?.whatsappUrl && (
                      <a href={contact.whatsappUrl} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 rounded-xl border border-border/60 hover:bg-muted/40 transition-colors">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                          <Phone className="w-5 h-5 text-emerald-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold">WhatsApp</p>
                          <p className="text-xs text-muted-foreground">Message us on WhatsApp</p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />
                      </a>
                    )}
                    {!contact?.telegramUrl && !contact?.whatsappUrl && !contact?.telegramGroupUrl && (
                      <p className="text-center py-6 text-muted-foreground text-sm">Support channels are being configured.</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-primary" /> FAQ
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Accordion type="single" collapsible className="w-full">
                      {FAQS.map((faq, i) => (
                        <AccordionItem key={i} value={`faq-${i}`}>
                          <AccordionTrigger className="text-sm text-left py-3">{faq.q}</AccordionTrigger>
                          <AccordionContent className="text-xs text-muted-foreground leading-relaxed">{faq.a}</AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </CardContent>
                </Card>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Sign out confirmation modal */}
      <AnimatePresence>
        {showSignOutModal && (
          <SignOutModal
            onConfirm={() => signOut()}
            onCancel={() => setShowSignOutModal(false)}
          />
        )}
      </AnimatePresence>
    </UserLayout>
  );
}
