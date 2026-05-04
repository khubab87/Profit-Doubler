import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { Loader2 } from "lucide-react";
import { ErrorBoundary } from "@/components/ErrorBoundary";

import Home from "@/pages/Home";
import SignIn from "@/pages/SignIn";
import SignUp from "@/pages/SignUp";
import Dashboard from "@/pages/Dashboard";
import Plans from "@/pages/Plans";
import Investments from "@/pages/Investments";
import Wallet from "@/pages/Wallet";
import Deposit from "@/pages/Deposit";
import Withdraw from "@/pages/Withdraw";
import Checkin from "@/pages/Checkin";
import Support from "@/pages/Support";
import Profile from "@/pages/Profile";
import Settings from "@/pages/Settings";
import Referral from "@/pages/Referral";
import Notifications from "@/pages/Notifications";
import KYC from "@/pages/KYC";
import Transfer from "@/pages/Transfer";
import News from "@/pages/News";
import NewsDetail from "@/pages/NewsDetail";

import AdminLogin from "@/pages/admin/AdminLogin";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminUsers from "@/pages/admin/AdminUsers";
import AdminDeposits from "@/pages/admin/AdminDeposits";
import AdminWithdrawals from "@/pages/admin/AdminWithdrawals";
import AdminPlans from "@/pages/admin/AdminPlans";
import AdminPaymentMethods from "@/pages/admin/AdminPaymentMethods";
import AdminWithdrawalNetworks from "@/pages/admin/AdminWithdrawalNetworks";
import AdminPromotions from "@/pages/admin/AdminPromotions";
import AdminTickets from "@/pages/admin/AdminTickets";
import AdminSettings from "@/pages/admin/AdminSettings";
import AdminKYC from "@/pages/admin/AdminKYC";
import AdminPopups from "@/pages/admin/AdminPopups";
import AdminNews from "@/pages/admin/AdminNews";
import { WelcomePopup } from "@/components/WelcomePopup";
import { PromoPopup } from "@/components/PromoPopup";

import { useGetAdminSession } from "@workspace/api-client-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function HomeRedirect() {
  const { isSignedIn, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (isSignedIn) return <Redirect to="/dashboard" />;
  return <Home />;
}

function ProtectedRoute({ component: Component, ...rest }: any) {
  return (
    <Route {...rest}>
      {() => {
        const { isSignedIn, isLoading } = useAuth();
        if (isLoading) {
          return (
            <div className="flex items-center justify-center min-h-screen">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          );
        }
        if (!isSignedIn) return <Redirect to="/sign-in" />;
        return (
          <ErrorBoundary>
            <Component />
          </ErrorBoundary>
        );
      }}
    </Route>
  );
}

function AdminRoute({ component: Component, ...rest }: any) {
  return (
    <Route {...rest}>
      {() => {
        const { data: session, isLoading } = useGetAdminSession();
        if (isLoading) {
          return (
            <div className="flex items-center justify-center min-h-screen">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          );
        }
        if (!session?.authenticated) {
          return <Redirect to="/admin/login" />;
        }
        return <Component />;
      }}
    </Route>
  );
}

function AppRoutes() {
  return (
    <Switch>
      {/* Public/Auth Routes */}
      <Route path="/" component={HomeRedirect} />
      <Route path="/sign-in/*?" component={SignIn} />
      <Route path="/sign-up/*?" component={SignUp} />

      {/* User Protected Routes */}
      <ProtectedRoute path="/dashboard" component={Dashboard} />
      <ProtectedRoute path="/plans" component={Plans} />
      <ProtectedRoute path="/investments" component={Investments} />
      <ProtectedRoute path="/wallet" component={Wallet} />
      <ProtectedRoute path="/deposit" component={Deposit} />
      <ProtectedRoute path="/withdraw" component={Withdraw} />
      <ProtectedRoute path="/checkin" component={Checkin} />
      <ProtectedRoute path="/support" component={Support} />
      <ProtectedRoute path="/profile" component={Profile} />
      <ProtectedRoute path="/settings" component={Settings} />
      <ProtectedRoute path="/referral" component={Referral} />
      <ProtectedRoute path="/notifications" component={Notifications} />
      <ProtectedRoute path="/kyc" component={KYC} />
      <ProtectedRoute path="/transfer" component={Transfer} />
      <ProtectedRoute path="/news" component={News} />
      <Route path="/news/:id">
        {(params) => {
          const { isSignedIn, isLoading } = useAuth();
          if (isLoading) return <div className="flex items-center justify-center min-h-screen"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
          if (!isSignedIn) return <Redirect to="/sign-in" />;
          return <ErrorBoundary><NewsDetail id={params.id!} /></ErrorBoundary>;
        }}
      </Route>

      {/* Admin Routes */}
      <Route path="/admin/login" component={AdminLogin} />
      <AdminRoute path="/admin" component={AdminDashboard} />
      <AdminRoute path="/admin/users" component={AdminUsers} />
      <AdminRoute path="/admin/deposits" component={AdminDeposits} />
      <AdminRoute path="/admin/withdrawals" component={AdminWithdrawals} />
      <AdminRoute path="/admin/plans" component={AdminPlans} />
      <AdminRoute path="/admin/payment-methods" component={AdminPaymentMethods} />
      <AdminRoute path="/admin/withdrawal-networks" component={AdminWithdrawalNetworks} />
      <AdminRoute path="/admin/promotions" component={AdminPromotions} />
      <AdminRoute path="/admin/tickets" component={AdminTickets} />
      <AdminRoute path="/admin/settings" component={AdminSettings} />
      <AdminRoute path="/admin/kyc" component={AdminKYC} />
      <AdminRoute path="/admin/popups" component={AdminPopups} />
      <AdminRoute path="/admin/news" component={AdminNews} />

      {/* 404 */}
      <Route>
        <div className="flex flex-col items-center justify-center min-h-screen">
          <h1 className="text-2xl font-bold">404 - Not Found</h1>
        </div>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <AppRoutes />
            <WelcomePopup />
            <PromoPopup />
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </WouterRouter>
  );
}

export default App;
