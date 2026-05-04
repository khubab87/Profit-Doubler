import { AdminLayout } from "@/components/layout/AdminLayout";
import { useAdminListPromotions, useAdminCreatePromotion, useAdminUpdatePromotion, getAdminListPromotionsQueryKey } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Edit } from "lucide-react";

const promoSchema = z.object({
  title: z.string().min(1, "Title is required"),
  body: z.string().min(1, "Body is required"),
  ctaLabel: z.string().nullable().optional(),
  accent: z.string().min(1),
  active: z.boolean(),
  sortOrder: z.coerce.number().int().default(0),
});

export default function AdminPromotions() {
  const { data: promotions, isLoading } = useAdminListPromotions({ query: { queryKey: getAdminListPromotionsQueryKey() }});
  const createPromo = useAdminCreatePromotion();
  const updatePromo = useAdminUpdatePromotion();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const form = useForm<z.infer<typeof promoSchema>>({
    resolver: zodResolver(promoSchema) as any,
    defaultValues: { title: "", body: "", ctaLabel: null, accent: "primary", active: true, sortOrder: 0 },
  });

  const openCreate = () => {
    setSelectedId(null);
    form.reset({ title: "", body: "", ctaLabel: null, accent: "primary", active: true, sortOrder: 0 });
    setSheetOpen(true);
  };

  const openEdit = (promo: any) => {
    setSelectedId(promo.id);
    form.reset({ title: promo.title, body: promo.body, ctaLabel: promo.ctaLabel, accent: promo.accent, active: promo.active, sortOrder: promo.sortOrder });
    setSheetOpen(true);
  };

  const onSubmit = (data: z.infer<typeof promoSchema>) => {
    if (selectedId) {
      updatePromo.mutate({ id: selectedId, data }, {
        onSuccess: () => { toast({ title: "Promotion updated" }); setSheetOpen(false); queryClient.invalidateQueries({ queryKey: getAdminListPromotionsQueryKey() }); },
        onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" })
      });
    } else {
      createPromo.mutate({ data }, {
        onSuccess: () => { toast({ title: "Promotion created" }); setSheetOpen(false); queryClient.invalidateQueries({ queryKey: getAdminListPromotionsQueryKey() }); },
        onError: (err: any) => toast({ title: "Creation failed", description: err.message, variant: "destructive" })
      });
    }
  };

  return (
    <AdminLayout>
      <div className="p-8 space-y-6">
        <header className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Promotions</h1>
            <p className="text-muted-foreground mt-1">Manage dashboard carousel banners</p>
          </div>
          <Button onClick={openCreate}><Plus className="w-4 h-4 mr-2" /> New Promo</Button>
        </header>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Body</TableHead>
                    <TableHead>Accent</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(promotions || []).sort((a,b) => a.sortOrder - b.sortOrder).map((promo) => (
                    <TableRow key={promo.id}>
                      <TableCell className="font-mono text-muted-foreground">{promo.sortOrder}</TableCell>
                      <TableCell className="font-bold">{promo.title}</TableCell>
                      <TableCell className="text-xs max-w-[250px] truncate">{promo.body}</TableCell>
                      <TableCell><Badge variant="outline">{promo.accent}</Badge></TableCell>
                      <TableCell>
                        <Badge variant={promo.active ? "default" : "secondary"}>
                          {promo.active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openEdit(promo)}>
                          <Edit className="w-4 h-4 mr-2" /> Edit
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
          <SheetContent className="w-[400px] sm:w-[540px]">
            <SheetHeader className="mb-6">
              <SheetTitle>{selectedId ? "Edit Promotion" : "Create Promotion"}</SheetTitle>
              <SheetDescription>Configure banner appearance in the user dashboard.</SheetDescription>
            </SheetHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem><FormLabel>Title</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="body" render={({ field }) => (
                  <FormItem><FormLabel>Body</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="accent" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Accent Color</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="primary">Primary</SelectItem>
                        <SelectItem value="success">Success</SelectItem>
                        <SelectItem value="warning">Warning</SelectItem>
                        <SelectItem value="info">Info</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="sortOrder" render={({ field }) => (
                  <FormItem><FormLabel>Sort Order</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="active" render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5"><FormLabel>Active</FormLabel><div className="text-xs text-muted-foreground">Visible on dashboard</div></div>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
                <SheetFooter className="mt-8">
                  <Button type="submit" className="w-full" disabled={createPromo.isPending || updatePromo.isPending}>
                    {(createPromo.isPending || updatePromo.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Save Promotion
                  </Button>
                </SheetFooter>
              </form>
            </Form>
          </SheetContent>
        </Sheet>
      </div>
    </AdminLayout>
  );
}
