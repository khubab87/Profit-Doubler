import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminListPaymentMethods,
  useAdminCreatePaymentMethod,
  useAdminUpdatePaymentMethod,
  useAdminDeletePaymentMethod,
  getAdminListPaymentMethodsQueryKey,
} from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Edit, QrCode, Copy, Check, Trash2, AlertTriangle } from "lucide-react";
import QRCode from "qrcode";

const NETWORK_OPTIONS = [
  { value: "trc20", label: "TRC-20 (TRON)" },
  { value: "bep20", label: "BEP-20 (BSC)" },
  { value: "sol", label: "SOL (Solana)" },
  { value: "erc20", label: "ERC-20 (Ethereum)" },
  { value: "bank", label: "Bank Transfer" },
  { value: "other", label: "Other" },
];

const pmSchema = z.object({
  label: z.string().min(1, "Label is required"),
  kind: z.string().min(1),
  network: z.string().min(1, "Network is required"),
  address: z.string().min(1, "Address is required"),
  instructions: z.string().min(1),
  active: z.boolean(),
});

function AddressQRCode({ address }: { address: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvasRef.current && address.trim()) {
      QRCode.toCanvas(canvasRef.current, address.trim(), {
        width: 160,
        margin: 2,
        color: { dark: "#000000", light: "#ffffff" },
      }).catch(() => {});
    }
  }, [address]);
  if (!address.trim()) return null;
  return (
    <div className="flex flex-col items-center gap-2 p-3 border rounded-xl bg-white">
      <canvas ref={canvasRef} className="rounded-lg" />
      <p className="text-[10px] text-muted-foreground text-center break-all font-mono max-w-[160px]">
        {address}
      </p>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="text-muted-foreground hover:text-foreground transition-colors"
      title="Copy address"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

export default function AdminPaymentMethods() {
  const { data: methods, isLoading } = useAdminListPaymentMethods({
    query: { queryKey: getAdminListPaymentMethodsQueryKey() },
  });
  const createMethod = useAdminCreatePaymentMethod();
  const updateMethod = useAdminUpdatePaymentMethod();
  const deleteMethod = useAdminDeletePaymentMethod();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [previewAddress, setPreviewAddress] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteMethod.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => {
          toast({ title: `"${deleteTarget.label}" deleted` });
          setDeleteTarget(null);
          queryClient.invalidateQueries({ queryKey: getAdminListPaymentMethodsQueryKey() });
        },
        onError: (err: any) =>
          toast({ title: "Delete failed", description: err.message, variant: "destructive" }),
      },
    );
  };

  const form = useForm<z.infer<typeof pmSchema>>({
    resolver: zodResolver(pmSchema) as any,
    defaultValues: { label: "", kind: "crypto", network: "trc20", address: "", instructions: "", active: true },
  });

  const watchedAddress = form.watch("address");
  useEffect(() => {
    setPreviewAddress(watchedAddress || "");
  }, [watchedAddress]);

  const openCreate = () => {
    setSelectedId(null);
    form.reset({ label: "", kind: "crypto", network: "trc20", address: "", instructions: "", active: true });
    setPreviewAddress("");
    setSheetOpen(true);
  };

  const openEdit = (method: any) => {
    setSelectedId(method.id);
    form.reset({
      label: method.label,
      kind: method.kind,
      network: method.network ?? "trc20",
      address: method.address,
      instructions: method.instructions,
      active: method.active,
    });
    setPreviewAddress(method.address || "");
    setSheetOpen(true);
  };

  const onSubmit = (data: z.infer<typeof pmSchema>) => {
    if (selectedId) {
      updateMethod.mutate(
        { id: selectedId, data },
        {
          onSuccess: () => {
            toast({ title: "Method updated" });
            setSheetOpen(false);
            queryClient.invalidateQueries({ queryKey: getAdminListPaymentMethodsQueryKey() });
          },
          onError: (err: any) =>
            toast({ title: "Update failed", description: err.message, variant: "destructive" }),
        },
      );
    } else {
      createMethod.mutate(
        { data },
        {
          onSuccess: () => {
            toast({ title: "Method created" });
            setSheetOpen(false);
            queryClient.invalidateQueries({ queryKey: getAdminListPaymentMethodsQueryKey() });
          },
          onError: (err: any) =>
            toast({ title: "Creation failed", description: err.message, variant: "destructive" }),
        },
      );
    }
  };

  return (
    <AdminLayout>
      <div className="p-8 space-y-6">
        <header className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Payment Methods</h1>
            <p className="text-muted-foreground mt-1">Configure deposit methods shown to users</p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" /> New Method
          </Button>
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
                    <TableHead>Label</TableHead>
                    <TableHead>Kind</TableHead>
                    <TableHead>Network</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>QR</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(methods || []).map((method) => (
                    <TableRow key={method.id}>
                      <TableCell className="font-bold">{method.label}</TableCell>
                      <TableCell className="capitalize">{method.kind}</TableCell>
                      <TableCell className="uppercase text-xs font-mono font-semibold">{method.network || "—"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs max-w-[180px] truncate">
                            {method.address}
                          </span>
                          {method.address && <CopyButton text={method.address} />}
                        </div>
                      </TableCell>
                      <TableCell>
                        {method.address ? (
                          <button
                            onClick={() => openEdit(method)}
                            className="text-primary hover:text-primary/80 inline-flex items-center gap-1 text-xs"
                          >
                            <QrCode className="w-3.5 h-3.5" /> View
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={method.active ? "default" : "secondary"}>
                          {method.active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEdit(method)}>
                            <Edit className="w-4 h-4 mr-2" /> Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/10"
                            onClick={() => setDeleteTarget({ id: method.id, label: method.label })}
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

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent className="w-[420px] sm:w-[560px] overflow-y-auto">
            <SheetHeader className="mb-6">
              <SheetTitle>{selectedId ? "Edit Method" : "Create Method"}</SheetTitle>
              <SheetDescription>Provide details for receiving funds from users.</SheetDescription>
            </SheetHeader>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="label"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Display Label</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. USDT (TRC20)" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="kind"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Kind</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="crypto">Crypto</SelectItem>
                          <SelectItem value="bank">Bank Transfer</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="network"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Network / Channel</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select network" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {NETWORK_OPTIONS.map((n) => (
                            <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Wallet Address / Account Details</FormLabel>
                      <FormControl>
                        <Input className="font-mono text-xs" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Live QR code preview */}
                {previewAddress.trim() && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium flex items-center gap-1.5">
                      <QrCode className="w-4 h-4" /> QR Code Preview
                    </p>
                    <div className="flex items-start gap-4">
                      <AddressQRCode address={previewAddress} />
                      <div className="flex-1 text-xs text-muted-foreground leading-relaxed pt-2">
                        <p className="font-semibold text-foreground mb-1">This QR code is shown to users on the deposit screen.</p>
                        <p>Users can scan it directly with their wallet app to get the address.</p>
                      </div>
                    </div>
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="instructions"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Instructions</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Send only USDT to this TRC20 address..."
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="active"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel>Active</FormLabel>
                        <div className="text-xs text-muted-foreground">
                          Visible to users in the deposit screen
                        </div>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <SheetFooter className="mt-8">
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={createMethod.isPending || updateMethod.isPending}
                  >
                    {(createMethod.isPending || updateMethod.isPending) && (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    )}
                    Save Method
                  </Button>
                </SheetFooter>
              </form>
            </Form>
          </SheetContent>
        </Sheet>

        {/* Delete confirmation dialog */}
        <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Delete Payment Method
              </AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete <strong>"{deleteTarget?.label}"</strong>?
                This cannot be undone. Existing deposits linked to this method will keep their records,
                but the method will no longer be available for new deposits.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleteMethod.isPending}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleteMethod.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  );
}
