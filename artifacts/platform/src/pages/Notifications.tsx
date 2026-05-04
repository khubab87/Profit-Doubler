import { UserLayout } from "@/components/layout/UserLayout";
import {
  useListNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, BellOff, CheckCheck, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const TYPE_META: Record<string, { icon: string; color: string }> = {
  deposit_approved:    { icon: "✅", color: "#00FFA3" },
  deposit_rejected:    { icon: "❌", color: "#FF6B6B" },
  investment_completed:{ icon: "🎉", color: "#FFD166" },
  profit_claimed:      { icon: "💰", color: "#00C2FF" },
  welcome:             { icon: "👋", color: "#7B61FF" },
};

export default function Notifications() {
  const { data: notifications, isLoading } = useListNotifications();
  const markAll = useMarkAllNotificationsRead();
  const markOne = useMarkNotificationRead();
  const queryClient = useQueryClient();

  const unreadCount = Array.isArray(notifications) ? notifications.filter((n) => !n.read).length : 0;

  function handleMarkAll() {
    markAll.mutate(undefined, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() }),
    });
  }

  function handleMarkOne(id: string) {
    markOne.mutate(id, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() }),
    });
  }

  return (
    <UserLayout>
      <div className="flex-1 bg-background">
        {/* Header */}
        <div className="px-5 pt-10 pb-5 flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-black tracking-tight">
              <span className="grad-text">Notifications</span>
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
            </p>
          </div>

          {unreadCount > 0 && (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={handleMarkAll}
              disabled={markAll.isPending}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-all"
              style={{ background: "rgba(0,194,255,0.1)", color: "#00C2FF", border: "1px solid rgba(0,194,255,0.2)" }}
            >
              {markAll.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5" />
              )}
              Mark all read
            </motion.button>
          )}
        </div>

        {isLoading ? (
          <div className="px-5 space-y-3 pb-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-2xl shimmer" />
            ))}
          </div>
        ) : !notifications?.length ? (
          <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center mb-5"
              style={{ background: "rgba(0,194,255,0.08)", border: "1px solid rgba(0,194,255,0.15)" }}
            >
              <BellOff className="w-9 h-9 text-muted-foreground" />
            </div>
            <h3 className="font-bold text-lg mb-1">No notifications yet</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              When your deposits are approved or investments complete, you'll see alerts here.
            </p>
          </div>
        ) : (
          <div className="px-4 pb-8 space-y-2">
            <AnimatePresence initial={false}>
              {notifications.map((notif, idx) => {
                const meta = TYPE_META[notif.type] ?? { icon: "🔔", color: "#00C2FF" };
                return (
                  <motion.button
                    key={notif.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.04 }}
                    onClick={() => !notif.read && handleMarkOne(notif.id)}
                    className="w-full text-left rounded-2xl p-4 flex items-start gap-3 transition-all"
                    style={{
                      background: notif.read
                        ? "rgba(255,255,255,0.03)"
                        : `${meta.color}12`,
                      border: notif.read
                        ? "1px solid rgba(255,255,255,0.06)"
                        : `1px solid ${meta.color}30`,
                    }}
                  >
                    {/* Icon */}
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 mt-0.5"
                      style={{
                        background: notif.read ? "rgba(255,255,255,0.05)" : `${meta.color}18`,
                        border: notif.read ? "1px solid rgba(255,255,255,0.08)" : `1px solid ${meta.color}30`,
                      }}
                    >
                      {meta.icon}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p
                          className="text-sm font-bold leading-tight"
                          style={!notif.read ? { color: meta.color } : undefined}
                        >
                          {notif.title}
                        </p>
                        {!notif.read && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0 mt-1"
                            style={{ background: meta.color }}
                          />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{notif.body}</p>
                      <p className="text-[10px] text-muted-foreground mt-1.5 opacity-60">
                        {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </UserLayout>
  );
}
