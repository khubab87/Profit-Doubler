import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminListKyc,
  useAdminApproveKyc,
  useAdminRejectKyc,
  type AdminKycSubmission,
} from "@workspace/api-client-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Search,
  ShieldCheck,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function imgUrl(path: string) {
  return path.startsWith("http") ? path : `${BASE}${path}`;
}

function StatusBadge({ status }: { status: string }) {
  if (status === "approved")
    return (
      <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30">
        <CheckCircle2 className="w-3 h-3 mr-1" /> Approved
      </Badge>
    );
  if (status === "rejected")
    return (
      <Badge className="bg-red-500/15 text-red-500 border-red-500/30">
        <XCircle className="w-3 h-3 mr-1" /> Rejected
      </Badge>
    );
  return (
    <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30">
      <Clock className="w-3 h-3 mr-1" /> Pending
    </Badge>
  );
}

export default function AdminKYC() {
  const { data: submissions, isLoading } = useAdminListKyc();
  const approveKyc = useAdminApproveKyc();
  const rejectKyc = useAdminRejectKyc();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [viewing, setViewing] = useState<AdminKycSubmission | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminKycSubmission | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [imgView, setImgView] = useState<string | null>(null);

  const filtered = (submissions ?? []).filter((s) => {
    const matchesSearch =
      !search ||
      s.userEmail.toLowerCase().includes(search.toLowerCase()) ||
      s.userDisplayId.includes(search);
    const matchesFilter = filter === "all" || s.status === filter;
    return matchesSearch && matchesFilter;
  });

  const pending = (submissions ?? []).filter((s) => s.status === "pending").length;

  const handleApprove = (id: string) => {
    approveKyc.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "KYC approved", description: "User has been notified." });
        setViewing(null);
      },
      onError: (err: any) =>
        toast({ title: "Failed", description: err?.message, variant: "destructive" }),
    });
  };

  const handleReject = () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    rejectKyc.mutate(
      { id: rejectTarget.id, data: { reason: rejectReason.trim() } },
      {
        onSuccess: () => {
          toast({ title: "KYC rejected", description: "User has been notified." });
          setRejectTarget(null);
          setRejectReason("");
          setViewing(null);
        },
        onError: (err: any) =>
          toast({ title: "Failed", description: err?.message, variant: "destructive" }),
      },
    );
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">KYC Verification</h1>
            <p className="text-muted-foreground mt-1">
              Review and manage identity verification submissions
            </p>
          </div>
          {pending > 0 && (
            <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-sm px-3 py-1">
              {pending} pending
            </Badge>
          )}
        </header>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by email or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            {(["all", "pending", "approved", "rejected"] as const).map((f) => (
              <Button
                key={f}
                variant={filter === f ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(f)}
                className="capitalize"
              >
                {f}
              </Button>
            ))}
          </div>
        </div>

        {/* Table */}
        <Card>
          <CardHeader>
            <CardTitle>Submissions</CardTitle>
            <CardDescription>
              {filtered.length} submission{filtered.length !== 1 ? "s" : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <ShieldCheck className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No KYC submissions found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">User</th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Submitted</th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Status</th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Reviewed</th>
                      <th className="text-right py-3 px-2 font-medium text-muted-foreground">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => (
                      <tr key={s.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-2">
                          <p className="font-medium">{s.userEmail}</p>
                          <p className="text-xs text-muted-foreground">#{s.userDisplayId}</p>
                        </td>
                        <td className="py-3 px-2 text-muted-foreground text-xs">
                          {formatDistanceToNow(new Date(s.submittedAt), { addSuffix: true })}
                        </td>
                        <td className="py-3 px-2">
                          <StatusBadge status={s.status} />
                        </td>
                        <td className="py-3 px-2 text-muted-foreground text-xs">
                          {s.reviewedAt
                            ? formatDistanceToNow(new Date(s.reviewedAt), { addSuffix: true })
                            : "—"}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setViewing(s)}
                          >
                            <Eye className="w-3 h-3 mr-1" /> Review
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Review dialog */}
        <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>KYC Review</DialogTitle>
            </DialogHeader>
            {viewing && (
              <div className="space-y-4">
                {/* User info */}
                <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl">
                  <div>
                    <p className="font-semibold">{viewing.userEmail}</p>
                    <p className="text-xs text-muted-foreground">
                      #{viewing.userDisplayId} · Submitted{" "}
                      {formatDistanceToNow(new Date(viewing.submittedAt), { addSuffix: true })}
                    </p>
                  </div>
                  <div className="ml-auto">
                    <StatusBadge status={viewing.status} />
                  </div>
                </div>

                {viewing.rejectionReason && (
                  <div className="p-3 bg-red-500/10 rounded-xl border border-red-500/20 text-sm text-red-400">
                    <span className="font-semibold">Rejection reason: </span>
                    {viewing.rejectionReason}
                  </div>
                )}

                {/* Images */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "ID Front", path: viewing.idFrontPath },
                    { label: "ID Back", path: viewing.idBackPath },
                    { label: "Selfie", path: viewing.selfiePath },
                  ].map(({ label, path }) => (
                    <div key={label} className="space-y-1">
                      <p className="text-xs font-semibold text-muted-foreground text-center">
                        {label}
                      </p>
                      <button
                        className="w-full aspect-square rounded-xl overflow-hidden border bg-muted/30 hover:opacity-80 transition-opacity"
                        onClick={() => setImgView(imgUrl(path))}
                      >
                        <img
                          src={imgUrl(path)}
                          alt={label}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = "none";
                          }}
                        />
                      </button>
                      <p className="text-[10px] text-center text-muted-foreground">
                        Click to enlarge
                      </p>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                {viewing.status === "pending" && (
                  <div className="flex gap-3 pt-2">
                    <Button
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => handleApprove(viewing.id)}
                      disabled={approveKyc.isPending}
                    >
                      {approveKyc.isPending ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                      )}
                      Approve
                    </Button>
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={() => setRejectTarget(viewing)}
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Image zoom dialog */}
        <Dialog open={!!imgView} onOpenChange={(o) => !o && setImgView(null)}>
          <DialogContent className="max-w-3xl p-2">
            {imgView && (
              <img src={imgView} alt="KYC document" className="w-full rounded-lg object-contain max-h-[80vh]" />
            )}
          </DialogContent>
        </Dialog>

        {/* Reject reason dialog */}
        <Dialog
          open={!!rejectTarget}
          onOpenChange={(o) => {
            if (!o) {
              setRejectTarget(null);
              setRejectReason("");
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reject KYC Submission</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">
                Provide a clear reason so the user knows what to fix when re-submitting.
              </p>
              <Textarea
                placeholder="e.g. ID document is blurry. Please re-upload a clear, well-lit photo."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="min-h-[100px]"
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason("");
                }}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={!rejectReason.trim() || rejectKyc.isPending}
              >
                {rejectKyc.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Reject Submission
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
