import { createContext, useContext, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

interface UserProfile {
  id: string;
  displayId: string;
  referralCode: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
  balance: number;
  totalInvested: number;
  totalEarned: number;
  totalDeposited: number;
  totalWithdrawn: number;
  hasWithdrawalPassword: boolean;
  twoFaEnabled: boolean;
  hasSeenWelcome: boolean;
  joinedAt: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isSignedIn: boolean;
  refresh: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function fetchMe(): Promise<UserProfile | null> {
  const res = await fetch(`${BASE}/api/me`, { credentials: "include" });
  if (res.status === 401) return null;
  if (!res.ok) return null;
  return res.json();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery<UserProfile | null>({
    queryKey: ["auth-me"],
    queryFn: fetchMe,
    staleTime: 30_000,
    retry: false,
  });

  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["auth-me"] });
    queryClient.invalidateQueries({ queryKey: ["/me"] });
  }, [queryClient]);

  const signOut = useCallback(async () => {
    await fetch(`${BASE}/api/auth/logout`, { method: "POST", credentials: "include" });
    queryClient.clear();
    window.location.href = `${BASE}/sign-in`;
  }, [queryClient]);

  const value: AuthContextValue = {
    user: user ?? null,
    isLoading,
    isSignedIn: !!user,
    refresh,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
