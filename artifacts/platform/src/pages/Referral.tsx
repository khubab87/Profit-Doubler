import { useState } from "react";
import { UserLayout } from "@/components/layout/UserLayout";
import {
  useGetReferralStats,
  useGetMe,
  useClaimReferralEarnings,
  useGetReferralHistory,
  useGetReferredUsers,
  getGetReferralStatsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2, Copy, Check, Share2, Users, Gift, Percent,
  Wallet, History, TrendingUp, Coins, ChevronRight,
  AlertCircle, UserCircle2,
} from "lucide-react";
import { formatUSD } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const TABS = ["Overview", "History", "People"] as const;
type Tab = (typeof TABS)[number];

export default function Referral() {
  const { data: stats, isLoading } = useGetReferralStats();
  const { data: history = [], isLoading: histLoading } = useGetReferralHistory();
  const { data: referredUsers = [], isLoading: peopleLoading } = useGetReferredUsers();
  const { data: me } = useGetMe();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const claimMutation = useClaimReferralEarnings();

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("Overview");

  const copyText = async (text: string, type: "code" | "url") => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "code") { setCopiedCode(true); setTimeout(() => setCopiedCode(false), 2000); }
      else { setCopiedUrl(true); setTimeout(() => setCopiedUrl(false), 2000); }
      toast({ title: "Copied!", description: type === "code" ? "Referral code copied." : "Invite link copied." });
    } catch {
      toast({ title: "Copy failed", description: "Please copy manually.", variant: "destructive" });
    }
  };

  const handleShare = async () => {
    if (!stats) return;
    if (navigator.share) {
      try { await navigator.share({ title: "Join InvestPro", text: `Join me on InvestPro and start earning! Use my referral code ${stats.referralCode}`, url: stats.referralUrl }); }
      catch { copyText(stats.referralUrl, "url"); }
    } else { copyText(stats.referralUrl, "url"); }
  };

  const handleClaim = () => {
    claimMutation.mutate(undefined, {
      onSuccess: (data) => {
        toast({ title: "Claimed!", description: `${formatUSD(data.claimed)} added to your wallet.` });
        queryClient.invalidateQueries({ queryKey: getGetReferralStatsQueryKey() });
      },
      onError: (err: any) => toast({ title: "Claim failed", description: err.message, variant: "destructive" }),
    });
  };

  const totalReferrals = stats?.totalReferrals ?? 0;
  const nextMilestone = totalReferrals < 5 ? 5 : totalReferrals < 10 ? 10 : totalReferrals < 25 ? 25 : totalReferrals < 50 ? 50 : 100;
  const milestoneProgress = Math.min((totalReferrals / nextMilestone) * 100, 100);

  return (
    <UserLayout>
      <div className="flex-1 overflow-y-auto pb-8">
        <div className="bg-primary text-primary-foreground pt-12 pb-20 px-4 rounded-b-[2rem] shadow-md">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Refer & Earn</h1>
              <p className="text-sm text-primary-foreground/70">Invite friends, earn bonuses every deposit</p>
            </div>
          </div>
        </div>

        <div className="px-4 -mt-14 space-y-4">
          {/* Referral Balance + Claim */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="shadow-lg border-none overflow-hidden">
              <CardContent className="p-0">
                <div className="bg-gradient-to-br from-secondary/10 to-secondary/5 p-5">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Wallet className="w-4 h-4" />
                      Referral Earnings Balance
                    </div>
                    {(stats?.referralBalance ?? 0) > 0 && (
                      <Badge variant="secondary" className="text-xs">Ready to claim</Badge>
                    )}
                  </div>
                  <p className="text-4xl font-bold text-secondary tracking-tight mt-1">
                    {isLoading ? "···" : formatUSD(stats?.referralBalance ?? 0)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Separate from your main balance — claim to transfer
                  </p>
                </div>
                <div className="p-4 border-t">
                  <Button
                    className="w-full"
                    disabled={!stats?.referralBalance || stats.referralBalance <= 0 || claimMutation.isPending}
                    onClick={handleClaim}
                  >
                    {claimMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Coins className="w-4 h-4 mr-2" />}
                    Claim to Main Wallet
                  </Button>
                  {(stats?.referralBalance ?? 0) <= 0 && (
                    <p className="text-center text-xs text-muted-foreground mt-2">No earnings to claim yet</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Stats row */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Referrals", value: String(stats?.totalReferrals ?? 0), icon: Users, color: "text-primary" },
                { label: "Lifetime Earned", value: isLoading ? "···" : formatUSD(stats?.totalBonusEarned ?? 0), icon: Gift, color: "text-secondary" },
                { label: "Deposit Rate", value: isLoading ? "···" : `${stats?.depositBonusPercent ?? 4}%`, icon: TrendingUp, color: "text-amber-500" },
              ].map(({ label, value, icon: Icon, color }) => (
                <Card key={label} className="border-none shadow-sm">
                  <CardContent className="p-3 text-center">
                    <Icon className={cn("w-4 h-4 mx-auto mb-1", color)} />
                    <p className="text-lg font-bold leading-tight">{value}</p>
                    <p className="text-[10px] text-muted-foreground leading-tight">{label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </motion.div>

          {/* Referral code */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Your Referral Code</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-muted rounded-xl px-5 py-4 text-center">
                    <span className="text-3xl font-mono font-bold tracking-widest text-foreground">
                      {isLoading ? "······" : (stats?.referralCode ?? me?.referralCode ?? "······")}
                    </span>
                  </div>
                  <Button variant="outline" size="icon" className="h-14 w-14 rounded-xl shrink-0"
                    onClick={() => stats?.referralCode && copyText(stats.referralCode, "code")} disabled={isLoading}>
                    {copiedCode ? <Check className="w-5 h-5 text-secondary" /> : <Copy className="w-5 h-5" />}
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={handleShare} disabled={isLoading}>
                    <Share2 className="w-4 h-4 mr-2" /> Share Invite Link
                  </Button>
                  <Button variant="outline" className="flex-1" onClick={() => stats?.referralUrl && copyText(stats.referralUrl, "url")} disabled={isLoading}>
                    {copiedUrl ? <Check className="w-4 h-4 mr-2 text-secondary" /> : <Copy className="w-4 h-4 mr-2" />}
                    Copy Link
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Tabs */}
          <div className="flex rounded-xl bg-muted p-1 gap-1">
            {TABS.map((tab) => (
              <button
                key={tab}
                className={cn(
                  "flex-1 py-2 px-3 text-sm font-medium rounded-lg transition-all",
                  activeTab === tab ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
                )}
                onClick={() => setActiveTab(tab)}
              >
                {tab === "History" ? <span className="flex items-center justify-center gap-1"><History className="w-3.5 h-3.5" />{tab}</span> : tab}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "Overview" && (
              <motion.div key="overview" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-4">
                {/* Milestone progress */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-primary" />
                      Referral Milestone
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex justify-between text-xs text-muted-foreground mb-2">
                      <span>{totalReferrals} referrals</span>
                      <span>Next: {nextMilestone}</span>
                    </div>
                    <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-secondary rounded-full transition-all duration-700" style={{ width: `${milestoneProgress}%` }} />
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      {nextMilestone - totalReferrals} more referrals to reach the next milestone
                    </p>
                  </CardContent>
                </Card>

                {/* Earnings breakdown */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Earnings Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      { label: "Deposit Bonuses", value: stats?.totalDepositBonusEarned ?? 0, desc: `${stats?.depositBonusPercent ?? 4}% of each approved deposit`, color: "bg-secondary" },
                      { label: "Investment Commissions", value: stats?.totalInvestmentCommissionEarned ?? 0, desc: `${stats?.bonusPercent ?? 5}% commission earned`, color: "bg-primary" },
                    ].map(({ label, value, desc, color }) => (
                      <div key={label} className="flex items-center gap-4 p-3 rounded-xl bg-muted/50">
                        <div className={cn("w-3 h-3 rounded-full shrink-0", color)} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{label}</p>
                          <p className="text-xs text-muted-foreground">{desc}</p>
                        </div>
                        <p className="text-sm font-bold text-secondary shrink-0">{formatUSD(value)}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* How it works */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">How It Works</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ol className="space-y-4">
                      {[
                        { step: "1", title: "Share your link", desc: "Send your unique referral link or code to friends." },
                        { step: "2", title: "Friend signs up", desc: "They register using your referral link." },
                        { step: "3", title: "Friend deposits", desc: `Each approved deposit earns you ${stats?.depositBonusPercent ?? 4}% of the deposit amount.` },
                        { step: "4", title: "Claim anytime", desc: "Earnings go to your Referral Balance — claim to move to your main wallet." },
                      ].map(({ step, title, desc }) => (
                        <li key={step} className="flex gap-4">
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">
                            {step}
                          </div>
                          <div>
                            <p className="font-semibold text-sm">{title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {activeTab === "History" && (
              <motion.div key="history" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <History className="w-4 h-4" /> Referral Events
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    {histLoading ? (
                      <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
                    ) : history.length === 0 ? (
                      <div className="text-center py-10 px-4">
                        <AlertCircle className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">No referral earnings yet.</p>
                        <p className="text-xs text-muted-foreground mt-1">Share your link and start earning!</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {history.map((ev) => (
                          <div key={ev.id} className="flex items-center gap-4 px-4 py-3.5">
                            <div className={cn("w-9 h-9 rounded-full flex items-center justify-center shrink-0", ev.type === "deposit_bonus" ? "bg-secondary/10" : "bg-primary/10")}>
                              {ev.type === "deposit_bonus" ? <Coins className="w-4 h-4 text-secondary" /> : <TrendingUp className="w-4 h-4 text-primary" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium">
                                {ev.type === "deposit_bonus" ? "Deposit Bonus" : "Investment Commission"}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">{ev.referredUserEmail}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(ev.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <p className="text-sm font-bold text-secondary shrink-0">+{formatUSD(ev.amount)}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {activeTab === "People" && (
              <motion.div key="people" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Users className="w-4 h-4" /> Your Referrals ({referredUsers.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    {peopleLoading ? (
                      <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
                    ) : referredUsers.length === 0 ? (
                      <div className="text-center py-10 px-4">
                        <UserCircle2 className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">No referrals yet.</p>
                        <p className="text-xs text-muted-foreground mt-1">Share your link to invite friends!</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {referredUsers.map((u) => (
                          <div key={u.userId} className="flex items-center gap-3 px-4 py-3.5">
                            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                              <UserCircle2 className="w-4 h-4 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold truncate">{u.username}</p>
                              <p className="text-xs text-muted-foreground">
                                Joined {new Date(u.joinedAt).toLocaleDateString()}
                              </p>
                              {(u.depositEarned > 0 || u.investmentEarned > 0) && (
                                <div className="flex gap-2 mt-0.5">
                                  {u.depositEarned > 0 && (
                                    <span className="text-[10px] bg-secondary/10 text-secondary rounded px-1.5 py-0.5">
                                      Dep +{formatUSD(u.depositEarned)}
                                    </span>
                                  )}
                                  {u.investmentEarned > 0 && (
                                    <span className="text-[10px] bg-primary/10 text-primary rounded px-1.5 py-0.5">
                                      Inv +{formatUSD(u.investmentEarned)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-secondary">{formatUSD(u.totalEarned)}</p>
                              <p className="text-[10px] text-muted-foreground">earned</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </UserLayout>
  );
}
