import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminListUsers,
  useAdminUpdateUser,
  useAdminResetUserPassword,
  getAdminListUsersQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { formatUSD } from "@/lib/format";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2, Edit, ShieldAlert, ShieldCheck, Clock, ShieldX, ShieldOff,
  Eye, EyeOff, RefreshCw, Copy, User, Phone, Mail,
  Wallet, KeyRound, Search, X,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";

function KycBadge({ status }: { status?: string | null }) {
  switch (status) {
    case "approved":
      return <Badge className="gap-1 bg-emerald-500/15 text-emerald-400 border-emerald-500/30"><ShieldCheck className="w-3 h-3" />Verified</Badge>;
    case "pending":
      return <Badge className="gap-1 bg-amber-500/15 text-amber-400 border-amber-500/30"><Clock className="w-3 h-3" />Pending</Badge>;
    case "rejected":
      return <Badge className="gap-1 bg-red-500/15 text-red-400 border-red-500/30"><ShieldX className="w-3 h-3" />Rejected</Badge>;
    default:
      return <Badge variant="outline" className="gap-1 text-muted-foreground"><ShieldOff className="w-3 h-3" />None</Badge>;
  }
}

function InfoRow({ label, value, copyable }: { label: string; value?: string | null; copyable?: boolean }) {
  const { toast } = useToast();
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-medium font-mono">{value || "—"}</span>
        {copyable && value && (
          <button
            onClick={() => { navigator.clipboard.writeText(value); toast({ title: "Copied!" }); }}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function generatePassword(length = 14): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

type Tab = "info" | "edit" | "password" | "actions";

export default function AdminUsers() {
  const { data: users = [], isLoading } = useAdminListUsers();
  const update = useAdminUpdateUser();
  const resetPw = useAdminResetUserPassword();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("info");

  const [editUsername, setEditUsername] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [balanceDelta, setBalanceDelta] = useState("");
  const [note, setNote] = useState("");

  const [isSuspended, setIsSuspended] = useState(false);
  const [withdrawalsLocked, setWithdrawalsLocked] = useState(false);
  const [transfersLocked, setTransfersLocked] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayId.includes(q) ||
      (u.username ?? "").toLowerCase().includes(q) ||
      (u.phone ?? "").includes(q)
    );
  });

  const openSheet = (user: any) => {
    setSelectedUser(user);
    setActiveTab("info");
    setEditUsername(user.username ?? "");
    setEditEmail(user.email ?? "");
    setEditPhone(user.phone ?? "");
    setBalanceDelta("");
    setNote("");
    setNewPassword("");
    setShowPassword(false);
    setIsSuspended(user.status === "suspended");
    setWithdrawalsLocked(user.withdrawalsLocked ?? false);
    setTransfersLocked(user.transfersLocked ?? false);
    setSheetOpen(true);
  };

  const handleProfileEdit = () => {
    if (!selectedUser) return;
    update.mutate({
      id: selectedUser.id,
      data: {
        username: editUsername,
        email: editEmail,
        phone: editPhone,
        balanceDelta: balanceDelta ? parseFloat(balanceDelta) : undefined,
        note: note || undefined,
      },
    }, {
      onSuccess: (data) => {
        toast({ title: "Profile updated successfully" });
        setSelectedUser(data);
        setBalanceDelta("");
        setNote("");
        queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
      },
      onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" }),
    });
  };

  const handleActions = () => {
    if (!selectedUser) return;
    update.mutate({
      id: selectedUser.id,
      data: {
        status: isSuspended ? "suspended" : "active",
        withdrawalsLocked,
        transfersLocked,
      },
    }, {
      onSuccess: (data) => {
        toast({ title: "Account restrictions updated" });
        setSelectedUser(data);
        queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
      },
      onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" }),
    });
  };

  const handlePasswordReset = () => {
    if (!selectedUser || !newPassword.trim()) return;
    if (newPassword.length < 8) {
      toast({ title: "Password too short", description: "Minimum 8 characters required.", variant: "destructive" });
      return;
    }
    resetPw.mutate({
      id: selectedUser.id,
      data: { newPassword: newPassword.trim() },
    }, {
      onSuccess: () => {
        toast({ title: "Password reset successfully", description: "The user's login password has been updated." });
        setNewPassword("");
        setShowPassword(false);
      },
      onError: (err: any) => toast({ title: "Reset failed", description: err.message, variant: "destructive" }),
    });
  };

  const tabClass = (tab: Tab) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer border ${
      activeTab === tab
        ? "bg-primary text-primary-foreground border-primary"
        : "text-muted-foreground hover:text-foreground hover:bg-muted border-transparent"
    }`;

  return (
    <AdminLayout>
      <div className="p-8 space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
          <p className="text-muted-foreground mt-1">{users.length} registered users</p>
        </header>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search by email, username, ID or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-8"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Account ID</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>KYC</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Invested</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div className="font-medium">
                          {user.username || [user.firstName, user.lastName].filter(Boolean).join(" ") || "—"}
                        </div>
                        <div className="text-xs text-muted-foreground">{user.email}</div>
                        {user.phone && <div className="text-xs text-muted-foreground">{user.phone}</div>}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">{user.displayId}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge variant={user.status === "active" ? "default" : "destructive"}>{user.status}</Badge>
                          {user.withdrawalsLocked && (
                            <Badge variant="outline" className="text-amber-500 border-amber-500/30 text-[10px]">W. locked</Badge>
                          )}
                          {user.transfersLocked && (
                            <Badge variant="outline" className="text-amber-500 border-amber-500/30 text-[10px]">T. locked</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell><KycBadge status={user.kycStatus} /></TableCell>
                      <TableCell className="font-bold">{formatUSD(user.balance)}</TableCell>
                      <TableCell>{formatUSD(user.totalInvested)}</TableCell>
                      <TableCell className="text-sm">{new Date(user.joinedAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openSheet(user)}>
                          <Edit className="w-4 h-4 mr-2" /> Manage
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        {search ? "No users match your search" : "No users registered yet"}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* ── User Management Sheet ── */}
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent className="overflow-y-auto w-[420px] sm:w-[560px] flex flex-col gap-0 p-0">
            {selectedUser && (
              <>
                <div className="p-6 pb-4 border-b border-border">
                  <SheetHeader>
                    <SheetTitle className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <User className="w-5 h-5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate">{selectedUser.username || selectedUser.email}</div>
                        <SheetDescription className="text-xs mt-0 font-mono">#{selectedUser.displayId}</SheetDescription>
                      </div>
                    </SheetTitle>
                  </SheetHeader>
                  <div className="flex gap-1 mt-4 flex-wrap">
                    {(["info", "edit", "password", "actions"] as Tab[]).map((tab) => (
                      <button key={tab} className={tabClass(tab)} onClick={() => setActiveTab(tab)}>
                        {tab === "info" ? "Overview" : tab === "edit" ? "Edit Profile" : tab === "password" ? "Password" : "Restrictions"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">

                  {/* ── OVERVIEW ── */}
                  {activeTab === "info" && (
                    <div className="space-y-5">
                      <section>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Identity</p>
                        <div className="bg-muted/40 rounded-xl px-4 py-1">
                          <InfoRow label="Account ID" value={selectedUser.displayId} copyable />
                          <InfoRow label="Clerk ID" value={selectedUser.id} copyable />
                          <InfoRow label="Username" value={selectedUser.username} />
                          <InfoRow label="Email" value={selectedUser.email} copyable />
                          <InfoRow label="Phone" value={selectedUser.phone} />
                          <InfoRow
                            label="Full Name"
                            value={[selectedUser.firstName, selectedUser.lastName].filter(Boolean).join(" ") || null}
                          />
                        </div>
                      </section>

                      <section>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Financials</p>
                        <div className="grid grid-cols-2 gap-3">
                          {[
                            { label: "Balance", value: formatUSD(selectedUser.balance), color: "text-emerald-500" },
                            { label: "Total Invested", value: formatUSD(selectedUser.totalInvested), color: "" },
                            { label: "Total Earned", value: formatUSD(selectedUser.totalEarned), color: "text-blue-500" },
                            { label: "Total Deposited", value: formatUSD(selectedUser.totalDeposited), color: "" },
                            { label: "Total Withdrawn", value: formatUSD(selectedUser.totalWithdrawn), color: "" },
                            { label: "Referral Balance", value: formatUSD(selectedUser.referralBalance), color: "text-violet-500" },
                          ].map(({ label, value, color }) => (
                            <div key={label} className="bg-muted/40 rounded-xl p-3">
                              <p className="text-[10px] text-muted-foreground mb-1">{label}</p>
                              <p className={`text-sm font-bold ${color}`}>{value}</p>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Referral & KYC</p>
                        <div className="bg-muted/40 rounded-xl px-4 py-1">
                          <InfoRow label="Referral Code" value={selectedUser.referralCode} copyable />
                          <InfoRow label="Referred By" value={selectedUser.referredBy || "None"} />
                          <div className="flex items-center justify-between py-2 border-b border-border/40">
                            <span className="text-xs text-muted-foreground">KYC Status</span>
                            <KycBadge status={selectedUser.kycStatus} />
                          </div>
                          <div className="flex items-center justify-between py-2">
                            <span className="text-xs text-muted-foreground">Account Status</span>
                            <Badge variant={selectedUser.status === "active" ? "default" : "destructive"}>
                              {selectedUser.status}
                            </Badge>
                          </div>
                        </div>
                      </section>

                      <section>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Restrictions</p>
                        <div className="bg-muted/40 rounded-xl px-4 py-1">
                          <div className="flex items-center justify-between py-2 border-b border-border/40">
                            <span className="text-xs text-muted-foreground">Withdrawals</span>
                            <Badge variant={selectedUser.withdrawalsLocked ? "destructive" : "outline"}>
                              {selectedUser.withdrawalsLocked ? "Locked" : "Open"}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between py-2">
                            <span className="text-xs text-muted-foreground">Transfers</span>
                            <Badge variant={selectedUser.transfersLocked ? "destructive" : "outline"}>
                              {selectedUser.transfersLocked ? "Locked" : "Open"}
                            </Badge>
                          </div>
                        </div>
                      </section>

                      <p className="text-xs text-muted-foreground text-center">
                        Joined {new Date(selectedUser.joinedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                      </p>
                    </div>
                  )}

                  {/* ── EDIT PROFILE ── */}
                  {activeTab === "edit" && (
                    <div className="space-y-5">
                      <section className="space-y-4">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Profile Information</p>
                        <div className="space-y-2">
                          <Label className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" />Username</Label>
                          <Input placeholder="Enter username" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />Email address</Label>
                          <Input type="email" placeholder="Enter email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" />Phone number</Label>
                          <Input placeholder="+1 555 000 0000" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                        </div>
                      </section>

                      <Separator />

                      <section className="space-y-4">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                          <Wallet className="w-3.5 h-3.5" /> Balance Adjustment
                        </p>
                        <div className="space-y-2">
                          <Label>Delta (USD)</Label>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="e.g. 50 to add, -50 to subtract"
                            value={balanceDelta}
                            onChange={(e) => setBalanceDelta(e.target.value)}
                          />
                          <p className="text-xs text-muted-foreground">Current balance: <strong>{formatUSD(selectedUser.balance)}</strong></p>
                        </div>
                        <div className="space-y-2">
                          <Label>Admin Note</Label>
                          <Textarea
                            placeholder="Reason for this change..."
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            className="min-h-[80px]"
                          />
                        </div>
                      </section>

                      <Button onClick={handleProfileEdit} disabled={update.isPending} className="w-full">
                        {update.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Save Changes
                      </Button>
                    </div>
                  )}

                  {/* ── PASSWORD ── */}
                  {activeTab === "password" && (
                    <div className="space-y-5">
                      <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 flex gap-3">
                        <KeyRound className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-semibold text-amber-600">Secure Password Reset</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Sets a new login password via Clerk. Passwords are never stored in plain text — Clerk handles secure hashing.
                            The user's password is never visible to admins.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <Label className="flex items-center gap-1.5"><KeyRound className="w-3.5 h-3.5" />New Password</Label>
                        <div className="relative flex items-center">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="Min 8 characters"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="pr-20"
                          />
                          <div className="absolute right-1 flex gap-0.5">
                            <button
                              type="button"
                              onClick={() => setShowPassword(v => !v)}
                              className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              title="Generate random password"
                              onClick={() => { const pw = generatePassword(); setNewPassword(pw); setShowPassword(true); }}
                              className="p-2 text-muted-foreground hover:text-primary transition-colors"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        {newPassword.length > 0 && (
                          <div className="flex items-center justify-between text-xs">
                            <span className={`font-medium ${newPassword.length >= 8 ? "text-emerald-500" : "text-destructive"}`}>
                              {newPassword.length} chars {newPassword.length >= 8 ? "✓" : "(need 8+)"}
                            </span>
                            <button
                              onClick={() => { navigator.clipboard.writeText(newPassword); toast({ title: "Password copied!" }); }}
                              className="flex items-center gap-1 text-primary hover:underline"
                            >
                              <Copy className="w-3 h-3" /> Copy to clipboard
                            </button>
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Tip: Click the <RefreshCw className="w-3 h-3 inline" /> icon to auto-generate a secure random password, then copy it to share with the user.
                        </p>
                      </div>

                      <Button
                        onClick={handlePasswordReset}
                        disabled={resetPw.isPending || newPassword.length < 8}
                        className="w-full"
                        variant="destructive"
                      >
                        {resetPw.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Reset Password
                      </Button>
                    </div>
                  )}

                  {/* ── RESTRICTIONS ── */}
                  {activeTab === "actions" && (
                    <div className="space-y-5">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-destructive" /> Account Restrictions
                      </p>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-4 rounded-xl border border-destructive/20 bg-destructive/5">
                          <div>
                            <p className="text-sm font-semibold text-destructive">Suspend Account</p>
                            <p className="text-xs text-muted-foreground mt-0.5">User cannot sign in or perform any transactions.</p>
                          </div>
                          <Switch checked={isSuspended} onCheckedChange={setIsSuspended} />
                        </div>

                        <div className="flex items-center justify-between p-4 rounded-xl border border-amber-500/20 bg-amber-500/5">
                          <div>
                            <p className="text-sm font-semibold text-amber-600">Lock Withdrawals</p>
                            <p className="text-xs text-muted-foreground mt-0.5">User cannot request any payouts.</p>
                          </div>
                          <Switch checked={withdrawalsLocked} onCheckedChange={setWithdrawalsLocked} />
                        </div>

                        <div className="flex items-center justify-between p-4 rounded-xl border border-amber-500/20 bg-amber-500/5">
                          <div>
                            <p className="text-sm font-semibold text-amber-600">Lock Transfers</p>
                            <p className="text-xs text-muted-foreground mt-0.5">User cannot send funds to other users.</p>
                          </div>
                          <Switch checked={transfersLocked} onCheckedChange={setTransfersLocked} />
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-muted/40 text-xs space-y-1.5">
                        <p className="font-semibold text-muted-foreground">Current state</p>
                        <p>Account: <span className={selectedUser.status === "active" ? "text-emerald-500 font-medium" : "text-destructive font-medium"}>{selectedUser.status}</span></p>
                        <p>Withdrawals: <span className={selectedUser.withdrawalsLocked ? "text-amber-500 font-medium" : "text-emerald-500 font-medium"}>{selectedUser.withdrawalsLocked ? "Locked" : "Open"}</span></p>
                        <p>Transfers: <span className={selectedUser.transfersLocked ? "text-amber-500 font-medium" : "text-emerald-500 font-medium"}>{selectedUser.transfersLocked ? "Locked" : "Open"}</span></p>
                      </div>

                      <Button onClick={handleActions} disabled={update.isPending} className="w-full">
                        {update.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Apply Restrictions
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>
      </div>
    </AdminLayout>
  );
}
