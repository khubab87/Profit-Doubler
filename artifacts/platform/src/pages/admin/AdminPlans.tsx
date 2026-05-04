import { AdminLayout } from "@/components/layout/AdminLayout";
import { useAdminListPlans, useAdminCreatePlan, useAdminUpdatePlan, getAdminListPlansQueryKey } from "@workspace/api-client-react";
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
import { formatUSD } from "@/lib/format";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Edit } from "lucide-react";

const planSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().min(1, "Description is required"),
  hourlyRatePercent: z.coerce.number().min(0.01),
  durationHours: z.coerce.number().min(1).int(),
  minAmount: z.coerce.number().min(1),
  maxAmount: z.coerce.number().nullable().optional(),
  badge: z.string().nullable().optional(),
  active: z.boolean(),
  sortOrder: z.coerce.number().int().default(0),
});

export default function AdminPlans() {
  const { data: plans, isLoading } = useAdminListPlans({ query: { queryKey: getAdminListPlansQueryKey() }});
  const createPlan = useAdminCreatePlan();
  const updatePlan = useAdminUpdatePlan();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const form = useForm<z.infer<typeof planSchema>>({
    resolver: zodResolver(planSchema) as any,
    defaultValues: {
      name: "", description: "", hourlyRatePercent: 0, durationHours: 0, minAmount: 0, maxAmount: null, badge: "", active: true, sortOrder: 0
    },
  });

  const openCreate = () => {
    setSelectedId(null);
    form.reset({ name: "", description: "", hourlyRatePercent: 1, durationHours: 24, minAmount: 10, maxAmount: null, badge: "", active: true, sortOrder: 0 });
    setSheetOpen(true);
  };

  const openEdit = (plan: any) => {
    setSelectedId(plan.id);
    form.reset({
      name: plan.name, description: plan.description, hourlyRatePercent: plan.hourlyRatePercent,
      durationHours: plan.durationHours, minAmount: plan.minAmount, maxAmount: plan.maxAmount,
      badge: plan.badge, active: plan.active, sortOrder: plan.sortOrder || 0
    });
    setSheetOpen(true);
  };

  const onSubmit = (data: z.infer<typeof planSchema>) => {
    if (selectedId) {
      updatePlan.mutate({ id: selectedId, data }, {
        onSuccess: () => {
          toast({ title: "Plan updated" });
          setSheetOpen(false);
          queryClient.invalidateQueries({ queryKey: getAdminListPlansQueryKey() });
        },
        onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" })
      });
    } else {
      createPlan.mutate({ data }, {
        onSuccess: () => {
          toast({ title: "Plan created" });
          setSheetOpen(false);
          queryClient.invalidateQueries({ queryKey: getAdminListPlansQueryKey() });
        },
        onError: (err: any) => toast({ title: "Creation failed", description: err.message, variant: "destructive" })
      });
    }
  };

  return (
    <AdminLayout>
      <div className="p-8 space-y-6">
        <header className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Investment Plans</h1>
            <p className="text-muted-foreground mt-1">Configure available investment products</p>
          </div>
          <Button onClick={openCreate}><Plus className="w-4 h-4 mr-2" /> New Plan</Button>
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
                    <TableHead>Name / Description</TableHead>
                    <TableHead>Returns</TableHead>
                    <TableHead>Limits</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(plans || []).sort((a,b) => (a.sortOrder||0) - (b.sortOrder||0)).map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell className="font-mono text-muted-foreground">{plan.sortOrder}</TableCell>
                      <TableCell>
                        <div className="font-bold flex items-center gap-2">
                          {plan.name} {plan.badge && <Badge variant="secondary" className="text-[10px] h-4 px-1">{plan.badge}</Badge>}
                        </div>
                        <div className="text-xs text-muted-foreground max-w-[250px] truncate">{plan.description}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-bold text-secondary">{plan.hourlyRatePercent}%/hr</div>
                        <div className="text-xs text-muted-foreground">for {plan.durationHours}h</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-sm">{formatUSD(plan.minAmount)} - {plan.maxAmount ? formatUSD(plan.maxAmount) : '∞'}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={plan.active ? "default" : "secondary"}>
                          {plan.active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openEdit(plan)}>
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
          <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto">
            <SheetHeader className="mb-6">
              <SheetTitle>{selectedId ? "Edit Plan" : "Create Plan"}</SheetTitle>
              <SheetDescription>Configure the investment parameters.</SheetDescription>
            </SheetHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem className="col-span-2"><FormLabel>Plan Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="description" render={({ field }) => (
                    <FormItem className="col-span-2"><FormLabel>Description</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="hourlyRatePercent" render={({ field }) => (
                    <FormItem><FormLabel>Hourly Rate (%)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="durationHours" render={({ field }) => (
                    <FormItem><FormLabel>Duration (Hours)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="minAmount" render={({ field }) => (
                    <FormItem><FormLabel>Min Amount (USD)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="maxAmount" render={({ field }) => (
                    <FormItem><FormLabel>Max Amount (Optional)</FormLabel><FormControl><Input type="number" step="0.01" value={field.value || ''} onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : null)} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="badge" render={({ field }) => (
                    <FormItem><FormLabel>Badge (Optional)</FormLabel><FormControl><Input placeholder="e.g. Popular" value={field.value || ''} onChange={e => field.onChange(e.target.value || null)} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="sortOrder" render={({ field }) => (
                    <FormItem><FormLabel>Sort Order</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="active" render={({ field }) => (
                    <FormItem className="col-span-2 flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5"><FormLabel>Active</FormLabel><div className="text-xs text-muted-foreground">Is this plan visible to users?</div></div>
                      <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                    </FormItem>
                  )} />
                </div>
                <SheetFooter className="mt-8">
                  <Button type="submit" className="w-full" disabled={createPlan.isPending || updatePlan.isPending}>
                    {(createPlan.isPending || updatePlan.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Save Plan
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
