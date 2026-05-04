import { useListPlans, useListNews, useGetActivityFeed, getGetActivityFeedQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck, TrendingUp, Clock, ArrowRight, Zap, Activity,
  Users, DollarSign, Award, Star, CheckCircle2, BarChart2,
  Globe, Lock, ArrowDownLeft, ArrowUpRight, Newspaper, CalendarDays,
} from "lucide-react";
import { useEffect, useState, useRef, useCallback } from "react";

/* ── Animated counter ── */
function CountUp({ end, prefix = "", suffix = "", decimals = 0 }: {
  end: number; prefix?: string; suffix?: string; decimals?: number;
}) {
  const [val, setVal] = useState(0);
  const started = useRef(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started.current) {
        started.current = true;
        const duration = 1600;
        const startTime = performance.now();
        const tick = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          setVal(end * eased);
          if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.3 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [end]);

  const fmt = decimals > 0
    ? val.toFixed(decimals)
    : Math.floor(val).toLocaleString("en-US");

  return <span ref={ref}>{prefix}{fmt}{suffix}</span>;
}

/* ── Activity helpers ── */
type FeedItem = { id: number | string; user: string; action: string; amount: string; color: string; icon: typeof TrendingUp };

function actionMeta(action: string): { color: string; icon: typeof TrendingUp } {
  if (action === "deposited") return { color: "#00FFA3", icon: ArrowDownLeft };
  if (action === "withdrew")  return { color: "#FF6B6B", icon: ArrowUpRight };
  if (action === "invested")  return { color: "#00C2FF", icon: TrendingUp };
  return { color: "#FFD166", icon: Zap };
}

function useFeed(): FeedItem[] {
  const { data: apiItems } = useGetActivityFeed({ query: { queryKey: getGetActivityFeedQueryKey(), refetchInterval: 8000 } });
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const counterRef = useRef(0);

  useEffect(() => {
    if (!apiItems || apiItems.length === 0) return;
    const mapped: FeedItem[] = apiItems.slice(0, 5).map((item, i) => ({
      id: item.id ?? i,
      user: item.maskedUser,
      action: item.action,
      amount: `$${Number(item.amount).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`,
      ...actionMeta(item.action),
    }));
    setFeed(mapped);
    counterRef.current = mapped.length;
  }, [apiItems]);

  useEffect(() => {
    if (!apiItems || apiItems.length === 0) return;
    const id = setInterval(() => {
      const item = apiItems[Math.floor(Math.random() * apiItems.length)];
      const meta = actionMeta(item.action);
      setFeed(prev => [{
        id: counterRef.current++,
        user: item.maskedUser,
        action: item.action,
        amount: `$${Number(item.amount).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`,
        ...meta,
      }, ...prev.slice(0, 4)]);
    }, 7000);
    return () => clearInterval(id);
  }, [apiItems]);

  return feed;
}

const PLAN_GRADIENTS = [
  { from: "#00C2FF", to: "#0072FF" },
  { from: "#7B61FF", to: "#B721FF" },
  { from: "#00FFA3", to: "#00C2FF" },
];

export default function Home() {
  const { data: plans } = useListPlans();
  const { data: allNews = [] } = useListNews();
  const recentNews = allNews.slice(0, 2);
  const feed = useFeed();

  return (
    <div className="min-h-screen bg-[hsl(222,40%,5%)] flex flex-col font-sans overflow-x-hidden">

      {/* ── NAVBAR ── */}
      <nav className="sticky top-0 z-50 backdrop-blur-xl border-b border-white/5"
        style={{ background: 'rgba(10,15,28,0.85)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm text-black"
              style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)' }}>IP</div>
            <span className="font-black text-white text-lg tracking-tight">InvestPro</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/sign-in">
              <button className="hidden sm:flex items-center h-9 px-4 rounded-xl text-sm font-semibold text-white/70 hover:text-white transition-colors">
                Sign In
              </button>
            </Link>
            <Link href="/sign-up">
              <motion.button
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                className="h-9 px-4 rounded-xl text-sm font-bold text-black flex items-center gap-1.5"
                style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)' }}
              >
                Start Investing <ArrowRight className="w-3.5 h-3.5" />
              </motion.button>
            </Link>
          </div>
        </div>
      </nav>

      <main className="flex-1">

        {/* ── HERO ── */}
        <section className="relative overflow-hidden pt-20 pb-24 px-4">
          {/* Background effects */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] opacity-20 blur-3xl"
              style={{ background: 'radial-gradient(ellipse, #00C2FF 0%, transparent 60%)' }} />
            <div className="absolute top-20 left-1/4 w-72 h-72 rounded-full opacity-10 blur-3xl"
              style={{ background: '#7B61FF' }} />
            <div className="absolute top-10 right-1/4 w-56 h-56 rounded-full opacity-10 blur-3xl"
              style={{ background: '#00FFA3' }} />
          </div>

          <div className="max-w-4xl mx-auto text-center relative z-10">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
              {/* Trust pill */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-6"
                style={{ background: 'rgba(0,255,163,0.1)', border: '1px solid rgba(0,255,163,0.25)', color: '#00FFA3' }}>
                <div className="w-1.5 h-1.5 rounded-full bg-[#00FFA3] animate-pulse" />
                12,480+ investors earning daily
              </div>

              <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-white mb-6 leading-[1.05]">
                Grow your wealth,{" "}
                <span className="text-transparent bg-clip-text"
                  style={{ backgroundImage: 'linear-gradient(135deg, #00C2FF, #7B61FF, #00FFA3)' }}>
                  hour by hour.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed">
                Premium crypto investment plans with guaranteed hourly yields. Transparent, secure, and accessible anytime. Start earning today.
              </p>

              {/* Benefit pills */}
              <div className="flex flex-wrap items-center justify-center gap-3 mb-10">
                {[
                  { icon: Clock, label: "Instant deposits", color: "#00FFA3" },
                  { icon: ShieldCheck, label: "Secure system", color: "#00C2FF" },
                  { icon: BarChart2, label: "Daily earnings", color: "#FFD166" },
                ].map(({ icon: Icon, label, color }) => (
                  <div key={label} className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium"
                    style={{ background: `${color}12`, border: `1px solid ${color}30`, color }}>
                    <Icon className="w-4 h-4" />
                    {label}
                  </div>
                ))}
              </div>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href="/sign-up">
                  <motion.button
                    whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                    className="w-full sm:w-auto h-14 px-8 rounded-2xl text-base font-black text-black flex items-center justify-center gap-2"
                    style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)', boxShadow: '0 8px 40px rgba(0,194,255,0.35)' }}
                  >
                    Create Free Account <ArrowRight className="w-5 h-5" />
                  </motion.button>
                </Link>
                <Link href="/sign-in">
                  <motion.button
                    whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                    className="w-full sm:w-auto h-14 px-8 rounded-2xl text-base font-semibold text-white"
                    style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}
                  >
                    Sign In
                  </motion.button>
                </Link>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ── STATS ── */}
        <section className="py-16 px-4 border-y border-white/5"
          style={{ background: 'rgba(255,255,255,0.02)' }}>
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[
                { icon: Users, label: "Total Members", end: 12480, suffix: "+", color: "#00C2FF" },
                { icon: DollarSign, label: "Total Invested", end: 2.4, prefix: "$", suffix: "M+", decimals: 1, color: "#7B61FF" },
                { icon: BarChart2, label: "Total Paid Out", end: 1.8, prefix: "$", suffix: "M+", decimals: 1, color: "#00FFA3" },
                { icon: Activity, label: "Active Investors", end: 3820, suffix: "+", color: "#FFD166" },
              ].map(({ icon: Icon, label, end, prefix, suffix, decimals, color }) => (
                <motion.div key={label}
                  initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }} transition={{ duration: 0.4 }}
                  className="text-center">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3"
                    style={{ background: `${color}15` }}>
                    <Icon className="w-6 h-6" style={{ color }} />
                  </div>
                  <div className="text-3xl font-black text-white mb-1">
                    <CountUp end={end} prefix={prefix} suffix={suffix} decimals={decimals} />
                  </div>
                  <p className="text-xs text-white/50 font-medium">{label}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ── PLANS ── */}
        <section className="py-20 px-4">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl sm:text-4xl font-black text-white mb-3">Investment Plans</h2>
              <p className="text-white/50">Choose a strategy that aligns with your financial goals.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-5 mb-10">
              {(plans || []).slice(0, 3).map((plan, idx) => {
                const grad = PLAN_GRADIENTS[idx % PLAN_GRADIENTS.length];
                const isPopular = idx === 1;
                const isBestValue = idx === 2;
                const totalROI = plan.hourlyRatePercent * plan.durationHours;

                return (
                  <motion.div
                    key={plan.id}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: idx * 0.1 }}
                    whileHover={{ y: -4, scale: 1.02 }}
                    className="rounded-3xl overflow-hidden relative"
                    style={{
                      background: `linear-gradient(135deg, ${grad.from}18, ${grad.to}0c)`,
                      border: isBestValue ? `1px solid ${grad.from}60` : `1px solid ${grad.from}30`,
                      boxShadow: isBestValue ? `0 0 40px ${grad.from}25, 0 8px 32px ${grad.from}15` : `0 8px 32px ${grad.from}10`,
                    }}
                  >
                    <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${grad.from}, ${grad.to})` }} />

                    {isPopular && (
                      <div className="absolute top-4 right-4 text-[10px] font-black px-2.5 py-1 rounded-full text-black"
                        style={{ background: `linear-gradient(135deg, ${grad.from}, ${grad.to})` }}>
                        🔥 Most Popular
                      </div>
                    )}
                    {isBestValue && (
                      <div className="absolute top-4 right-4 text-[10px] font-black px-2.5 py-1 rounded-full text-black flex items-center gap-1"
                        style={{ background: `linear-gradient(135deg, ${grad.from}, ${grad.to})` }}>
                        <Star className="w-2.5 h-2.5" /> Best Value
                      </div>
                    )}

                    <div className="p-6">
                      <h3 className="text-xl font-black text-white mb-1">{plan.name}</h3>
                      <p className="text-xs text-white/50 mb-4">{plan.description}</p>

                      <div className="flex items-baseline gap-1 mb-1">
                        <span className="text-4xl font-black" style={{ color: grad.from }}>{plan.hourlyRatePercent}%</span>
                        <span className="text-white/50 text-sm">/hr</span>
                      </div>
                      <p className="text-xs font-semibold mb-5" style={{ color: '#00FFA3' }}>
                        Earn ~{totalROI.toFixed(0)}% in {plan.durationHours} hours
                      </p>

                      <div className="grid grid-cols-2 gap-2 mb-5 text-sm">
                        <div className="rounded-xl p-3" style={{ background: 'rgba(0,0,0,0.25)' }}>
                          <p className="text-[10px] text-white/40 mb-0.5">Duration</p>
                          <p className="font-bold text-white">{plan.durationHours}h</p>
                        </div>
                        <div className="rounded-xl p-3" style={{ background: 'rgba(0,0,0,0.25)' }}>
                          <p className="text-[10px] text-white/40 mb-0.5">Min. Deposit</p>
                          <p className="font-bold text-white">${plan.minAmount}</p>
                        </div>
                      </div>

                      <Link href="/sign-up">
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          className="w-full py-3 rounded-2xl font-bold text-sm text-black"
                          style={{
                            background: `linear-gradient(135deg, ${grad.from}, ${grad.to})`,
                            boxShadow: `0 4px 20px ${grad.from}40`,
                          }}
                        >
                          Invest Now →
                        </motion.button>
                      </Link>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* CTA after plans */}
            <div className="text-center">
              <Link href="/sign-up">
                <motion.button
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  className="h-12 px-8 rounded-2xl text-sm font-bold text-black inline-flex items-center gap-2"
                  style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)', boxShadow: '0 4px 24px rgba(0,194,255,0.3)' }}
                >
                  View All Plans <ArrowRight className="w-4 h-4" />
                </motion.button>
              </Link>
            </div>
          </div>
        </section>

        {/* ── LIVE ACTIVITY ── */}
        <section className="py-16 px-4 border-y border-white/5"
          style={{ background: 'rgba(255,255,255,0.015)' }}>
          <div className="max-w-xl mx-auto">
            <div className="text-center mb-8">
              <div className="flex items-center justify-center gap-2 mb-3">
                <div className="w-2 h-2 rounded-full bg-[#00FFA3] animate-pulse" />
                <span className="text-xs font-bold text-[#00FFA3] uppercase tracking-widest">Live Activity</span>
              </div>
              <h2 className="text-2xl font-black text-white">Investors earning right now</h2>
            </div>

            <div className="rounded-3xl overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
              <AnimatePresence initial={false} mode="popLayout">
                {feed.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3 }}
                    className="flex items-center gap-3 px-5 py-3.5 border-b border-white/5 last:border-0"
                  >
                    <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: `${item.color}18` }}>
                      <item.icon className="w-4 h-4" style={{ color: item.color }} />
                    </div>
                    <div className="flex-1">
                      <span className="text-sm font-semibold text-white">{item.user}</span>
                      <span className="text-sm text-white/50"> {item.action} </span>
                      <span className="text-sm font-bold" style={{ color: item.color }}>{item.amount}</span>
                    </div>
                    <span className="text-[10px] text-white/30">just now</span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* ── LATEST UPDATES ── */}
        {recentNews.length > 0 && (
          <section className="py-16 px-4">
            <div className="max-w-2xl mx-auto">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-7 h-7 rounded-xl flex items-center justify-center"
                      style={{ background: "rgba(0,194,255,0.15)" }}>
                      <Newspaper className="w-3.5 h-3.5" style={{ color: "#00C2FF" }} />
                    </div>
                    <span className="text-xs font-bold text-[#00C2FF] uppercase tracking-widest">Updates</span>
                  </div>
                  <h2 className="text-2xl font-black text-white">Latest Updates</h2>
                </div>
                <Link href="/sign-in">
                  <motion.button
                    whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                    className="text-xs font-semibold flex items-center gap-1 px-3 py-1.5 rounded-full"
                    style={{ background: "rgba(0,194,255,0.1)", border: "1px solid rgba(0,194,255,0.2)", color: "#00C2FF" }}
                  >
                    View All Updates <ArrowRight className="w-3 h-3" />
                  </motion.button>
                </Link>
              </div>
              <div className="space-y-3">
                {recentNews.map((item, i) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.35, delay: i * 0.08 }}
                    className="rounded-2xl p-5 flex items-start gap-4"
                    style={{
                      background: i === 0 ? "rgba(0,194,255,0.05)" : "rgba(255,255,255,0.03)",
                      border: i === 0 ? "1px solid rgba(0,194,255,0.15)" : "1px solid rgba(255,255,255,0.07)",
                    }}
                  >
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: i === 0 ? "rgba(0,194,255,0.15)" : "rgba(255,255,255,0.06)" }}>
                      <Newspaper className="w-5 h-5" style={{ color: i === 0 ? "#00C2FF" : "rgba(255,255,255,0.3)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <p className="font-bold text-white line-clamp-1">{item.title}</p>
                        {i === 0 && (
                          <span className="shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded-full"
                            style={{ background: "rgba(0,194,255,0.2)", color: "#00C2FF", border: "1px solid rgba(0,194,255,0.3)" }}>
                            NEW
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-white/50 leading-relaxed line-clamp-2">
                        {item.description.length > 120 ? item.description.slice(0, 120) + "…" : item.description}
                      </p>
                      <div className="flex items-center gap-1.5 mt-2 text-[11px] text-white/30">
                        <CalendarDays className="w-3 h-3" />
                        {new Date(item.publishedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
              <div className="text-center mt-6">
                <Link href="/sign-in">
                  <button className="text-sm text-white/40 hover:text-white/70 transition-colors">
                    Sign in to read full posts →
                  </button>
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* ── TRUST / WHY US ── */}
        <section className="py-20 px-4">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl sm:text-4xl font-black text-white mb-3">Built for trust & performance</h2>
              <p className="text-white/50">Everything you need to invest with confidence.</p>
            </div>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-5 mb-14">
              {[
                { icon: ShieldCheck, title: "Bank-grade Security", desc: "Your funds are protected with industry-leading encryption and multi-layer security protocols.", color: "#00C2FF" },
                { icon: Zap, title: "Instant Withdrawals", desc: "Request a withdrawal anytime. Funds are processed and delivered to your wallet within minutes.", color: "#00FFA3" },
                { icon: Globe, title: "24/7 Platform Access", desc: "Monitor your investments and earnings around the clock from anywhere in the world.", color: "#7B61FF" },
                { icon: BarChart2, title: "Transparent Returns", desc: "Every hourly earning is logged and visible in your dashboard. No hidden fees.", color: "#FFD166" },
                { icon: Lock, title: "Secured Platform", desc: "All transactions are encrypted and verified before processing.", color: "#FF6B6B" },
                { icon: Award, title: "Top Rated Platform", desc: "Rated #1 by thousands of investors for reliability and return on investment.", color: "#00FFA3" },
              ].map(({ icon: Icon, title, desc, color }, i) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: i * 0.07 }}
                  whileHover={{ y: -3 }}
                  className="rounded-2xl p-5"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
                >
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                    style={{ background: `${color}15` }}>
                    <Icon className="w-5 h-5" style={{ color }} />
                  </div>
                  <h3 className="font-bold text-white mb-2">{title}</h3>
                  <p className="text-sm text-white/50 leading-relaxed">{desc}</p>
                </motion.div>
              ))}
            </div>

            {/* Trust badges row */}
            <div className="flex flex-wrap justify-center gap-4">
              {[
                { icon: ShieldCheck, label: "Secure Platform", color: "#00C2FF" },
                { icon: Zap, label: "Fast Withdrawals", color: "#00FFA3" },
                { icon: CheckCircle2, label: "Verified System", color: "#7B61FF" },
                { icon: Globe, label: "Global Access", color: "#FFD166" },
              ].map(({ icon: Icon, label, color }) => (
                <div key={label}
                  className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium"
                  style={{ background: `${color}10`, border: `1px solid ${color}25`, color: 'rgba(255,255,255,0.7)' }}>
                  <Icon className="w-4 h-4" style={{ color }} />
                  {label}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── BOTTOM CTA ── */}
        <section className="py-20 px-4">
          <div className="max-w-2xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="rounded-3xl p-12 relative overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, rgba(0,194,255,0.1), rgba(123,97,255,0.1))',
                border: '1px solid rgba(0,194,255,0.2)',
              }}
            >
              <div className="absolute inset-0 opacity-20 pointer-events-none"
                style={{ background: 'radial-gradient(ellipse at center, #00C2FF, transparent 70%)' }} />
              <div className="relative z-10">
                <div className="text-4xl mb-4">🚀</div>
                <h2 className="text-3xl font-black text-white mb-3">Start earning today</h2>
                <p className="text-white/60 mb-8 leading-relaxed">
                  Join thousands of investors growing their wealth with InvestPro's proven hourly return system.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Link href="/sign-up">
                    <motion.button
                      whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                      className="h-14 px-8 rounded-2xl text-base font-black text-black flex items-center gap-2"
                      style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)', boxShadow: '0 8px 40px rgba(0,194,255,0.4)' }}
                    >
                      Create Account <ArrowRight className="w-5 h-5" />
                    </motion.button>
                  </Link>
                  <Link href="/sign-in">
                    <button className="h-14 px-8 rounded-2xl text-base font-semibold text-white/70 hover:text-white transition-colors">
                      Already a member? Sign in →
                    </button>
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

      </main>

      {/* ── FOOTER ── */}
      <footer className="border-t border-white/5 py-10 px-4"
        style={{ background: 'rgba(0,0,0,0.3)' }}>
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs text-black"
              style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)' }}>IP</div>
            <span className="font-bold text-white/70">InvestPro</span>
          </div>
          <p className="text-xs text-white/30">© {new Date().getFullYear()} InvestPro Platform. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-white/40">
            <span>Privacy</span>
            <span>Terms</span>
            <span>Support</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
