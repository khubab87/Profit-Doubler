import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminListPopups,
  useAdminCreatePopup,
  useAdminUpdatePopup,
  useAdminDeletePopup,
  getAdminListPopupsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, Megaphone, Eye, EyeOff } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

type PopupRow = { id: string; title: string; message: string; ctaLabel: string; ctaUrl: string; enabled: boolean; sortOrder: number; createdAt: Date };

const EMPTY = { title: "", message: "", ctaLabel: "", ctaUrl: "", enabled: true, sortOrder: 0 };

export default function AdminPopups() {
  const { data: popups = [], isLoading } = useAdminListPopups();
  const create = useAdminCreatePopup();
  const update = useAdminUpdatePopup();
  const del = useAdminDeletePopup();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PopupRow | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [deleting, setDeleting] = useState<string | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: getAdminListPopupsQueryKey() });

  const openCreate = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (p: PopupRow) => { setEditing(p); setForm({ title: p.title, message: p.message, ctaLabel: p.ctaLabel, ctaUrl: p.ctaUrl, enabled: p.enabled, sortOrder: p.sortOrder }); setOpen(true); };

  const handleSave = () => {
    if (!form.title.trim() || !form.message.trim()) {
      toast({ title: "Title and message are required", variant: "destructive" }); return;
    }
    const onSuccess = () => { toast({ title: editing ? "Popup updated" : "Popup created" }); refresh(); setOpen(false); };
    const onError = (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" });
    if (editing) {
      update.mutate({ id: editing.id, data: form }, { onSuccess, onError });
    } else {
      create.mutate({ data: form }, { onSuccess, onError });
    }
  };

  const handleDelete = (id: string) => {
    setDeleting(id);
    del.mutate({ id }, {
      onSuccess: () => { toast({ title: "Popup deleted" }); refresh(); },
      onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
      onSettled: () => setDeleting(null),
    });
  };

  const toggleEnabled = (p: PopupRow) => {
    update.mutate({ id: p.id, data: { enabled: !p.enabled } }, {
      onSuccess: () => { toast({ title: p.enabled ? "Popup disabled" : "Popup enabled" }); refresh(); },
    });
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-4xl space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Popup Messages</h1>
            <p className="text-muted-foreground mt-1">Manage promotional popups shown to users on login/dashboard</p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" /> New Popup
          </Button>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Active Popups</CardTitle>
            <CardDescription>Users see unseen popups shortly after logging in. Each popup is shown once per user.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
            ) : popups.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Megaphone className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No popups created yet. Click "New Popup" to create one.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {(popups as unknown as PopupRow[]).map((p) => (
                  <div key={p.id} className="flex items-start gap-4 p-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm">{p.title}</p>
                        <Badge variant={p.enabled ? "default" : "secondary"} className="text-[10px]">
                          {p.enabled ? "Active" : "Disabled"}
                        </Badge>
                        {p.ctaLabel && <Badge variant="outline" className="text-[10px]">CTA: {p.ctaLabel}</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{p.message}</p>
                      {p.ctaUrl && <p className="text-xs text-primary/70 mt-0.5 truncate">{p.ctaUrl}</p>}
                      <p className="text-xs text-muted-foreground mt-1">Sort: {p.sortOrder}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center hover:bg-muted/70 transition-colors"
                        onClick={() => toggleEnabled(p)}
                        title={p.enabled ? "Disable" : "Enable"}
                      >
                        {p.enabled ? <Eye className="w-4 h-4 text-secondary" /> : <EyeOff className="w-4 h-4 text-muted-foreground" />}
                      </button>
                      <button
                        className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center hover:bg-muted/70 transition-colors"
                        onClick={() => openEdit(p)}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center hover:bg-destructive/20 transition-colors"
                        onClick={() => handleDelete(p.id)}
                        disabled={deleting === p.id}
                      >
                        {deleting === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4 text-destructive" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Popup" : "Create Popup"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <Label>Title *</Label>
                <Input className="mt-1" value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Special Bonus This Week!" />
              </div>
              <div>
                <Label>Message *</Label>
                <Textarea className="mt-1 min-h-[80px]" value={form.message} onChange={(e) => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Describe your offer or announcement..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>CTA Button Label</Label>
                  <Input className="mt-1" value={form.ctaLabel} onChange={(e) => setForm(f => ({ ...f, ctaLabel: e.target.value }))} placeholder="e.g. Invest Now" />
                </div>
                <div>
                  <Label>CTA URL</Label>
                  <Input className="mt-1" value={form.ctaUrl} onChange={(e) => setForm(f => ({ ...f, ctaUrl: e.target.value }))} placeholder="/plans or https://..." />
                </div>
              </div>
              <div>
                <Label>Sort Order</Label>
                <Input className="mt-1" type="number" value={form.sortOrder} onChange={(e) => setForm(f => ({ ...f, sortOrder: Number(e.target.value) }))} />
              </div>
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-xl">
                <div>
                  <p className="text-sm font-medium">Enabled</p>
                  <p className="text-xs text-muted-foreground">Show this popup to users</p>
                </div>
                <Switch checked={form.enabled} onCheckedChange={(v) => setForm(f => ({ ...f, enabled: v }))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={create.isPending || update.isPending}>
                {(create.isPending || update.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {editing ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
