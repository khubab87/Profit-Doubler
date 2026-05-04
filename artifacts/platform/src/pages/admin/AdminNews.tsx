import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminListNews,
  useAdminCreateNewsItem,
  useAdminUpdateNewsItem,
  useAdminDeleteNewsItem,
  getAdminListNewsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, Plus, Pencil, Trash2, Newspaper, CalendarDays } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

type NewsRow = { id: string; title: string; description: string; publishedAt: string; createdAt: string };

const EMPTY_FORM = { title: "", description: "" };

function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

export default function AdminNews() {
  const { data: news = [], isLoading } = useAdminListNews();
  const create = useAdminCreateNewsItem();
  const update = useAdminUpdateNewsItem();
  const del = useAdminDeleteNewsItem();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<NewsRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<NewsRow | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: getAdminListNewsQueryKey() });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setOpen(true);
  };

  const openEdit = (n: NewsRow) => {
    setEditing(n);
    setForm({ title: n.title, description: n.description });
    setOpen(true);
  };

  const handleSave = () => {
    if (!form.title.trim()) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }
    if (!form.description.trim()) {
      toast({ title: "Content is required", variant: "destructive" });
      return;
    }
    const payload = { title: form.title.trim(), description: form.description.trim(), publishedAt: new Date().toISOString() };
    const onSuccess = () => {
      toast({ title: editing ? "Post updated" : "Post published successfully" });
      refresh();
      setOpen(false);
    };
    const onError = (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" });
    if (editing) {
      update.mutate({ id: editing.id, data: payload }, { onSuccess, onError });
    } else {
      create.mutate({ data: payload }, { onSuccess, onError });
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    del.mutate({ id: deleteTarget.id }, {
      onSuccess: () => { toast({ title: "Post deleted" }); refresh(); setDeleteTarget(null); },
      onError: (err: any) => { toast({ title: "Error", description: err.message, variant: "destructive" }); setDeleteTarget(null); },
    });
  };

  const isSaving = create.isPending || update.isPending;

  return (
    <AdminLayout>
      <div className="p-8 max-w-4xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Newspaper className="w-6 h-6" /> News &amp; Announcements
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Publish platform updates visible to all users · {news.length} post{news.length !== 1 ? "s" : ""}
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" /> Create Post
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : news.length === 0 ? (
          <Card>
            <CardContent className="text-center py-16 text-muted-foreground">
              <Newspaper className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p className="font-medium mb-1">No posts yet</p>
              <p className="text-sm">Create the first announcement to keep your users informed.</p>
              <Button className="mt-4" onClick={openCreate}>
                <Plus className="w-4 h-4 mr-2" /> Create First Post
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {news.map((item, idx) => (
              <Card key={item.id} className={idx === 0 ? "border-primary/40" : ""}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        {idx === 0 && <Badge variant="default" className="text-[10px] px-1.5 py-0 shrink-0">NEW</Badge>}
                      </div>
                      <CardDescription className="flex items-center gap-1.5 text-xs">
                        <CalendarDays className="w-3 h-3" />
                        {formatDate(item.publishedAt)}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => openEdit(item as NewsRow)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(item as NewsRow)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-3 whitespace-pre-wrap leading-relaxed">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Post" : "Create News Post"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Title <span className="text-destructive">*</span></Label>
              <Input
                placeholder="e.g. Platform maintenance scheduled for Sunday"
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Content <span className="text-destructive">*</span></Label>
              <Textarea
                placeholder="Write the full announcement here. Supports multiple paragraphs..."
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={10}
                className="resize-y min-h-[180px]"
              />
              <p className="text-xs text-muted-foreground">
                {form.description.length} characters · Use line breaks for paragraphs
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isSaving}>Cancel</Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editing ? "Save Changes" : "Publish Post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete post?</AlertDialogTitle>
            <AlertDialogDescription>
              "<strong>{deleteTarget?.title}</strong>" will be permanently deleted and removed from the platform.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {del.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
