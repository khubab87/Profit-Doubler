import { UserLayout } from "@/components/layout/UserLayout";
import {
  useGetDashboardSummary,
  useListPromotions,
  useListInvestments,
  useClaimInvestmentEarnings,
  useListNews,
  getGetDashboardSummaryQueryKey,
  getListInvestmentsQueryKey,
  getGetMeQueryKey,
  getGetWalletQueryKey,
  useGetMe,
  useListNotifications,
  useGetActivityFeed,
  getGetActivityFeedQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatUSD } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Loader2, ArrowRight, TrendingUp, Gift, Clock,
  CheckCircle2, ArrowDownLeft, ArrowUpRight, Wallet,
  ShieldCheck, Zap, Activity, BarChart2, Users, Bell, SendHorizonal,
  Newspaper, CalendarDays,
} from "lucide-react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import useEmblaCarousel from "embla-carousel-react";
import { useEffect, useState, useCallback, useRef } from "react";

/* ─── Types ─── */
interface FloatingBubble { id: number; amount: string; x: number; }
let _nextId = 0;

/* ─── Clock hook for live countdown ─── */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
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
  return `${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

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
  const cycleStartMs = inv.lastClaimAt
    ? new Date(inv.lastClaimAt).getTime()
    : new Date(inv.startedAt).getTime();
  const elapsedSeconds = Math.max(0, (effectiveNow - cycleStartMs) / 1000);
  const earningPerSecond = (inv.amount * (inv.hourlyRatePercent / 100)) / 3600;
  return inv.pendingEarnings + earningPerSecond * elapsedSeconds;
}

/* ─── Live activity feed (real data) ─── */
type LiveFeedItem = { id: number | string; user: string; action: string; amount: string; icon: typeof ArrowDownLeft; color: string };

function activityMeta(action: string): { icon: typeof ArrowDownLeft; color: string } {
  if (action === "deposited") return { icon: ArrowDownLeft, color: "#00FFA3" };
  if (action === "withdrew")  return { icon: ArrowUpRight,  color: "#FF6B6B" };
  if (action === "invested")  return { icon: TrendingUp,    color: "#00C2FF" };
  return { icon: Zap, color: "#FFD166" };
}

function useLiveFeed(): LiveFeedItem[] {
  const { data: apiItems } = useGetActivityFeed({ query: { queryKey: getGetActivityFeedQueryKey(), refetchInterval: 8000 } });
  const [feed, setFeed] = useState<LiveFeedItem[]>([]);
  const counterRef = useRef(0);

  useEffect(() => {
    if (!apiItems || apiItems.length === 0) return;
    const mapped: LiveFeedItem[] = apiItems.slice(0, 5).map((item, i) => ({
      id: item.id ?? i,
      user: item.maskedUser,
      action: item.action,
      amount: `${Number(item.amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`,
      ...activityMeta(item.action),
    }));
    setFeed(mapped);
    counterRef.current = mapped.length;
  }, [apiItems]);

  useEffect(() => {
    if (!apiItems || apiItems.length === 0) return;
    const interval = setInterval(() => {
      const item = apiItems[Math.floor(Math.random() * apiItems.length)];
      setFeed(prev => [{
        id: counterRef.current++,
        user: item.maskedUser,
        action: item.action,
        amount: `${Number(item.amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`,
        ...activityMeta(item.action),
      }, ...prev.slice(0, 4)]);
    }, 7000);
    return () => clearInterval(interval);
  }, [apiItems]);

  return feed;
}

/* ─── Animated number ─── */
function AnimatedNumber({ value, prefix = "", suffix = "" }: { value: number; prefix?: string; suffix?: string }) {
  const [displayed, setDisplayed] = useState(0);
  const rafRef = useRef<number | null>(null);
  useEffect(() => {
    if (value === 0) { setDisplayed(0); return; }
    const start = displayed;
    const end = value;
    const duration = 800;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayed(start + (end - start) * eased);
      if (progress < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [value]);
  const fmt = displayed.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return <span className="tabular-nums">{prefix}{fmt}{suffix ? ` ${suffix}` : ""}</span>;
}

/* ─── Stat card ─── */
function StatCard({ label, value, sub, icon: Icon, glowColor, delay = 0 }: {
  label: string; value: number; sub?: string; icon: typeof Wallet; glowColor: string; delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="rounded-2xl p-4 relative overflow-hidden"
      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
    >
      <div className="absolute -top-4 -right-4 w-16 h-16 rounded-full opacity-20 blur-xl" style={{ background: glowColor }} />
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs text-muted-foreground font-medium tracking-wide uppercase">{label}</span>
        <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: `${glowColor}22` }}>
          <Icon className="w-4 h-4" style={{ color: glowColor }} />
        </div>
      </div>
      <div className="text-xl font-bold text-foreground">
        <AnimatedNumber value={value} suffix="USDT" />
      </div>
      {sub && <p className="text-[10px] text-muted-foreground mt-1">{sub}</p>}
    </motion.div>
  );
}

/* ─── Plans stat card (non-numeric display) ─── */
function PlansStatCard({ planName, roiRate, count, delay = 0 }: {
  planName: string; roiRate: string; count: number; delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="rounded-2xl p-4 relative overflow-hidden"
      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
    >
      <div className="absolute -top-4 -right-4 w-16 h-16 rounded-full opacity-20 blur-xl" style={{ background: '#FFD166' }} />
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs text-muted-foreground font-medium tracking-wide uppercase">Active Plan</span>
        <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: '#FFD16622' }}>
          <Activity className="w-4 h-4" style={{ color: '#FFD166' }} />
        </div>
      </div>
      {count === 0 ? (
        <div className="text-sm font-bold text-muted-foreground">None active</div>
      ) : count === 1 ? (
        <>
          <div className="text-base font-black text-foreground leading-tight truncate">{planName}</div>
          <p className="text-[10px] text-muted-foreground mt-1">{roiRate}%/hr ROI</p>
        </>
      ) : (
        <>
          <div className="text-xl font-black text-foreground">{count}</div>
          <p className="text-[10px] text-muted-foreground mt-1">Plans active</p>
        </>
      )}
    </motion.div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/* ─── Main ─── */
export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: promotions } = useListPromotions();
  const { data: investments, isLoading: loadingInvestments } = useListInvestments();
  const { data: news } = useListNews();
  const { data: notifications } = useListNotifications();
  const { data: me } = useGetMe();
  const claim = useClaimInvestmentEarnings();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [bubbles, setBubbles] = useState<FloatingBubble[]>([]);
  const feed = useLiveFeed();
  const nowMs = useNow(1000);

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const scrollNext = useCallback(() => { if (emblaApi) emblaApi.scrollNext(); }, [emblaApi]);
  useEffect(() => {
    if (!emblaApi) return;
    const id = setInterval(scrollNext, 5000);
    return () => clearInterval(id);
  }, [emblaApi, scrollNext]);

  const unreadCount = Array.isArray(notifications) ? notifications.filter((n: any) => !n.read).length : 0;

  const visibleInvestments = investments?.filter(
    i => i.status === "active" || i.pendingEarnings > 0
  ) || [];
  const activeInvestments = investments?.filter(i => i.status === "active") || [];
  const totalInvested = activeInvestments.reduce((sum, i) => sum + i.amount, 0);
  const activeCount = activeInvestments.length;

  const firstActivePlan = activeInvestments[0];

  const recentNews = (news || []).slice(0, 2);

  const spawnBubble = useCallback((amount: string) => {
    const id = _nextId++;
    const x = 20 + Math.random() * 60;
    setBubbles(prev => [...prev, { id, amount, x }]);
    setTimeout(() => setBubbles(prev => prev.filter(b => b.id !== id)), 2000);
  }, []);

  const handleClaim = (id: string) => {
    claim.mutate({ id }, {
      onSuccess: (res) => {
        spawnBubble(formatUSD(res.claimed));
        toast({ title: "Claimed!", description: `${formatUSD(res.claimed)} added to your wallet.` });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListInvestmentsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
      },
      onError: (err: any) => {
        toast({ title: "Claim Failed", description: err.message || "Failed to claim earnings", variant: "destructive" });
      },
    });
  };

  return (
    <UserLayout>
      <div className="flex-1 space-y-0 relative">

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
              style={{ left: `${bubble.x}%`, top: "45%" }}
            >
              <div className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold text-black"
                style={{ background: 'linear-gradient(135deg, #00FFA3, #00C2FF)', boxShadow: '0 0 20px rgba(0,255,163,0.5)' }}>
                <CheckCircle2 className="w-4 h-4" />
                +{bubble.amount}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* ─── Header ─── */}
        <div className="px-5 pt-10 pb-6">
          <div className="flex justify-between items-center">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xl font-black grad-text tracking-tight">InvestPro</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                  style={{ background: 'rgba(0,194,255,0.15)', color: '#00C2FF', border: '1px solid rgba(0,194,255,0.3)' }}>
                  LIVE
                </span>
              </div>
              <p className="text-sm font-semibold text-foreground leading-tight">
                {getGreeting()}, <span className="grad-text">{me?.firstName || "Investor"}</span> 👋
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Your portfolio is live</p>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/notifications">
                <motion.div whileTap={{ scale: 0.88 }} className="relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <Bell className="w-5 h-5 text-muted-foreground" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full flex items-center justify-center text-[9px] font-black text-black px-1"
                      style={{ background: 'linear-gradient(135deg, #FF6B6B, #FF3366)' }}>
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </motion.div>
              </Link>
              <Link href="/profile">
                <UserAvatarBadge />
              </Link>
            </div>
          </div>
        </div>

        {/* ─── Promo banner ─── */}
        {promotions && promotions.length > 0 && (
          <div className="px-5 mb-5">
            <div className="overflow-hidden rounded-2xl relative" ref={emblaRef}
              style={{ background: 'linear-gradient(135deg, rgba(0,194,255,0.12), rgba(123,97,255,0.12))', border: '1px solid rgba(0,194,255,0.2)' }}>
              <div className="flex">
                {promotions.map((promo) => (
                  <div key={promo.id} className="flex-[0_0_100%] min-w-0 p-4">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full mb-2 inline-block"
                      style={{ background: 'rgba(0,194,255,0.2)', color: '#00C2FF' }}>
                      {promo.accent}
                    </span>
                    <p className="font-bold text-foreground">{promo.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{promo.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ─── Stat cards 2x2 ─── */}
        <div className="px-5 mb-5">
          {loadingSummary ? (
            <div className="grid grid-cols-2 gap-3">
              {[...Array(4)].map((_, i) => (<div key={i} className="h-24 rounded-2xl shimmer" />))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Total Balance" value={summary?.balance || 0} icon={Wallet} glowColor="#00C2FF" delay={0} />
              <StatCard label="Total Invested" value={totalInvested} icon={TrendingUp} glowColor="#7B61FF" delay={0.08} />
              <StatCard label="Total Profit" value={summary?.totalEarned || 0} icon={BarChart2} glowColor="#00FFA3" delay={0.16} sub={`+${formatUSD(summary?.todayEarned || 0)} today`} />
              <PlansStatCard
                planName={firstActivePlan?.planName || ""}
                roiRate={firstActivePlan?.hourlyRatePercent?.toString() || ""}
                count={activeCount}
                delay={0.24}
              />
            </div>
          )}
        </div>

        {/* ─── Quick actions ─── */}
        <div className="px-5 mb-5">
          <div className="grid grid-cols-5 gap-1.5">
            <QuickAction icon={ArrowDownLeft} label="Deposit" href="/deposit" iconColor="#00FFA3" />
            <QuickAction icon={ArrowUpRight} label="Withdraw" href="/withdraw" iconColor="#FF6B6B" />
            <QuickAction icon={BarChart2} label="Invest" href="/plans" iconColor="#00C2FF" />
            <QuickAction icon={SendHorizonal} label="Transfer" href="/transfer" iconColor="#7B61FF" />
            <QuickAction icon={Gift} label="Check-in" href="/checkin" iconColor="#FFD166" />
          </div>
        </div>

        {/* ─── Latest News ─── */}
        {recentNews.length > 0 && (
          <div className="px-5 mb-5">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-2">
                <Newspaper className="w-4 h-4" style={{ color: '#7B61FF' }} />
                <h2 className="text-base font-bold">Latest Updates</h2>
              </div>
              <Link href="/news" className="text-xs font-medium flex items-center gap-0.5" style={{ color: '#00C2FF' }}>
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="space-y-2">
              {recentNews.map((item, i) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.05 }}
                >
                  <Link href={`/news/${item.id}`}>
                    <div
                      className="rounded-2xl p-4 flex items-start gap-3 cursor-pointer active:scale-[0.98] transition-transform"
                      style={{ background: 'rgba(123,97,255,0.06)', border: '1px solid rgba(123,97,255,0.15)' }}
                    >
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{ background: 'rgba(123,97,255,0.15)' }}>
                        <Newspaper className="w-4 h-4" style={{ color: '#7B61FF' }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <p className="text-sm font-bold text-foreground line-clamp-1 flex-1">{item.title}</p>
                          {i === 0 && (
                            <span className="shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded-full"
                              style={{ background: 'rgba(0,255,163,0.2)', color: '#00FFA3', border: '1px solid rgba(0,255,163,0.3)' }}>
                              NEW
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">{item.description}</p>
                        <div className="flex items-center gap-1 mt-1.5 text-[10px] text-muted-foreground">
                          <CalendarDays className="w-3 h-3" />
                          <span>{new Date(item.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* ─── Active Investments ─── */}
        <div className="px-5 mb-5">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-base font-bold">
              {visibleInvestments.length > 0 && visibleInvestments.some(i => i.pendingEarnings > 0)
                ? "Investments & Earnings"
                : visibleInvestments.length > 0 && visibleInvestments.some(i => i.status === "active")
                  ? "Live Investments"
                  : "Active Investments"}
            </h2>
            <Link href="/investments" className="text-xs font-medium flex items-center gap-0.5" style={{ color: '#00C2FF' }}>
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {loadingInvestments ? (
            <div className="space-y-2">
              <div className="h-28 rounded-2xl shimmer" />
              <div className="h-28 rounded-2xl shimmer" />
            </div>
          ) : visibleInvestments.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl p-5"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.1)' }}
            >
              <p className="text-sm font-bold mb-4 text-center">Get started in 4 steps</p>
              <div className="space-y-3 mb-5">
                {[
                  { step: 1, label: "Deposit USDT", desc: "Fund your wallet", color: "#00FFA3", done: (summary?.balance || 0) > 0 || (summary?.activeInvestments || 0) > 0 },
                  { step: 2, label: "Pick a plan", desc: "Choose your ROI tier", color: "#00C2FF", done: false },
                  { step: 3, label: "Earn hourly", desc: "Watch profits accumulate", color: "#7B61FF", done: false },
                  { step: 4, label: "Withdraw", desc: "Cash out anytime", color: "#FFD166", done: false },
                ].map((s) => (
                  <div key={s.step} className="flex items-center gap-3">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-black"
                      style={{
                        background: s.done ? `${s.color}25` : 'rgba(255,255,255,0.06)',
                        color: s.done ? s.color : 'rgba(255,255,255,0.3)',
                        border: `1px solid ${s.done ? s.color + '50' : 'rgba(255,255,255,0.1)'}`,
                      }}
                    >
                      {s.done ? "✓" : s.step}
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-semibold" style={s.done ? { color: s.color } : { color: 'rgba(255,255,255,0.7)' }}>{s.label}</p>
                      <p className="text-[10px] text-muted-foreground">{s.desc}</p>
                    </div>
                    {s.done && <div className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />}
                  </div>
                ))}
              </div>
              <Link href="/plans">
                <button className="w-full text-xs font-bold py-2.5 rounded-xl grad text-black">
                  Start Investing Now
                </button>
              </Link>
            </motion.div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence initial={false}>
                {visibleInvestments.slice(0, 3).map((inv, i) => {
                  const isCompleted = inv.status === "completed";
                  const canClaim = inv.pendingEarnings > 0;
                  const nextClaimMs = inv.nextClaimAt ? new Date(inv.nextClaimAt).getTime() : 0;
                  const isEarning = !canClaim && inv.status === "active";
                  const countdown = isEarning ? formatCountdown(nextClaimMs, nowMs) : "";
                  const liveEarning = calcLiveEarning(inv, nowMs);

                  return (
                    <motion.div
                      key={inv.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: i * 0.05 }}
                      className="rounded-2xl p-4"
                      style={{
                        background: canClaim
                          ? 'rgba(0,255,163,0.05)'
                          : isEarning
                            ? 'rgba(0,255,163,0.03)'
                            : 'rgba(255,255,255,0.04)',
                        border: canClaim
                          ? '1px solid rgba(0,255,163,0.2)'
                          : isEarning
                            ? '1px solid rgba(0,255,163,0.1)'
                            : '1px solid rgba(255,255,255,0.07)',
                      }}
                      data-testid={`card-investment-${inv.id}`}
                    >
                      {/* Row 1 — plan name + status badge + live earning */}
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-bold text-sm">{inv.planName}</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold"
                              style={{
                                background: isCompleted ? 'rgba(255,209,102,0.15)' : 'rgba(0,194,255,0.15)',
                                color: isCompleted ? '#FFD166' : '#00C2FF',
                              }}>
                              {isCompleted ? "DONE" : `${inv.hourlyRatePercent}%/hr`}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">{formatUSD(inv.amount)} invested</p>
                        </div>
                        <div className="text-right">
                          {isEarning ? (
                            <>
                              <div className="flex items-center justify-end gap-1 mb-0.5">
                                <div className="relative w-2 h-2 shrink-0">
                                  <div className="absolute inset-0 rounded-full bg-[#00FFA3] animate-ping opacity-60" />
                                  <div className="relative w-2 h-2 rounded-full bg-[#00FFA3]" />
                                </div>
                                <p className="text-[10px]" style={{ color: '#00FFA3' }}>Earning</p>
                              </div>
                              <p className="font-bold text-sm tabular-nums" style={{ color: '#00FFA3' }}>
                                +{formatUSD(liveEarning)}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-[10px] text-muted-foreground mb-0.5">
                                {canClaim ? "Ready to claim" : "Earned"}
                              </p>
                              <p className="font-bold text-sm profit-green">
                                +{formatUSD(canClaim ? inv.pendingEarnings : inv.totalEarned)}
                              </p>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Row 2 — status + claim button */}
                      <div className="flex items-center justify-between mt-1">
                        <div className="flex items-center gap-1.5 text-xs">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          {canClaim ? (
                            <span className="text-[#00FFA3] font-semibold">Ready to claim</span>
                          ) : isEarning ? (
                            <span className="text-muted-foreground">
                              Claim in <span className="font-mono font-bold text-foreground">{countdown}</span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Completed</span>
                          )}
                        </div>
                        <motion.button
                          whileTap={{ scale: 0.92 }}
                          onClick={() => handleClaim(inv.id)}
                          disabled={!canClaim || (claim.isPending && claim.variables?.id === inv.id)}
                          className="text-xs font-bold px-4 py-1.5 rounded-full transition-all disabled:opacity-40"
                          style={{
                            background: canClaim
                              ? 'linear-gradient(135deg, #00FFA3, #00C2FF)'
                              : 'rgba(255,255,255,0.08)',
                            color: canClaim ? '#000' : 'inherit',
                            boxShadow: canClaim ? '0 0 12px rgba(0,255,163,0.35)' : 'none',
                          }}
                        >
                          {claim.isPending && claim.variables?.id === inv.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : canClaim ? (
                            "⚡ Claim"
                          ) : isEarning ? (
                            "Earning…"
                          ) : (
                            "Done"
                          )}
                        </motion.button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* ─── Live Activity Feed ─── */}
        <div className="px-5 mb-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full bg-[#00FFA3] animate-pulse" />
            <h2 className="text-base font-bold">Live Activity</h2>
          </div>
          <div className="rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <AnimatePresence initial={false} mode="popLayout">
              {feed.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.35 }}
                  className="flex items-center gap-3 px-4 py-3 border-b border-white/5 last:border-0"
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: `${item.color}18` }}>
                    <item.icon className="w-4 h-4" style={{ color: item.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground">{item.user}</p>
                    <p className="text-[10px] text-muted-foreground capitalize">{item.action}</p>
                  </div>
                  <span className="text-xs font-bold" style={{ color: item.color }}>
                    {item.action === "withdrew" ? "-" : "+"}{item.amount}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* ─── Trust / Stats section ─── */}
        <div className="px-5 mb-5">
          <div className="rounded-2xl p-5" style={{ background: 'linear-gradient(135deg, rgba(0,194,255,0.07), rgba(123,97,255,0.07))', border: '1px solid rgba(0,194,255,0.12)' }}>
            <h3 className="text-sm font-bold mb-4 grad-text">Why choose InvestPro?</h3>
            <div className="grid grid-cols-3 gap-4">
              <TrustItem icon={ShieldCheck} label="Secure Funds" color="#00C2FF" />
              <TrustItem icon={Zap} label="Fast Payouts" color="#7B61FF" />
              <TrustItem icon={Activity} label="Blockchain" color="#00FFA3" />
            </div>
            <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-white/5">
              <StatMini label="Members" value="12,480+" />
              <StatMini label="Deposited" value="$2.4M+" />
              <StatMini label="Paid out" value="$1.8M+" />
            </div>
          </div>
        </div>

      </div>
    </UserLayout>
  );
}

function QuickAction({ icon: Icon, label, href, iconColor }: { icon: any; label: string; href: string; iconColor: string }) {
  return (
    <Link href={href} className="flex flex-col items-center gap-1.5 group">
      <motion.div
        whileTap={{ scale: 0.88 }}
        className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all group-hover:scale-105"
        style={{ background: `${iconColor}15`, border: `1px solid ${iconColor}30` }}
      >
        <Icon className="w-5 h-5" style={{ color: iconColor }} />
      </motion.div>
      <span className="text-[9px] font-semibold text-muted-foreground">{label}</span>
    </Link>
  );
}

function TrustItem({ icon: Icon, label, color }: { icon: any; label: string; color: string }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}18` }}>
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <span className="text-[10px] text-muted-foreground font-medium">{label}</span>
    </div>
  );
}

function StatMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <p className="font-bold text-sm text-foreground">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

function UserAvatarBadge() {
  const { data: me } = useGetMe();
  const initials = me?.firstName?.charAt(0) || me?.email?.charAt(0)?.toUpperCase() || "U";
  return (
    <motion.div whileTap={{ scale: 0.9 }}
      className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-black cursor-pointer"
      style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)' }}>
      {initials}
    </motion.div>
  );
}
