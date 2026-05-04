import { UserLayout } from "@/components/layout/UserLayout";
import { useGetCheckinStatus, useClaimCheckin, getGetCheckinStatusQueryKey, getGetMeQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { formatUSD } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CalendarDays, Gift, Trophy, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export default function Checkin() {
  const { data: status, isLoading } = useGetCheckinStatus();
  const claim = useClaimCheckin();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    if (!status?.nextResetAt || status.canClaim) {
      setTimeLeft("");
      return;
    }

    const updateTimer = () => {
      const now = new Date().getTime();
      const resetTime = new Date(status.nextResetAt).getTime();
      const diff = resetTime - now;

      if (diff <= 0) {
        setTimeLeft("Ready to claim!");
        // Optional: Invalidate query to refresh status
        return;
      }

      const h = Math.floor(diff / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);
      setTimeLeft(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [status?.nextResetAt, status?.canClaim]);

  const handleClaim = () => {
    claim.mutate(undefined, {
      onSuccess: (res) => {
        toast({
          title: "Claimed Successfully",
          description: `You received ${formatUSD(res.claimed)} for checking in!`,
        });
        queryClient.invalidateQueries({ queryKey: getGetCheckinStatusQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Claim Failed",
          description: err.message || "Failed to claim check-in bonus",
          variant: "destructive",
        });
      },
    });
  };

  return (
    <UserLayout>
      <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-background">
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Daily Check-in</h1>
          <p className="text-muted-foreground text-sm mt-1">Claim your daily bonus reward</p>
        </header>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Card className="border-primary/10 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                <Gift className="w-32 h-32 text-primary" />
              </div>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-primary" />
                  Today's Reward
                </CardTitle>
                <CardDescription>Return every day to keep your streak active.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50 border border-border/50">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground">Reward Amount</p>
                    <p className="text-3xl font-bold text-foreground">
                      {status?.dailyAmount ? formatUSD(status.dailyAmount) : "$0.00"}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="text-sm font-medium text-muted-foreground flex items-center gap-1 justify-end">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      Current Streak
                    </p>
                    <p className="text-2xl font-bold text-foreground">
                      {status?.currentStreak || 0} <span className="text-sm text-muted-foreground font-normal">days</span>
                    </p>
                  </div>
                </div>

                <div className="pt-2">
                  <Button
                    size="lg"
                    className="w-full text-lg h-14"
                    disabled={!status?.canClaim || claim.isPending}
                    onClick={handleClaim}
                    data-testid="button-claim-checkin"
                  >
                    {claim.isPending ? (
                      <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    ) : null}
                    {status?.canClaim ? "Claim Reward" : "Already Claimed"}
                  </Button>
                  
                  {!status?.canClaim && timeLeft && (
                    <p className="text-center text-sm font-medium text-muted-foreground mt-4">
                      Next reward available in: <span className="text-foreground tabular-nums">{timeLeft}</span>
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </UserLayout>
  );
}
