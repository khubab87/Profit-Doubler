import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useAdminGetSettings,
  useAdminUpdateSettings,
  getAdminGetSettingsQueryKey,
} from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save, ShieldCheck, Ban, ArrowUpFromLine, SendHorizonal, Clock, Users } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useEffect } from "react";

const settingsSchema = z.object({
  siteName: z.string().min(1, "Site name is required"),
  supportEmail: z.string().email(),
  telegramUrl: z
    .string()
    .url("Must be a valid URL (e.g. https://t.me/yourchannel)")
    .or(z.literal(""))
    .optional(),
  whatsappUrl: z
    .string()
    .url("Must be a valid URL (e.g. https://wa.me/15551234567)")
    .or(z.literal(""))
    .optional(),
  telegramGroupUrl: z
    .string()
    .url("Must be a valid URL (e.g. https://t.me/yourcommunity)")
    .or(z.literal(""))
    .optional(),
  dailyCheckinAmount: z.coerce.number().min(0),
  minDeposit: z.coerce.number().min(0),
  minWithdrawal: z.coerce.number().min(0),
  referralBonusPercent: z.coerce.number().min(0).max(100),
  depositReferralBonusPercent: z.coerce.number().min(0).max(100),
  referralEnabled: z.boolean(),
  withdrawalNotice: z.string(),
  depositRules: z.string(),
  withdrawalRules: z.string(),
  kycRequired: z.boolean(),
  withdrawalsEnabled: z.boolean(),
  transfersEnabled: z.boolean(),
  withdrawalWindowStart: z.string(),
  withdrawalWindowEnd: z.string(),
});

export default function AdminSettings() {
  const { data: settings, isLoading } = useAdminGetSettings({
    query: { queryKey: getAdminGetSettingsQueryKey() },
  });
  const updateSettings = useAdminUpdateSettings();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema) as any,
    defaultValues: {
      siteName: "",
      supportEmail: "",
      telegramUrl: "",
      whatsappUrl: "",
      telegramGroupUrl: "",
      dailyCheckinAmount: 0,
      minDeposit: 10,
      minWithdrawal: 0,
      referralBonusPercent: 5,
      depositReferralBonusPercent: 4,
      referralEnabled: true,
      withdrawalNotice: "",
      depositRules: "",
      withdrawalRules: "",
      kycRequired: false,
      withdrawalsEnabled: true,
      transfersEnabled: true,
      withdrawalWindowStart: "",
      withdrawalWindowEnd: "",
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        siteName: settings.siteName,
        supportEmail: settings.supportEmail,
        telegramUrl: settings.telegramUrl || "",
        whatsappUrl: settings.whatsappUrl || "",
        telegramGroupUrl: settings.telegramGroupUrl || "",
        dailyCheckinAmount: settings.dailyCheckinAmount,
        minDeposit: settings.minDeposit,
        minWithdrawal: settings.minWithdrawal,
        referralBonusPercent: settings.referralBonusPercent,
        depositReferralBonusPercent: settings.depositReferralBonusPercent ?? 4,
        referralEnabled: settings.referralEnabled ?? true,
        withdrawalNotice: settings.withdrawalNotice || "",
        depositRules: settings.depositRules || "",
        withdrawalRules: settings.withdrawalRules || "",
        kycRequired: settings.kycRequired ?? false,
        withdrawalsEnabled: settings.withdrawalsEnabled ?? true,
        transfersEnabled: settings.transfersEnabled ?? true,
        withdrawalWindowStart: settings.withdrawalWindowStart || "",
        withdrawalWindowEnd: settings.withdrawalWindowEnd || "",
      });
    }
  }, [settings, form]);

  const onSubmit = (data: z.infer<typeof settingsSchema>) => {
    updateSettings.mutate(
      { data },
      {
        onSuccess: () => {
          toast({ title: "Settings updated successfully" });
          queryClient.invalidateQueries({
            queryKey: getAdminGetSettingsQueryKey(),
          });
        },
        onError: (err: any) =>
          toast({
            title: "Update failed",
            description: err.message,
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-4xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">Platform Settings</h1>
          <p className="text-muted-foreground mt-1">
            Configure global application parameters
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>General Configuration</CardTitle>
            <CardDescription>
              Changes apply immediately across the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
            ) : (
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-6"
                >
                  <div className="grid md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="siteName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Site Name</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="supportEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Support Email</FormLabel>
                          <FormControl>
                            <Input type="email" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="telegramUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Telegram Support URL</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="https://t.me/yourchannel"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Shown on the Support page.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="whatsappUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>WhatsApp Support URL</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="https://wa.me/15551234567"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Shown on the Support page.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="telegramGroupUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Telegram Community Group URL</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="https://t.me/yourcommunity"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Link to the public investor community group.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="dailyCheckinAmount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Daily Check-in Reward (USD)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="minDeposit"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Minimum Deposit (USD)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" min="0" {...field} />
                          </FormControl>
                          <FormDescription>
                            Users cannot submit deposits below this amount.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="minWithdrawal"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Minimum Withdrawal (USD)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="referralBonusPercent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Investment Commission (%)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" min="0" max="100" {...field} />
                          </FormControl>
                          <FormDescription>
                            % of investment profit credited to the referrer as commission.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="depositReferralBonusPercent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Deposit Referral Bonus (%)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" min="0" max="100" {...field} />
                          </FormControl>
                          <FormDescription>
                            % of each approved deposit credited to referrer's referral balance.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* ─── Referral Program Controls ─── */}
                  <div className="border rounded-xl overflow-hidden">
                    <div className="bg-muted/50 px-4 py-3 border-b">
                      <p className="font-semibold text-sm flex items-center gap-2">
                        <Users className="w-4 h-4 text-primary" />
                        Referral Program
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">Control whether the referral system is active</p>
                    </div>
                    <div className="p-4">
                      <FormField
                        control={form.control}
                        name="referralEnabled"
                        render={({ field }) => (
                          <FormItem className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                              <FormLabel className="text-base">Referral Program Enabled</FormLabel>
                              <FormDescription>
                                When off, no referral bonuses are credited on deposits.
                              </FormDescription>
                            </div>
                            <FormControl>
                              <Switch checked={field.value} onCheckedChange={field.onChange} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  <FormField
                    control={form.control}
                    name="depositRules"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Deposit Rules</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="e.g. Send only USDT (TRC-20). Deposits below $10 will not be credited."
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Shown to users on the Deposit page.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="withdrawalRules"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Withdrawal Rules</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="e.g. Withdrawals are processed within 24 hours. A 2% network fee applies."
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Shown to users on the Withdraw page.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="withdrawalNotice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Legacy Withdrawal Notice</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Optional short notice."
                            className="min-h-[80px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="kycRequired"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-xl border p-4 gap-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-primary" />
                            Require KYC for Withdrawals
                          </FormLabel>
                          <FormDescription>
                            When enabled, users must complete identity verification before they can submit withdrawal requests.
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {/* ─── Platform Lock Controls ─── */}
                  <div className="border rounded-xl overflow-hidden">
                    <div className="bg-muted/50 px-4 py-3 border-b">
                      <p className="font-semibold text-sm flex items-center gap-2">
                        <Ban className="w-4 h-4 text-destructive" />
                        Platform Lock Controls
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">Instantly enable/disable features platform-wide</p>
                    </div>
                    <div className="p-4 space-y-4">
                      <FormField
                        control={form.control}
                        name="withdrawalsEnabled"
                        render={({ field }) => (
                          <FormItem className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                              <FormLabel className="text-base flex items-center gap-2">
                                <ArrowUpFromLine className="w-4 h-4 text-primary" />
                                Withdrawals Enabled
                              </FormLabel>
                              <FormDescription>
                                When off, all users receive "temporarily unavailable" and cannot submit withdrawal requests.
                              </FormDescription>
                            </div>
                            <FormControl>
                              <Switch checked={field.value} onCheckedChange={field.onChange} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="transfersEnabled"
                        render={({ field }) => (
                          <FormItem className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                              <FormLabel className="text-base flex items-center gap-2">
                                <SendHorizonal className="w-4 h-4 text-primary" />
                                Transfers Enabled
                              </FormLabel>
                              <FormDescription>
                                When off, all users receive "temporarily unavailable" and cannot send transfers to other users.
                              </FormDescription>
                            </div>
                            <FormControl>
                              <Switch checked={field.value} onCheckedChange={field.onChange} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  {/* ─── Withdrawal Time Window ─── */}
                  <div className="border rounded-xl overflow-hidden">
                    <div className="bg-muted/50 px-4 py-3 border-b">
                      <p className="font-semibold text-sm flex items-center gap-2">
                        <Clock className="w-4 h-4 text-primary" />
                        Withdrawal Time Window
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Restrict withdrawals to specific hours (server timezone). Leave both empty for no restriction.
                      </p>
                    </div>
                    <div className="p-4 grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="withdrawalWindowStart"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Start Time (HH:MM)</FormLabel>
                            <FormControl>
                              <Input type="time" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="withdrawalWindowEnd"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>End Time (HH:MM)</FormLabel>
                            <FormControl>
                              <Input type="time" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  <Button type="submit" disabled={updateSettings.isPending}>
                    {updateSettings.isPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Save Settings
                  </Button>
                </form>
              </Form>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
