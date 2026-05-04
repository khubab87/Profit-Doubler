import { Link, useLocation } from "wouter";
import { Home, BarChart2, Wallet, Users, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

const NAV_ITEMS = [
  { href: "/dashboard", icon: Home, label: "Home", color: "#00C2FF" },
  { href: "/plans", icon: BarChart2, label: "Invest", color: "#7B61FF" },
  { href: "/wallet", icon: Wallet, label: "Wallet", color: "#00FFA3" },
  { href: "/referral", icon: Users, label: "Refer", color: "#FFD166" },
  { href: "/profile", icon: User, label: "Account", color: "#FF6B6B" },
];

export function UserLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col max-w-md mx-auto w-full relative pb-20">
      <main className="flex-1 flex flex-col w-full overflow-y-auto">{children}</main>

      {/* Premium bottom nav */}
      <nav
        className="fixed bottom-0 w-full max-w-md mx-auto z-50"
        style={{
          background: "rgba(11,15,26,0.97)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          borderTop: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div className="flex items-center justify-around h-16 px-2">
          {NAV_ITEMS.map((item) => {
            const isActive =
              location === item.href ||
              (item.href !== "/dashboard" && location.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-center justify-center flex-1 h-full gap-1 relative"
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                {/* Active top indicator */}
                {isActive && (
                  <motion.span
                    layoutId="nav-indicator"
                    className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-10 rounded-full"
                    style={{ background: `linear-gradient(90deg, ${item.color}, #7B61FF)` }}
                    transition={{ type: "spring", stiffness: 400, damping: 35 }}
                  />
                )}

                {/* Icon with glow when active */}
                <motion.div
                  whileTap={{ scale: 0.82 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  className="relative flex items-center justify-center w-8 h-8 rounded-xl transition-all"
                  style={isActive ? {
                    background: `${item.color}18`,
                  } : undefined}
                >
                  {isActive && (
                    <span
                      className="absolute inset-0 rounded-xl opacity-30 blur-md"
                      style={{ background: item.color }}
                    />
                  )}
                  <item.icon
                    className={cn("w-5 h-5 relative z-10 transition-all duration-200")}
                    style={isActive ? {
                      color: item.color,
                      filter: `drop-shadow(0 0 8px ${item.color}99)`,
                    } : {
                      color: "rgba(255,255,255,0.38)",
                    }}
                    strokeWidth={isActive ? 2.5 : 1.8}
                  />
                </motion.div>

                <span
                  className={cn(
                    "text-[9px] font-semibold tracking-wide transition-all duration-200",
                    isActive ? "font-bold" : "text-muted-foreground",
                  )}
                  style={isActive ? { color: item.color } : undefined}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
        <div className="pb-safe" />
      </nav>
    </div>
  );
}
