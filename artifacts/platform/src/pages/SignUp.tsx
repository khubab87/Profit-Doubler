import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  Eye, EyeOff, Mail, Lock, User, Phone, Gift, ArrowRight,
  Loader2, ShieldCheck, Zap, TrendingUp,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const BENEFITS = [
  { icon: TrendingUp, label: "Hourly earnings on auto-pilot", color: "#00FFA3" },
  { icon: Zap, label: "Instant deposits & withdrawals", color: "#FFD166" },
  { icon: ShieldCheck, label: "Bank-grade secure platform", color: "#00C2FF" },
];

export default function SignUp() {
  const [, setLocation] = useLocation();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [referral, setReferral] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});

  const clearErr = () => { setError(""); setFieldErr({}); };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) {
      const code = ref.trim().toUpperCase();
      setReferral(code);
      sessionStorage.setItem("investpro_ref", code);
    } else {
      const stored = sessionStorage.getItem("investpro_ref");
      if (stored) setReferral(stored);
    }
  }, []);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!username.trim() || username.trim().length < 3) errs.username = "At least 3 characters.";
    if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) errs.username = "Letters, numbers, underscores only.";
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = "Valid email required.";
    if (!phone.trim() || phone.trim().replace(/\D/g, "").length < 7) errs.phone = "Valid phone required.";
    if (!password || password.length < 8) errs.password = "Min 8 characters.";
    setFieldErr(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErr();
    if (!validate()) return;
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          referralCode: referral.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create account.");
        return;
      }
      sessionStorage.removeItem("investpro_ref");
      setLocation("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Failed to create account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[hsl(222,40%,5%)] relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-15%] left-[-10%] w-[450px] h-[450px] rounded-full opacity-10 blur-3xl"
          style={{ background: 'radial-gradient(circle, #7B61FF, transparent)' }} />
        <div className="absolute bottom-[-15%] right-[-10%] w-[400px] h-[400px] rounded-full opacity-8 blur-3xl"
          style={{ background: 'radial-gradient(circle, #00C2FF, transparent)' }} />
      </div>

      <nav className="relative z-10 px-6 py-5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm text-black"
            style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)' }}>IP</div>
          <span className="font-black text-white text-lg">InvestPro</span>
        </Link>
        <Link href="/sign-in" className="text-sm text-muted-foreground hover:text-white transition-colors">
          Sign in →
        </Link>
      </nav>

      <div className="flex-1 flex items-start justify-center px-4 py-4 relative z-10">
        <div className="w-full max-w-sm">
          <div className="text-center mb-5">
            <h1 className="text-2xl font-black text-white mb-1">Create your account</h1>
            <p className="text-sm text-muted-foreground mb-3">Start earning in minutes · Withdraw anytime</p>
            <div className="flex justify-center gap-4 text-[10px] font-semibold">
              {BENEFITS.map(b => (
                <div key={b.label} className="flex items-center gap-1" style={{ color: b.color }}>
                  <b.icon className="w-3 h-3" /> {b.label.split(" ")[0]}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl p-6 mb-4"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', backdropFilter: 'blur(16px)' }}>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <AuthInput icon={User} label="Username" type="text" value={username}
                onChange={e => { setUsername(e.target.value); clearErr(); }}
                placeholder="john_crypto" error={fieldErr.username} autoComplete="username" />
              <AuthInput icon={Mail} label="Email address" type="email" value={email}
                onChange={e => { setEmail(e.target.value); clearErr(); }}
                placeholder="you@example.com" error={fieldErr.email} autoComplete="email" />
              <AuthInput icon={Phone} label="Phone number" type="tel" value={phone}
                onChange={e => { setPhone(e.target.value); clearErr(); }}
                placeholder="+1 555 000 0000" error={fieldErr.phone} autoComplete="tel" />
              <div className="relative">
                <AuthInput icon={Lock} label="Password" type={showPw ? "text" : "password"}
                  value={password} onChange={e => { setPassword(e.target.value); clearErr(); }}
                  placeholder="Min 8 characters" error={fieldErr.password} autoComplete="new-password"
                  suffix={
                    <button type="button" onClick={() => setShowPw(v => !v)}
                      className="text-muted-foreground hover:text-white transition-colors">
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />
              </div>
              <AuthInput icon={Gift} label="Referral code (optional)" type="text" value={referral}
                onChange={e => setReferral(e.target.value.toUpperCase())}
                placeholder="e.g. ABC123" />
              {error && (
                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl px-4 py-3 text-sm"
                  style={{ background: 'rgba(255,107,107,0.1)', border: '1px solid rgba(255,107,107,0.25)', color: '#FF6B6B' }}>
                  {error}
                </motion.div>
              )}
              <motion.button whileTap={{ scale: 0.97 }} type="submit" disabled={loading}
                className="w-full h-12 rounded-2xl font-black text-sm text-black flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)', boxShadow: '0 4px 20px rgba(0,194,255,0.3)' }}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Create Account <ArrowRight className="w-4 h-4" /></>}
              </motion.button>
            </form>
          </div>

          <div className="rounded-2xl p-4 space-y-2.5 mb-4"
            style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            {BENEFITS.map(b => (
              <div key={b.label} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: `${b.color}18` }}>
                  <b.icon className="w-3.5 h-3.5" style={{ color: b.color }} />
                </div>
                <span className="text-xs text-muted-foreground">{b.label}</span>
              </div>
            ))}
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link href="/sign-in" className="text-white font-semibold hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function AuthInput({ icon: Icon, label, suffix, error, ...props }: {
  icon: any; label: string; suffix?: React.ReactNode; error?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="text-xs font-semibold text-muted-foreground block mb-1.5">{label}</label>
      <div className="relative flex items-center">
        <Icon className="absolute left-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
        <input {...props}
          className="w-full h-11 rounded-2xl text-sm text-white placeholder:text-muted-foreground pl-10 pr-10 outline-none transition-all focus:ring-1 focus:ring-[#00C2FF]"
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: error ? '1px solid rgba(255,107,107,0.5)' : '1px solid rgba(255,255,255,0.1)',
          }}
        />
        {suffix && <div className="absolute right-3.5">{suffix}</div>}
      </div>
      {error && <p className="text-[10px] text-[#FF6B6B] mt-1 ml-1">{error}</p>}
    </div>
  );
}
