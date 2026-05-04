import { useState } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, Mail, Lock, ArrowRight, Loader2, ShieldCheck, Zap, TrendingUp, HeadphonesIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Step = "login" | "forgot-support";

export default function SignIn() {
  const [, setLocation] = useLocation();
  const { refresh } = useAuth();

  const [step, setStep] = useState<Step>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const clearErr = () => setError("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErr();
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
        return;
      }
      refresh();
      setLocation("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Sign in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[hsl(222,40%,5%)] relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full opacity-10 blur-3xl"
          style={{ background: 'radial-gradient(circle, #00C2FF, transparent)' }} />
        <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] rounded-full opacity-8 blur-3xl"
          style={{ background: 'radial-gradient(circle, #7B61FF, transparent)' }} />
      </div>

      <nav className="relative z-10 px-6 py-5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm text-black"
            style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)' }}>IP</div>
          <span className="font-black text-white text-lg">InvestPro</span>
        </Link>
        <Link href="/sign-up" className="text-sm text-muted-foreground hover:text-white transition-colors">
          Create account →
        </Link>
      </nav>

      <div className="flex-1 flex items-center justify-center px-4 py-8 relative z-10">
        <div className="w-full max-w-sm">
          <div className="flex items-center justify-center gap-5 mb-8 text-[10px] text-muted-foreground">
            <div className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-[#00FFA3]" />Secure</div>
            <div className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-[#FFD166]" />Instant payouts</div>
            <div className="flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5 text-[#00C2FF]" />Daily earnings</div>
          </div>

          <AnimatePresence mode="wait">
            {step === "login" && (
              <motion.div key="login" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}
                className="rounded-3xl p-7"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', backdropFilter: 'blur(16px)' }}>
                <h1 className="text-2xl font-black text-white mb-1">Welcome back</h1>
                <p className="text-sm text-muted-foreground mb-2">Sign in to access your dashboard and earnings</p>
                <div className="flex gap-4 mb-6 text-[11px] font-semibold">
                  <span className="text-[#00FFA3]">✓ Start earning in minutes</span>
                  <span className="text-[#00C2FF]">✓ Withdraw anytime</span>
                </div>
                <form onSubmit={handleLogin} className="space-y-4">
                  <AuthInput icon={Mail} label="Email address" type="email" value={email}
                    onChange={e => { setEmail(e.target.value); clearErr(); }} placeholder="you@example.com" required />
                  <div className="relative">
                    <AuthInput icon={Lock} label="Password" type={showPw ? "text" : "password"}
                      value={password} onChange={e => { setPassword(e.target.value); clearErr(); }}
                      placeholder="••••••••" required
                      suffix={
                        <button type="button" onClick={() => setShowPw(v => !v)}
                          className="text-muted-foreground hover:text-white transition-colors">
                          {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      }
                    />
                  </div>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => { setStep("forgot-support"); clearErr(); }}
                      className="text-xs text-[#00C2FF] hover:underline">
                      Forgot password?
                    </button>
                  </div>
                  {error && <ErrorBox msg={error} />}
                  <SubmitButton loading={loading} label="Sign In" />
                </form>
                <p className="text-center text-xs text-muted-foreground mt-5">
                  New to InvestPro?{" "}
                  <Link href="/sign-up" className="text-white font-semibold hover:underline">Create an account</Link>
                </p>
              </motion.div>
            )}

            {step === "forgot-support" && (
              <motion.div key="forgot-support" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}
                className="rounded-3xl p-7"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', backdropFilter: 'blur(16px)' }}>
                <button onClick={() => { setStep("login"); clearErr(); }}
                  className="flex items-center gap-1.5 text-sm text-muted-foreground mb-5 hover:text-white transition-colors">
                  ← Back
                </button>
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
                  style={{ background: 'rgba(123,97,255,0.15)' }}>
                  <HeadphonesIcon className="w-6 h-6" style={{ color: '#7B61FF' }} />
                </div>
                <h2 className="text-xl font-black text-white mb-2">Password Reset</h2>
                <p className="text-sm text-muted-foreground mb-5 leading-relaxed">
                  For security reasons, please contact our customer support team to reset your password.
                </p>
                <div className="rounded-2xl p-4 mb-5 text-sm text-center"
                  style={{ background: 'rgba(123,97,255,0.08)', border: '1px solid rgba(123,97,255,0.2)' }}>
                  <p className="text-white/60 leading-relaxed">
                    Our team will verify your identity and assist you with regaining access to your account safely.
                  </p>
                </div>
                <Link href="/support">
                  <SubmitButton loading={false} label="Go to Support" />
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function AuthInput({ icon: Icon, label, suffix, ...props }: {
  icon: any; label: string; suffix?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="text-xs font-semibold text-muted-foreground block mb-1.5">{label}</label>
      <div className="relative flex items-center">
        <Icon className="absolute left-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
        <input {...props}
          className="w-full h-12 rounded-2xl text-sm text-white placeholder:text-muted-foreground pl-10 pr-10 outline-none transition-all focus:ring-1 focus:ring-[#00C2FF]"
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
        />
        {suffix && <div className="absolute right-3.5">{suffix}</div>}
      </div>
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
      className="rounded-xl px-4 py-3 text-sm"
      style={{ background: 'rgba(255,107,107,0.1)', border: '1px solid rgba(255,107,107,0.25)', color: '#FF6B6B' }}>
      {msg}
    </motion.div>
  );
}

function SubmitButton({ loading, label }: { loading: boolean; label: string }) {
  return (
    <motion.button whileTap={{ scale: 0.97 }} type="submit" disabled={loading}
      className="w-full h-12 rounded-2xl font-black text-sm text-black flex items-center justify-center gap-2 disabled:opacity-60"
      style={{ background: 'linear-gradient(135deg, #00C2FF, #7B61FF)', boxShadow: '0 4px 20px rgba(0,194,255,0.3)' }}>
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{label} <ArrowRight className="w-4 h-4" /></>}
    </motion.button>
  );
}
