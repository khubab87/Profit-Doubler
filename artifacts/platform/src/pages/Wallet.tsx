import { UserLayout } from "@/components/layout/UserLayout";
import { useGetWallet, useListTransactions, useGetDashboardSummary, useListInvestments } from "@workspace/api-client-react";
import { formatUSD } from "@/lib/format";
import { ArrowDownLeft, ArrowUpRight, TrendingUp, Gift, RefreshCw, AlertCircle, Loader2, SendHorizonal } from "lucide-react";
import { Link } from "wouter";
import { motion } from "framer-motion";

export default function Wallet() {
  const { data: wallet, isLoading: loadingWallet } = useGetWallet();
  const { data: transactions, isLoading: loadingTx } = useListTransactions();
  const { data: summary } = useGetDashboardSummary();
  const { data: investments } = useListInvestments();

  const activeInvested = (investments || [])
    .filter((i) => i.status === "active")
    .reduce((sum, i) => sum + i.amount, 0);

  const getTxMeta = (type: string, amount: number) => {
    switch (type) {
      case "deposit":          return { icon: ArrowDownLeft,  color: "#00FFA3", label: "Deposit" };
      case "withdrawal":       return { icon: ArrowUpRight,   color: "#FF6B6B", label: "Withdrawal" };
      case "invest":           return { icon: TrendingUp,     color: "#00C2FF", label: "Invested" };
      case "earn":             return { icon: ArrowDownLeft,  color: "#00FFA3", label: "Earnings" };
      case "checkin":          return { icon: Gift,           color: "#FFD166", label: "Check-in" };
      case "refund":           return { icon: RefreshCw,      color: "#7B61FF", label: "Refund" };
      case "referral":         return { icon: Gift,           color: "#00C2FF", label: "Referral bonus" };
      case "referral_deposit": return { icon: Gift,           color: "#00C2FF", label: "Referral deposit bonus" };
      case "referral_claim":   return { icon: Gift,           color: "#00FFA3", label: "Referral claimed" };
      case "transfer_out":     return { icon: SendHorizonal,  color: "#FF6B6B", label: "Transfer sent" };
      case "transfer_in":      return { icon: SendHorizonal,  color: "#00FFA3", label: "Transfer received" };
      default:                 return { icon: AlertCircle,    color: "#999",    label: type };
    }
  };

  return (
    <UserLayout>
      <div className="flex-1 bg-background">
        {/* Header */}
        <div className="px-5 pt-10 pb-6">
          <h1 className="text-2xl font-black tracking-tight">
            <span className="grad-text">Wallet</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Your funds &amp; transaction history</p>
        </div>

        {/* Balance card */}
        {loadingWallet ? (
          <div className="mx-5 h-44 rounded-3xl shimmer mb-5" />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-5 rounded-3xl p-6 mb-5 relative overflow-hidden"
            style={{ background: 'linear-gradient(135deg, #00C2FF22, #7B61FF22)', border: '1px solid rgba(0,194,255,0.25)', boxShadow: '0 8px 32px rgba(0,194,255,0.12)' }}
          >
            <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full opacity-20 blur-2xl" style={{ background: '#00C2FF' }} />
            <div className="absolute -bottom-8 -left-8 w-32 h-32 rounded-full opacity-20 blur-2xl" style={{ background: '#7B61FF' }} />

            <div className="relative z-10">
              <p className="text-xs text-muted-foreground font-medium mb-1">Available Balance</p>
              <h2 className="text-4xl font-black tracking-tight mb-1" data-testid="text-wallet-balance">
                <span className="grad-text">{formatUSD(wallet?.balance || 0)}</span>
              </h2>
              <p className="text-xs text-muted-foreground mb-6">USDT · Available for investment or withdrawal</p>

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10">
                <div>
                  <p className="text-[10px] text-muted-foreground mb-0.5">Total Deposited</p>
                  <p className="font-bold text-sm" style={{ color: '#00FFA3' }}>{formatUSD(wallet?.totalDeposited || 0)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground mb-0.5">Total Withdrawn</p>
                  <p className="font-bold text-sm" style={{ color: '#FF6B6B' }}>{formatUSD(wallet?.totalWithdrawn || 0)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground mb-0.5">Active Investments</p>
                  <p className="font-bold text-sm" style={{ color: '#00C2FF' }}>{formatUSD(activeInvested)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground mb-0.5">Total Earned</p>
                  <p className="font-bold text-sm" style={{ color: '#7B61FF' }}>{formatUSD(summary?.totalEarned || 0)}</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Quick actions — 3 buttons including Transfer */}
        <div className="grid grid-cols-3 gap-3 mx-5 mb-6">
          <Link href="/deposit">
            <motion.div
              whileTap={{ scale: 0.97 }}
              className="rounded-2xl p-4 flex flex-col items-center gap-2 cursor-pointer transition-all"
              style={{ background: 'rgba(0,255,163,0.08)', border: '1px solid rgba(0,255,163,0.2)' }}
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(0,255,163,0.15)' }}>
                <ArrowDownLeft className="w-5 h-5" style={{ color: '#00FFA3' }} />
              </div>
              <p className="font-bold text-sm">Deposit</p>
            </motion.div>
          </Link>
          <Link href="/transfer">
            <motion.div
              whileTap={{ scale: 0.97 }}
              className="rounded-2xl p-4 flex flex-col items-center gap-2 cursor-pointer transition-all"
              style={{ background: 'rgba(123,97,255,0.08)', border: '1px solid rgba(123,97,255,0.2)' }}
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(123,97,255,0.15)' }}>
                <SendHorizonal className="w-5 h-5" style={{ color: '#7B61FF' }} />
              </div>
              <p className="font-bold text-sm">Transfer</p>
            </motion.div>
          </Link>
          <Link href="/withdraw">
            <motion.div
              whileTap={{ scale: 0.97 }}
              className="rounded-2xl p-4 flex flex-col items-center gap-2 cursor-pointer transition-all"
              style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.2)' }}
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,107,107,0.15)' }}>
                <ArrowUpRight className="w-5 h-5" style={{ color: '#FF6B6B' }} />
              </div>
              <p className="font-bold text-sm">Withdraw</p>
            </motion.div>
          </Link>
        </div>

        {/* Transaction history */}
        <div className="px-5 pb-8">
          <h3 className="font-black text-base mb-3">Transaction History</h3>

          {loadingTx ? (
            <div className="space-y-2">
              {[1, 2, 3, 4].map(i => <div key={i} className="h-16 rounded-2xl shimmer" />)}
            </div>
          ) : !transactions || transactions.length === 0 ? (
            <div className="text-center py-10 rounded-2xl"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.1)' }}>
              <p className="text-sm text-muted-foreground">No transactions yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx, i) => {
                const meta = getTxMeta(tx.type, tx.amount);
                const isPositive = tx.amount > 0;
                return (
                  <motion.div
                    key={tx.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-center gap-3 p-3 rounded-2xl"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
                    data-testid={`tx-${tx.id}`}
                  >
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: `${meta.color}18` }}>
                      <meta.icon className="w-5 h-5" style={{ color: meta.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground">{meta.label}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(tx.createdAt).toLocaleDateString()} · {new Date(tx.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-black" style={{ color: isPositive ? '#00FFA3' : '#FF6B6B' }}>
                        {isPositive ? "+" : ""}{formatUSD(tx.amount)}
                      </p>
                      {tx.balanceAfter !== undefined && (
                        <p className="text-[9px] text-muted-foreground">Bal: {formatUSD(tx.balanceAfter)}</p>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </UserLayout>
  );
}
