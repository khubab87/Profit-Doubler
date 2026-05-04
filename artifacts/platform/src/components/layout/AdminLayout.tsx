import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, ArrowDownToLine, ArrowUpFromLine, ListTodo, CreditCard, Megaphone, Ticket, Settings, LogOut, ShieldCheck, Network, MessageSquare, Newspaper } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminLogout, getGetAdminSessionQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const ADMIN_NAV = [
  { href: "/admin", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/admin/users", icon: Users, label: "Users" },
  { href: "/admin/deposits", icon: ArrowDownToLine, label: "Deposits" },
  { href: "/admin/withdrawals", icon: ArrowUpFromLine, label: "Withdrawals" },
  { href: "/admin/plans", icon: ListTodo, label: "Plans" },
  { href: "/admin/payment-methods", icon: CreditCard, label: "Deposit Channels" },
  { href: "/admin/withdrawal-networks", icon: Network, label: "Withdrawal Networks" },
  { href: "/admin/news", icon: Newspaper, label: "News" },
  { href: "/admin/promotions", icon: Megaphone, label: "Promotions" },
  { href: "/admin/popups", icon: MessageSquare, label: "Popups" },
  { href: "/admin/tickets", icon: Ticket, label: "Support Tickets" },
  { href: "/admin/kyc", icon: ShieldCheck, label: "KYC Verification" },
  { href: "/admin/settings", icon: Settings, label: "Settings" },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const logout = useAdminLogout();
  const queryClient = useQueryClient();

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() });
        setLocation("/admin/login");
      }
    });
  };

  return (
    <div className="min-h-screen bg-muted/40 flex w-full">
      <aside className="w-64 bg-card border-r hidden md:flex flex-col fixed inset-y-0">
        <div className="h-16 flex items-center px-6 border-b">
          <div className="font-bold text-xl text-primary flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-primary-foreground text-lg">IP</span>
            </div>
            InvestPro Admin
          </div>
        </div>
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {ADMIN_NAV.map((item) => {
            const isActive = location === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="p-4 border-t">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 w-full transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 md:pl-64 flex flex-col min-h-screen">
        {children}
      </main>
    </div>
  );
}
