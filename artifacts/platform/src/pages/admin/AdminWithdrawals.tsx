import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminListWithdrawals,
  useAdminUpdateWithdrawal,
  getAdminListWithdrawalsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { formatUSD } from "@/lib/format";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, CheckCircle2, XCircle, Lock } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function AdminWithdrawals() {
  const [statusFilter, setStatusFilter] = useState("all");
  const { data: withdrawals, isLoading } = useAdminListWithdrawals({
    query: { queryKey: getAdminListWithdrawalsQueryKey() },
  });
  const update = useAdminUpdateWithdrawal();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selected, setSelected] = useState<any>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [adminNote, setAdminNote] = useState("");

  const filteredWithdrawals =
    withdrawals?.filter((d) =>
      statusFilter === "all" ? true : d.status === statusFilter,
    ) || [];

  const openReview = (withdrawal: any) => {
    setSelected(withdrawal);
    setAdminNote(withdrawal.adminNote || "");
    setSheetOpen(true);
  };

  const handleAction = (status: "approved" | "rejected") => {
    if (!selected) return;
    update.mutate(
      {
        id: selected.id,
        data: { status, adminNote: adminNote || undefined },
      },
      {
        onSuccess: () => {
          toast({ title: `Withdrawal ${status}` });
          setSheetOpen(false);
          queryClient.invalidateQueries({
            queryKey: getAdminListWithdrawalsQueryKey(),
          });
        },
        onError: (err: any) => {
          toast({
            title: "Update failed",
            description: err.message,
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <AdminLayout>
      <div className="p-8 space-y-6">
        <header className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Withdrawals</h1>
            <p className="text-muted-foreground mt-1">
              Review and process user payout requests
            </p>
          </div>
          <div className="w-[180px]">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Withdrawals</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </header>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User / Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Destination</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredWithdrawals.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell>
                        <div className="font-medium">{w.userEmail}</div>
                        <div className="text-xs text-muted-foreground">
                          ID {w.userDisplayId} ·{" "}
                          {new Date(w.createdAt).toLocaleString()}
                        </div>
                      </TableCell>
                      <TableCell className="font-bold">
                        {formatUSD(w.amount)}
                      </TableCell>
                      <TableCell>{w.method || "—"}</TableCell>
                      <TableCell className="font-mono text-xs max-w-[180px] truncate">
                        {w.destination}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            w.status === "approved"
                              ? "default"
                              : w.status === "rejected"
                                ? "destructive"
                                : "secondary"
                          }
                          className="capitalize"
                        >
                          {w.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openReview(w)}
                        >
                          Review
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent className="w-[480px] sm:w-[600px] overflow-y-auto">
            {selected && (
              <>
                <SheetHeader className="mb-6">
                  <SheetTitle>Process Withdrawal</SheetTitle>
                  <SheetDescription>
                    Send funds to the user's destination, then approve.
                    Approving will lock this method for the user.
                  </SheetDescription>
                </SheetHeader>

                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 bg-muted/50 p-4 rounded-xl border">
                    <div>
                      <p className="text-xs text-muted-foreground">User</p>
                      <p className="font-medium text-sm truncate">
                        {selected.userEmail}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        ID {selected.userDisplayId}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Amount to send
                      </p>
                      <p className="font-bold text-lg">
                        {formatUSD(selected.amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Method</p>
                      <p className="font-medium text-sm">
                        {selected.method || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Status</p>
                      <Badge
                        variant={
                          selected.status === "approved"
                            ? "default"
                            : selected.status === "rejected"
                              ? "destructive"
                              : "secondary"
                        }
                        className="capitalize"
                      >
                        {selected.status}
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Destination address / account</Label>
                    <div className="p-3 bg-background border rounded-lg font-mono text-sm break-all select-all">
                      {selected.destination}
                    </div>
                  </div>

                  {selected.accountName && (
                    <div className="space-y-2">
                      <Label>Account holder name</Label>
                      <div className="p-3 bg-background border rounded-lg text-sm">
                        {selected.accountName}
                      </div>
                    </div>
                  )}

                  {selected.methodNotes && (
                    <div className="space-y-2">
                      <Label>Method notes</Label>
                      <div className="p-3 bg-background border rounded-lg text-sm whitespace-pre-wrap">
                        {selected.methodNotes}
                      </div>
                    </div>
                  )}

                  {selected.methodLocked && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted px-3 py-2 rounded-lg">
                      <Lock className="w-3 h-3" /> This method is already locked
                      from a previous approved withdrawal.
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Admin Note (visible to user)</Label>
                    <Textarea
                      placeholder="Transaction hash or rejection reason..."
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                    />
                  </div>

                  {selected.status === "pending" && (
                    <SheetFooter className="mt-8 flex gap-3 sm:justify-start">
                      <Button
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                        onClick={() => handleAction("approved")}
                        disabled={update.isPending}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-2" /> Mark as Sent
                      </Button>
                      <Button
                        variant="destructive"
                        className="flex-1"
                        onClick={() => handleAction("rejected")}
                        disabled={update.isPending}
                      >
                        <XCircle className="w-4 h-4 mr-2" /> Reject & Refund
                      </Button>
                    </SheetFooter>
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
