import { AdminLayout } from "@/components/layout/AdminLayout";
import { useAdminListTickets, useAdminUpdateTicket, getAdminListTicketsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, MessageSquare, Send } from "lucide-react";

export default function AdminTickets() {
  const [statusFilter, setStatusFilter] = useState("all");
  const { data: tickets, isLoading } = useAdminListTickets({ query: { queryKey: getAdminListTicketsQueryKey() }});
  const update = useAdminUpdateTicket();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selected, setSelected] = useState<any>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [status, setStatus] = useState("");

  const filteredTickets = tickets?.filter(t => statusFilter === "all" ? true : t.status === statusFilter) || [];

  const openReview = (ticket: any) => {
    setSelected(ticket);
    setReply(ticket.reply || "");
    setStatus(ticket.status);
    setSheetOpen(true);
  };

  const handleUpdate = () => {
    if (!selected) return;
    update.mutate({
      id: selected.id,
      data: { reply: reply || undefined, status }
    }, {
      onSuccess: () => {
        toast({ title: "Ticket updated" });
        setSheetOpen(false);
        queryClient.invalidateQueries({ queryKey: getAdminListTicketsQueryKey() });
      },
      onError: (err: any) => {
        toast({ title: "Update failed", description: err.message, variant: "destructive" });
      }
    });
  };

  const getStatusColor = (s: string) => {
    switch (s) {
      case "open": return "destructive";
      case "replied": return "default";
      case "closed": return "secondary";
      default: return "secondary";
    }
  };

  return (
    <AdminLayout>
      <div className="p-8 space-y-6">
        <header className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Support Tickets</h1>
            <p className="text-muted-foreground mt-1">Respond to user inquiries</p>
          </div>
          <div className="w-[180px]">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tickets</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="replied">Replied</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </header>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User / Date</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTickets.map((ticket) => (
                    <TableRow key={ticket.id}>
                      <TableCell>
                        <div className="font-medium">{ticket.userEmail}</div>
                        <div className="text-xs text-muted-foreground">{new Date(ticket.createdAt).toLocaleString()}</div>
                      </TableCell>
                      <TableCell className="font-bold">{ticket.subject}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(ticket.status)} className="capitalize">
                          {ticket.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openReview(ticket)}>
                          <MessageSquare className="w-4 h-4 mr-2" /> View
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
            {selected && (
              <>
                <SheetHeader className="mb-6">
                  <SheetTitle>Support Ticket</SheetTitle>
                  <SheetDescription>From: {selected.userEmail}</SheetDescription>
                </SheetHeader>
                
                <div className="space-y-6">
                  <div className="bg-muted p-4 rounded-xl border space-y-2">
                    <h3 className="font-bold text-lg">{selected.subject}</h3>
                    <p className="text-sm whitespace-pre-wrap">{selected.message}</p>
                  </div>

                  <div className="space-y-2 border-t pt-4">
                    <Label>Your Reply</Label>
                    <Textarea 
                      placeholder="Type response to user..." 
                      className="min-h-[150px]"
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Ticket Status</Label>
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="replied">Replied (Waiting for user)</SelectItem>
                        <SelectItem value="closed">Closed (Resolved)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <SheetFooter className="mt-8">
                    <Button 
                      className="w-full" 
                      onClick={handleUpdate}
                      disabled={update.isPending}
                    >
                      {update.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                      Update Ticket
                    </Button>
                  </SheetFooter>
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>
      </div>
    </AdminLayout>
  );
}
