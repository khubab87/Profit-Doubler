import { useState } from "react";
import { UserLayout } from "@/components/layout/UserLayout";
import {
  useGetPlatformSettings,
  useGetSupportContact,
  useListMyTickets,
  useCreateTicket,
  getListMyTicketsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  MessageCircle, Mail, Phone, Users, ChevronDown, ChevronUp,
  HeadphonesIcon, Send, Loader2, ExternalLink, HelpCircle,
  AlertCircle, CheckCircle2, Clock,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const FAQS = [
  { q: "How do I deposit funds?", a: "Go to Deposit → choose a payment method → enter your amount → submit the transaction hash after sending. Our team approves deposits within 1–24 hours." },
  { q: "How long do withdrawals take?", a: "Withdrawals are manually reviewed. Most are processed within 24 hours. You will receive a notification when your withdrawal is approved." },
  { q: "What is the minimum deposit?", a: "The minimum deposit amount is shown on the Deposit page. It may vary based on platform settings." },
  { q: "How does the referral program work?", a: "Share your unique referral link. When someone signs up and deposits, you earn a percentage of their deposit to your Referral Balance. Claim it anytime to your main wallet." },
  { q: "Why is my deposit still pending?", a: "Deposits require manual review. This can take up to 24 hours. If you submitted the correct transaction hash it will be approved. Contact support if it's been over 24 hours." },
  { q: "How do I withdraw my earnings?", a: "Go to Withdraw → enter your wallet address and amount → submit. Make sure your wallet address matches the selected network." },
  { q: "Is KYC required?", a: "KYC (identity verification) may be required before you can withdraw. Go to Profile → KYC to submit your documents." },
];

const CHANNELS = [
  { label: "General Support", desc: "Get help with account, deposits, and withdrawals", icon: HeadphonesIcon, color: "bg-blue-500/10 text-blue-500", type: "telegram" },
  { label: "Deposit Support", desc: "Issues with pending or rejected deposits", icon: MessageCircle, color: "bg-emerald-500/10 text-emerald-500", type: "whatsapp" },
  { label: "Withdrawal Support", desc: "Help with withdrawal requests", icon: Phone, color: "bg-amber-500/10 text-amber-500", type: "telegram" },
];

export default function Support() {
  const { data: settings } = useGetPlatformSettings();
  const { data: contact } = useGetSupportContact();
  const { data: tickets = [] } = useListMyTickets();
  const createTicket = useCreateTicket();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const telegramUrl = contact?.telegramUrl || settings?.telegramUrl || "";
  const whatsappUrl = contact?.whatsappUrl || settings?.whatsappUrl || "";
  const communityUrl = contact?.telegramGroupUrl || settings?.telegramGroupUrl || "";
  const supportEmail = contact?.supportEmail || settings?.supportEmail || "";

  const channelUrls = [
    telegramUrl,
    whatsappUrl,
    telegramUrl,
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast({ title: "Required fields missing", description: "Please fill in both subject and message.", variant: "destructive" });
      return;
    }
    createTicket.mutate(
      { data: { subject: subject.trim(), message: message.trim() } },
      {
        onSuccess: () => {
          toast({ title: "Ticket submitted!", description: "We'll respond as soon as possible." });
          setSubject(""); setMessage("");
          queryClient.invalidateQueries({ queryKey: getListMyTicketsQueryKey() });
        },
        onError: (err: any) => toast({ title: "Failed to submit", description: err.message, variant: "destructive" }),
      },
    );
  };

  const statusIcon = (status: string) => {
    if (status === "open") return <Clock className="w-3 h-3" />;
    if (status === "replied") return <CheckCircle2 className="w-3 h-3" />;
    return <CheckCircle2 className="w-3 h-3" />;
  };
  const statusColor = (status: string) =>
    status === "replied" ? "bg-secondary/10 text-secondary" : status === "closed" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary";

  return (
    <UserLayout>
      <div className="flex-1 overflow-y-auto pb-8">
        {/* Header */}
        <div className="bg-primary text-primary-foreground pt-12 pb-20 px-4 rounded-b-[2rem] shadow-md">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center">
              <HeadphonesIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Support Center</h1>
              <p className="text-sm text-primary-foreground/70">We're here to help you 24/7</p>
            </div>
          </div>
        </div>

        <div className="px-4 -mt-12 space-y-4">
          {/* Password Reset CTA */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="shadow-lg border-amber-500/20 bg-amber-500/5">
              <CardContent className="p-4">
                <div className="flex gap-3 items-start">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
                    <Phone className="w-5 h-5 text-amber-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-amber-600">Forgot your password?</p>
                    <p className="text-xs text-muted-foreground mt-1 mb-3 leading-relaxed">
                      Contact our support team via WhatsApp or email to reset your password. We'll verify your identity and help you regain access.
                    </p>
                    <div className="flex flex-col gap-2">
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 px-3 py-2.5 rounded-xl font-semibold text-sm text-white justify-center"
                          style={{ background: 'linear-gradient(135deg, #25D366, #128C7E)' }}
                        >
                          <MessageCircle className="w-4 h-4" />
                          Reset via WhatsApp
                          <ExternalLink className="w-3.5 h-3.5 ml-auto opacity-70" />
                        </a>
                      )}
                      {supportEmail && (
                        <a
                          href={`mailto:${supportEmail}?subject=Password%20Reset%20Request`}
                          className="flex items-center gap-2 px-3 py-2.5 rounded-xl font-semibold text-sm text-white justify-center"
                          style={{ background: 'linear-gradient(135deg, #EF4444, #DC2626)' }}
                        >
                          <Mail className="w-4 h-4" />
                          Reset via Email
                          <ExternalLink className="w-3.5 h-3.5 ml-auto opacity-70" />
                        </a>
                      )}
                      {!whatsappUrl && !supportEmail && (
                        <p className="text-xs text-muted-foreground text-center py-1">Support channels are being configured. Please check back soon.</p>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Support Channels */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="shadow-lg border-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Support Channels</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {CHANNELS.map(({ label, desc, icon: Icon, color, type }, i) => {
                  const url = channelUrls[i];
                  return (
                    <a
                      key={label}
                      href={url || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-xl border border-border transition-colors",
                        url ? "hover:bg-muted/50 cursor-pointer" : "opacity-50 pointer-events-none"
                      )}
                    >
                      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", color)}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">{label}</p>
                        <p className="text-xs text-muted-foreground">{desc}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          via {type === "telegram" ? "Telegram" : "WhatsApp"}
                        </p>
                      </div>
                      {url && <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />}
                    </a>
                  );
                })}
              </CardContent>
            </Card>
          </motion.div>

          {/* Community & Email */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Community & Email</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {communityUrl && (
                  <a href={communityUrl} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-muted/50 transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5 text-violet-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold">Investor Community</p>
                      <p className="text-xs text-muted-foreground">Join our Telegram group to connect with other investors</p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />
                  </a>
                )}
                {supportEmail && (
                  <a href={`mailto:${supportEmail}`}
                    className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-muted/50 transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center shrink-0">
                      <Mail className="w-5 h-5 text-rose-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold">Email Support</p>
                      <p className="text-xs text-muted-foreground truncate">{supportEmail}</p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />
                  </a>
                )}
                {!communityUrl && !supportEmail && (
                  <p className="text-sm text-muted-foreground text-center py-2">Contact channels coming soon</p>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* FAQ */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-primary" />
                  Frequently Asked Questions
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border">
                  {FAQS.map(({ q, a }, i) => (
                    <div key={i}>
                      <button
                        className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-muted/30 transition-colors"
                        onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      >
                        <span className="text-sm font-medium pr-3">{q}</span>
                        {openFaq === i ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
                      </button>
                      <AnimatePresence>
                        {openFaq === i && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <p className="px-4 pb-4 text-sm text-muted-foreground leading-relaxed">{a}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Submit ticket */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Send className="w-4 h-4 text-primary" />
                  Submit a Support Ticket
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <Label htmlFor="subject" className="text-sm">Subject</Label>
                    <Input id="subject" placeholder="Brief description of your issue" className="mt-1"
                      value={subject} onChange={(e) => setSubject(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="message" className="text-sm">Message</Label>
                    <Textarea id="message" placeholder="Describe your issue in detail..." className="mt-1 min-h-[100px]"
                      value={message} onChange={(e) => setMessage(e.target.value)} />
                  </div>
                  <Button type="submit" className="w-full" disabled={createTicket.isPending}>
                    {createTicket.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                    Submit Ticket
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.div>

          {/* My tickets */}
          {tickets.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">My Tickets</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-border">
                    {tickets.map((t) => (
                      <div key={t.id} className="px-4 py-3.5 flex items-start gap-3">
                        <div className={cn("flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium shrink-0 mt-0.5", statusColor(t.status))}>
                          {statusIcon(t.status)}
                          {t.status}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{t.subject}</p>
                          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{t.message}</p>
                          {t.reply && (
                            <div className="mt-2 p-2 bg-secondary/10 rounded-lg">
                              <p className="text-xs font-medium text-secondary mb-0.5">Support Reply:</p>
                              <p className="text-xs text-muted-foreground">{t.reply}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      </div>
    </UserLayout>
  );
}
