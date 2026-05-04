import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminListDeposits,
  useAdminUpdateDeposit,
  getAdminListDepositsQueryKey,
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
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Image as ImageIcon,
  ExternalLink,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function AdminDeposits() {
  const [statusFilter, setStatusFilter] = useState("all");
  const { data: deposits, isLoading } = useAdminListDeposits({
    query: { queryKey: getAdminListDepositsQueryKey() },
  });
  const update = useAdminUpdateDeposit();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selected, setSelected] = useState<any>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [adminNote, setAdminNote] = useState("");

  const filteredDeposits =
    deposits?.filter((d) =>
      statusFilter === "all" ? true : d.status === statusFilter,
    ) || [];

  const openReview = (deposit: any) => {
    setSelected(deposit);
    setAdminNote(deposit.adminNote || "");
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
          toast({ title: `Deposit ${status}` });
          setSheetOpen(false);
          queryClient.invalidateQueries({
            queryKey: getAdminListDepositsQueryKey(),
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
            <h1 className="text-3xl font-bold tracking-tight">Deposits</h1>
            <p className="text-muted-foreground mt-1">
              Review and approve user deposits
            </p>
          </div>
          <div className="w-[180px]">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Deposits</SelectItem>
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
                    <TableHead>Reference</TableHead>
                    <TableHead>Proof</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDeposits.map((dep) => (
                    <TableRow key={dep.id}>
                      <TableCell>
                        <div className="font-medium">{dep.userEmail}</div>
                        <div className="text-xs text-muted-foreground">
                          ID {dep.userDisplayId} ·{" "}
                          {new Date(dep.createdAt).toLocaleString()}
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-emerald-600">
                        {formatUSD(dep.amount)}
                      </TableCell>
                      <TableCell>{dep.methodLabel}</TableCell>
                      <TableCell className="font-mono text-xs max-w-[150px] truncate">
                        {dep.txReference}
                      </TableCell>
                      <TableCell>
                        {dep.screenshotUrl ? (
                          <a
                            href={dep.screenshotUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline inline-flex items-center gap-1 text-xs"
                          >
                            <ImageIcon className="w-3 h-3" /> View
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            dep.status === "approved"
                              ? "default"
                              : dep.status === "rejected"
                                ? "destructive"
                                : "secondary"
                          }
                          className="capitalize"
                        >
                          {dep.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openReview(dep)}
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
                  <SheetTitle>Review Deposit</SheetTitle>
                  <SheetDescription>
                    Verify payment receipt before approving.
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
                      <p className="text-xs text-muted-foreground">Amount</p>
                      <p className="font-bold text-emerald-600 text-lg">
                        {formatUSD(selected.amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Method</p>
                      <p className="font-medium text-sm">
                        {selected.methodLabel}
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
                    <Label>Transaction Reference</Label>
                    <div className="p-3 bg-background border rounded-lg font-mono text-sm break-all">
                      {selected.txReference}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Payment Screenshot</Label>
                    {selected.screenshotUrl ? (
                      <a
                        href={selected.screenshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block border rounded-lg overflow-hidden hover:opacity-90"
                      >
                        <img
                          src={selected.screenshotUrl}
                          alt="Payment screenshot"
                          className="w-full max-h-80 object-contain bg-muted"
                        />
                        <div className="px-3 py-2 text-xs text-primary inline-flex items-center gap-1">
                          Open full size{" "}
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      </a>
                    ) : (
                      <div className="p-3 bg-muted text-sm text-muted-foreground rounded-lg">
                        No screenshot attached.
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>Admin Note (visible to user)</Label>
                    <Textarea
                      placeholder="Add a note if rejecting or requesting info..."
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
                        <CheckCircle2 className="w-4 h-4 mr-2" /> Approve
                      </Button>
                      <Button
                        variant="destructive"
                        className="flex-1"
                        onClick={() => handleAction("rejected")}
                        disabled={update.isPending}
                      >
                        <XCircle className="w-4 h-4 mr-2" /> Reject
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
