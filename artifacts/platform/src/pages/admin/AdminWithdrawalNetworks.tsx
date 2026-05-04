import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminListWithdrawalNetworks,
  useAdminCreateWithdrawalNetwork,
  useAdminUpdateWithdrawalNetwork,
  useAdminDeleteWithdrawalNetwork,
  getAdminListWithdrawalNetworksQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Edit, Trash2, Network, AlertTriangle } from "lucide-react";
import { formatUSD } from "@/lib/format";

const PRESET_NETWORKS = ["TRC20", "BEP20", "ERC20", "SOL", "MATIC", "ARB"];

type FeeType = "fixed" | "percentage" | "hybrid";

function feeDisplay(n: { feeType: string; feeValue: number; feeMin?: number | null; feeMax?: number | null }) {
  if (n.feeType === "fixed") return `$${n.feeValue.toFixed(2)} fixed`;
  if (n.feeType === "percentage") return `${n.feeValue}%`;
  if (n.feeType === "hybrid") {
    const parts = [`${n.feeValue}%`];
    if (n.feeMin != null) parts.push(`min $${n.feeMin}`);
    if (n.feeMax != null) parts.push(`max $${n.feeMax}`);
    return parts.join(" · ");
  }
  return "—";
}

export default function AdminWithdrawalNetworks() {
  const { data: networks, isLoading } = useAdminListWithdrawalNetworks({
    query: { queryKey: getAdminListWithdrawalNetworksQueryKey() },
  });
  const create = useAdminCreateWithdrawalNetwork();
  const update = useAdminUpdateWithdrawalNetwork();
  const del = useAdminDeleteWithdrawalNetwork();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  // Basic fields
  const [name, setName] = useState("");
  const [network, setNetwork] = useState("TRC20");
  const [customNetwork, setCustomNetwork] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);

  // Fee fields
  const [feeType, setFeeType] = useState<FeeType>("fixed");
  const [feeValue, setFeeValue] = useState("");
  const [feeMin, setFeeMin] = useState("");
  const [feeMax, setFeeMax] = useState("");

  // Limit fields
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const openCreate = () => {
    setEditTarget(null);
    setName("");
    setNetwork("TRC20");
    setCustomNetwork("");
    setEnabled(true);
    setSortOrder((networks?.length ?? 0) * 10);
    setFeeType("fixed");
    setFeeValue("1");
    setFeeMin("");
    setFeeMax("");
    setMinAmount("");
    setMaxAmount("");
    setSheetOpen(true);
  };

  const openEdit = (n: any) => {
    setEditTarget(n);
    setName(n.name);
    setNetwork(PRESET_NETWORKS.includes(n.network) ? n.network : "custom");
    setCustomNetwork(PRESET_NETWORKS.includes(n.network) ? "" : n.network);
    setEnabled(n.enabled);
    setSortOrder(n.sortOrder);
    setFeeType((n.feeType as FeeType) || "fixed");
    setFeeValue(String(n.feeValue ?? "0"));
    setFeeMin(n.feeMin != null ? String(n.feeMin) : "");
    setFeeMax(n.feeMax != null ? String(n.feeMax) : "");
    setMinAmount(n.minAmount != null ? String(n.minAmount) : "");
    setMaxAmount(n.maxAmount != null ? String(n.maxAmount) : "");
    setSheetOpen(true);
  };

  const resolvedNetwork = network === "custom" ? customNetwork.toUpperCase() : network;

  const handleSave = () => {
    if (!name.trim() || !resolvedNetwork.trim()) {
      toast({ title: "Name and network are required", variant: "destructive" });
      return;
    }
    const feeValueNum = parseFloat(feeValue) || 0;
    const feeMinNum = feeMin !== "" ? parseFloat(feeMin) : null;
    const feeMaxNum = feeMax !== "" ? parseFloat(feeMax) : null;
    const minAmountNum = minAmount !== "" ? parseFloat(minAmount) : null;
    const maxAmountNum = maxAmount !== "" ? parseFloat(maxAmount) : null;

    const payload = {
      name: name.trim(),
      network: resolvedNetwork,
      enabled,
      sortOrder,
      feeType,
      feeValue: feeValueNum,
      feeMin: feeMinNum,
      feeMax: feeMaxNum,
      minAmount: minAmountNum,
      maxAmount: maxAmountNum,
    };

    if (editTarget) {
      update.mutate(
        { id: editTarget.id, data: payload },
        {
          onSuccess: () => {
            toast({ title: "Network updated" });
            setSheetOpen(false);
            queryClient.invalidateQueries({ queryKey: getAdminListWithdrawalNetworksQueryKey() });
          },
          onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" }),
        },
      );
    } else {
      create.mutate(
        { data: payload },
        {
          onSuccess: () => {
            toast({ title: "Network created" });
            setSheetOpen(false);
            queryClient.invalidateQueries({ queryKey: getAdminListWithdrawalNetworksQueryKey() });
          },
          onError: (err: any) => toast({ title: "Create failed", description: err.message, variant: "destructive" }),
        },
      );
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    del.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => {
          toast({ title: `"${deleteTarget.name}" deleted` });
          setDeleteTarget(null);
          queryClient.invalidateQueries({ queryKey: getAdminListWithdrawalNetworksQueryKey() });
        },
        onError: (err: any) => toast({ title: "Delete failed", description: err.message, variant: "destructive" }),
      },
    );
  };

  const isSaving = create.isPending || update.isPending;

  return (
    <AdminLayout>
      <div className="p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Withdrawal Settings</h1>
            <p className="text-muted-foreground mt-1">
              Configure networks, fees, and withdrawal limits for each chain
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" /> Add Network
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
            ) : !networks || networks.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <Network className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No withdrawal networks configured yet.</p>
                <Button variant="outline" className="mt-4" onClick={openCreate}>
                  <Plus className="w-4 h-4 mr-2" /> Add your first network
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Network</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Min / Max</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {networks.map((n) => (
                    <TableRow key={n.id}>
                      <TableCell className="font-medium">{n.name}</TableCell>
                      <TableCell>
                        <code className="bg-muted px-2 py-0.5 rounded text-xs font-mono font-bold">
                          {n.network}
                        </code>
                      </TableCell>
                      <TableCell className="text-sm">{feeDisplay(n)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {n.minAmount != null || n.maxAmount != null ? (
                          <span>
                            {n.minAmount != null ? formatUSD(n.minAmount) : "—"}
                            {" / "}
                            {n.maxAmount != null ? formatUSD(n.maxAmount) : "∞"}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={n.enabled ? "default" : "secondary"}>
                          {n.enabled ? "Enabled" : "Disabled"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEdit(n)}>
                            <Edit className="w-4 h-4 mr-1" /> Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive border-destructive/30 hover:bg-destructive/10"
                            onClick={() => setDeleteTarget({ id: n.id, name: n.name })}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Add/Edit Sheet */}
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent className="w-[420px] sm:w-[500px] overflow-y-auto">
            <SheetHeader className="mb-6">
              <SheetTitle>{editTarget ? "Edit Network" : "Add Withdrawal Network"}</SheetTitle>
              <SheetDescription>
                Configure the network name, fee structure, and withdrawal limits.
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-6">
              {/* ─── Basic Info ─── */}
              <div className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Network Info</p>

                <div className="space-y-2">
                  <Label>Display Name</Label>
                  <Input
                    placeholder="e.g. USDT TRC20, USDT BEP20"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Name shown to users in the withdrawal form</p>
                </div>

                <div className="space-y-2">
                  <Label>Network Code</Label>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_NETWORKS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setNetwork(n)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          network === n
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setNetwork("custom")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                        network === "custom"
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border text-muted-foreground hover:border-primary/50"
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                  {network === "custom" && (
                    <Input
                      className="mt-2"
                      placeholder="e.g. AVAX, NEAR"
                      value={customNetwork}
                      onChange={(e) => setCustomNetwork(e.target.value)}
                    />
                  )}
                  <p className="text-xs text-muted-foreground">
                    Code: <code className="font-mono font-bold">{resolvedNetwork || "—"}</code>
                    {" "}— used for address format validation (TRC20, BEP20, SOL auto-validated)
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Sort Order</Label>
                    <Input
                      type="number"
                      min="0"
                      value={sortOrder}
                      onChange={(e) => setSortOrder(Number(e.target.value))}
                    />
                    <p className="text-xs text-muted-foreground">Lower = shown first</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="block mb-3">Enabled</Label>
                    <div className="flex items-center gap-3 h-10">
                      <Switch checked={enabled} onCheckedChange={setEnabled} />
                      <span className="text-sm text-muted-foreground">{enabled ? "Visible to users" : "Hidden"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ─── Fee Config ─── */}
              <div className="space-y-4 pt-4 border-t border-border/60">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Fee Configuration</p>

                <div className="space-y-2">
                  <Label>Fee Type</Label>
                  <Select value={feeType} onValueChange={(v) => setFeeType(v as FeeType)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">Fixed — flat fee per withdrawal</SelectItem>
                      <SelectItem value="percentage">Percentage — % of withdrawal amount</SelectItem>
                      <SelectItem value="hybrid">Hybrid — % with min/max cap</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>
                    {feeType === "fixed" ? "Fixed Fee (USDT)" : "Fee Percentage (%)"}
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                      {feeType === "fixed" ? "$" : "%"}
                    </span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className="pl-8"
                      placeholder={feeType === "fixed" ? "e.g. 1.00" : "e.g. 1.5"}
                      value={feeValue}
                      onChange={(e) => setFeeValue(e.target.value)}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {feeType === "fixed" && "Users pay this flat USDT fee per withdrawal."}
                    {feeType === "percentage" && "Deducted as a percentage of the withdrawal amount."}
                    {feeType === "hybrid" && "Percentage fee bounded by the min/max below."}
                  </p>
                </div>

                {feeType === "hybrid" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Minimum Fee (USDT)</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          className="pl-8"
                          placeholder="e.g. 0.50"
                          value={feeMin}
                          onChange={(e) => setFeeMin(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Maximum Fee (USDT)</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          className="pl-8"
                          placeholder="e.g. 3.00"
                          value={feeMax}
                          onChange={(e) => setFeeMax(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* ─── Withdrawal Limits ─── */}
              <div className="space-y-4 pt-4 border-t border-border/60">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Withdrawal Limits</p>
                <p className="text-xs text-muted-foreground -mt-2">
                  Leave blank to use the global platform minimum. Maximum is optional.
                </p>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Min Withdrawal (USDT)</Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="pl-8"
                        placeholder="e.g. 10"
                        value={minAmount}
                        onChange={(e) => setMinAmount(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Max Withdrawal (USDT)</Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="pl-8"
                        placeholder="e.g. 10000"
                        value={maxAmount}
                        onChange={(e) => setMaxAmount(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <SheetFooter className="mt-8">
              <Button onClick={handleSave} disabled={isSaving} className="w-full">
                {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {editTarget ? "Save Changes" : "Create Network"}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        {/* Delete dialog */}
        <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Delete Network
              </AlertDialogTitle>
              <AlertDialogDescription>
                Delete <strong>"{deleteTarget?.name}"</strong>? Users won't be able to select this network for new withdrawal requests.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={del.isPending}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {del.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  );
}
