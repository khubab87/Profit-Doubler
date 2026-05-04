import { AdminLayout } from "@/components/layout/AdminLayout";
import { useGetAdminStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatUSD } from "@/lib/format";
import { Users, Wallet, ArrowDownToLine, ArrowUpFromLine, Ticket, TrendingUp, Loader2 } from "lucide-react";

export default function AdminDashboard() {
  const { data: stats, isLoading } = useGetAdminStats();

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex-1 flex items-center justify-center min-h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-8 space-y-8">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
          <p className="text-muted-foreground mt-1">Platform statistics and metrics</p>
        </header>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Users"
            value={stats?.totalUsers?.toString() || "0"}
            icon={Users}
          />
          <StatCard
            title="Total Balance"
            value={formatUSD(stats?.totalBalance || 0)}
            icon={Wallet}
          />
          <StatCard
            title="Total Invested"
            value={formatUSD(stats?.totalInvested || 0)}
            icon={TrendingUp}
          />
          <StatCard
            title="Active Investments"
            value={stats?.activeInvestments?.toString() || "0"}
            icon={TrendingUp}
          />
          <StatCard
            title="Total Deposits"
            value={formatUSD(stats?.totalDeposits || 0)}
            icon={ArrowDownToLine}
          />
          <StatCard
            title="Total Withdrawals"
            value={formatUSD(stats?.totalWithdrawals || 0)}
            icon={ArrowUpFromLine}
          />
          <StatCard
            title="Pending Deposits"
            value={stats?.pendingDeposits?.toString() || "0"}
            icon={ArrowDownToLine}
            highlight={stats?.pendingDeposits ? true : false}
          />
          <StatCard
            title="Pending Withdrawals"
            value={stats?.pendingWithdrawals?.toString() || "0"}
            icon={ArrowUpFromLine}
            highlight={stats?.pendingWithdrawals ? true : false}
          />
          <StatCard
            title="Open Tickets"
            value={stats?.openTickets?.toString() || "0"}
            icon={Ticket}
            highlight={stats?.openTickets ? true : false}
          />
        </div>
      </div>
    </AdminLayout>
  );
}

function StatCard({ title, value, icon: Icon, highlight }: { title: string, value: string, icon: any, highlight?: boolean }) {
  return (
    <Card className={highlight ? "border-amber-500/50 bg-amber-500/5" : ""}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">
          {title}
        </CardTitle>
        <Icon className={`w-4 h-4 ${highlight ? "text-amber-500" : "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold ${highlight ? "text-amber-600 dark:text-amber-500" : ""}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
