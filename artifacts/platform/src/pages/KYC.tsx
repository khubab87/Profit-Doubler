import { useState, useRef, useCallback } from "react";
import { UserLayout } from "@/components/layout/UserLayout";
import {
  useGetKycStatus,
  useSubmitKyc,
  getGetKycStatusQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  CheckCircle2,
  Clock,
  XCircle,
  Upload,
  CreditCard,
  Camera,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  BadgeCheck,
  User,
  MapPin,
  FileText,
  Hash,
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function uploadFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${BASE}/api/upload`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(err.error ?? "Upload failed");
  }
  const data = await res.json() as { url: string };
  return data.url;
}

const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Argentina", "Australia", "Austria", "Azerbaijan",
  "Bahrain", "Bangladesh", "Belarus", "Belgium", "Bolivia", "Brazil", "Bulgaria",
  "Cambodia", "Cameroon", "Canada", "Chile", "China", "Colombia", "Croatia", "Czech Republic",
  "Denmark", "Dominican Republic", "Ecuador", "Egypt", "Ethiopia",
  "Finland", "France", "Georgia", "Germany", "Ghana", "Greece", "Guatemala",
  "Hungary", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy",
  "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya", "Kuwait",
  "Lebanon", "Libya", "Lithuania", "Malaysia", "Mexico", "Morocco", "Myanmar",
  "Nepal", "Netherlands", "New Zealand", "Nigeria", "Norway", "Oman",
  "Pakistan", "Palestine", "Panama", "Peru", "Philippines", "Poland", "Portugal",
  "Qatar", "Romania", "Russia", "Saudi Arabia", "Senegal", "Serbia", "Singapore",
  "Slovakia", "Somalia", "South Africa", "South Korea", "Spain", "Sri Lanka", "Sudan", "Sweden", "Switzerland",
  "Syria", "Taiwan", "Tanzania", "Thailand", "Tunisia", "Turkey", "Uganda",
  "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan",
  "Venezuela", "Vietnam", "Yemen", "Zimbabwe",
];

const ID_TYPES = [
  { value: "national_id", label: "National ID Card" },
  { value: "passport", label: "Passport" },
  { value: "driving_license", label: "Driving License" },
  { value: "cnic", label: "CNIC (Pakistan)" },
  { value: "voter_id", label: "Voter ID" },
];

type DocSlot = { label: string; icon: React.ReactNode; hint: string };

const SLOTS: DocSlot[] = [
  { label: "ID Front", icon: <CreditCard className="w-6 h-6" />, hint: "Front side of your ID document" },
  { label: "ID Back", icon: <RotateCcw className="w-6 h-6" />, hint: "Back side of your ID document" },
  { label: "Selfie", icon: <Camera className="w-6 h-6" />, hint: "Clear face photo, no sunglasses" },
];

type SlotState = { preview: string | null; objectPath: string | null; uploading: boolean; error: string | null };
const emptySlot = (): SlotState => ({ preview: null, objectPath: null, uploading: false, error: null });

export default function KYC() {
  const { data: kyc, isLoading } = useGetKycStatus();
  const submitKyc = useSubmitKyc();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [country, setCountry] = useState("");
  const [idType, setIdType] = useState("");
  const [idNumber, setIdNumber] = useState("");

  const [slots, setSlots] = useState<[SlotState, SlotState, SlotState]>([emptySlot(), emptySlot(), emptySlot()]);
  const fileRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];

  const updateSlot = (idx: number, patch: Partial<SlotState>) => {
    setSlots((prev) => {
      const next = [...prev] as [SlotState, SlotState, SlotState];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleFileChange = useCallback(async (idx: number, file: File) => {
    if (file.size > 10 * 1024 * 1024) { updateSlot(idx, { error: "File too large (max 10 MB)" }); return; }
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      updateSlot(idx, { error: "Only JPG, PNG, or WEBP accepted" }); return;
    }
    const preview = URL.createObjectURL(file);
    updateSlot(idx, { preview, uploading: true, error: null, objectPath: null });
    try {
      const objectPath = await uploadFile(file);
      updateSlot(idx, { uploading: false, objectPath });
    } catch {
      updateSlot(idx, { uploading: false, error: "Upload failed. Try again." });
    }
  }, []);

  const allDocsReady = slots[0].objectPath && slots[1].objectPath && slots[2].objectPath;

  const handleSubmit = () => {
    if (!slots[0].objectPath || !slots[1].objectPath || !slots[2].objectPath) return;
    submitKyc.mutate(
      {
        data: {
          fullName: fullName.trim() || undefined,
          country: country || undefined,
          idType: idType || undefined,
          idNumber: idNumber.trim() || undefined,
          idFrontPath: slots[0].objectPath!,
          idBackPath: slots[1].objectPath!,
          selfiePath: slots[2].objectPath!,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "KYC submitted", description: "We'll review your documents shortly." });
          queryClient.invalidateQueries({ queryKey: getGetKycStatusQueryKey() });
          setSlots([emptySlot(), emptySlot(), emptySlot()]);
          setFullName(""); setCountry(""); setIdType(""); setIdNumber("");
        },
        onError: (err: any) =>
          toast({ title: "Submission failed", description: err?.message ?? "Please try again", variant: "destructive" }),
      },
    );
  };

  const status = kyc?.status ?? "not_submitted";
  const canSubmit = status === "not_submitted" || status === "rejected";

  return (
    <UserLayout>
      <div className="flex-1 bg-background">
        {/* Premium Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-violet-600 to-purple-700 pt-10 pb-24 px-4">
          <div className="absolute inset-0 opacity-20">
            <div className="absolute top-0 left-1/4 w-48 h-48 bg-white rounded-full blur-3xl" />
            <div className="absolute bottom-0 right-0 w-32 h-32 bg-white rounded-full blur-3xl" />
          </div>
          <div className="relative flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">KYC Verification</h1>
              <p className="text-white/70 text-xs mt-0.5">Verify your identity to unlock full access</p>
            </div>
          </div>
        </div>

        {/* Status card overlapping header */}
        <div className="px-4 -mt-14 relative z-10 mb-4">
          {isLoading ? (
            <div className="h-20 bg-muted animate-pulse rounded-2xl" />
          ) : (
            <Card className="shadow-xl border border-border/60">
              <CardContent className="p-4 flex items-center gap-3">
                <div className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
                  status === "approved" ? "bg-emerald-500/10 text-emerald-400"
                  : status === "pending" ? "bg-amber-500/10 text-amber-400"
                  : status === "rejected" ? "bg-red-500/10 text-red-400"
                  : "bg-blue-500/10 text-blue-400"
                )}>
                  {status === "approved" ? <BadgeCheck className="w-6 h-6" />
                    : status === "pending" ? <Clock className="w-6 h-6" />
                    : status === "rejected" ? <XCircle className="w-6 h-6" />
                    : <ShieldCheck className="w-6 h-6" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm">
                    {status === "approved" ? "Identity Verified"
                      : status === "pending" ? "Under Review"
                      : status === "rejected" ? "Verification Failed"
                      : "Not Submitted"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {status === "approved"
                      ? kyc?.reviewedAt ? `Verified ${new Date(kyc.reviewedAt).toLocaleDateString()}` : "Your account is fully verified"
                      : status === "pending"
                      ? `Submitted ${kyc?.submittedAt ? new Date(kyc.submittedAt).toLocaleDateString() : "recently"} · 24–48 hrs review`
                      : status === "rejected"
                      ? "Please resubmit with clearer documents"
                      : "Upload documents below to get verified"}
                  </p>
                </div>
                <Badge
                  className={cn(
                    "shrink-0 text-xs",
                    status === "approved" ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : status === "pending" ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                    : status === "rejected" ? "bg-red-500/15 text-red-400 border-red-500/30"
                    : "bg-muted text-muted-foreground border-border"
                  )}
                  variant="outline"
                >
                  {status === "approved" ? "Approved" : status === "pending" ? "Pending" : status === "rejected" ? "Rejected" : "Not Submitted"}
                </Badge>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="px-4 pb-6 space-y-3">
          {/* Rejection reason */}
          {status === "rejected" && kyc?.rejectionReason && (
            <div className="flex items-start gap-3 p-4 bg-red-500/10 rounded-2xl border border-red-500/20">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-400">Reason for rejection</p>
                <p className="text-xs text-muted-foreground mt-1">{kyc.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Approved state */}
          {status === "approved" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-emerald-500/30 bg-emerald-500/5">
                <CardContent className="p-6 text-center">
                  <div className="w-16 h-16 bg-emerald-500/15 rounded-full flex items-center justify-center mx-auto mb-3">
                    <BadgeCheck className="w-8 h-8 text-emerald-400" />
                  </div>
                  <p className="font-bold text-lg text-emerald-400">You're Verified!</p>
                  <p className="text-muted-foreground text-sm mt-1">
                    Your identity has been confirmed. You have full access to all platform features.
                  </p>
                  {kyc?.fullName && (
                    <p className="text-xs text-muted-foreground mt-2">Verified as <span className="font-semibold text-foreground">{kyc.fullName}</span></p>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Pending state */}
          {status === "pending" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-amber-500/30 bg-amber-500/5">
                <CardContent className="p-6 text-center">
                  <div className="w-16 h-16 bg-amber-500/15 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Clock className="w-8 h-8 text-amber-400" />
                  </div>
                  <p className="font-bold text-lg text-amber-400">Reviewing Your Documents</p>
                  <p className="text-muted-foreground text-sm mt-1">
                    Our team is checking your submission. You'll receive a notification once complete.
                  </p>
                  {kyc?.fullName && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Submitted for <span className="font-semibold text-foreground">{kyc.fullName}</span>
                    </p>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Upload form */}
          {canSubmit && (
            <>
              {/* Personal details */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <User className="w-4 h-4 text-primary" /> Personal Details
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Enter your details exactly as they appear on your ID document.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label htmlFor="kyc-fullname" className="text-xs flex items-center gap-1.5 mb-1.5">
                      <User className="w-3 h-3" /> Full Name
                    </Label>
                    <Input
                      id="kyc-fullname"
                      placeholder="As on your ID document"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="kyc-country" className="text-xs flex items-center gap-1.5 mb-1.5">
                      <MapPin className="w-3 h-3" /> Country
                    </Label>
                    <select
                      id="kyc-country"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ring-offset-background"
                    >
                      <option value="">Select your country</option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="kyc-idtype" className="text-xs flex items-center gap-1.5 mb-1.5">
                      <FileText className="w-3 h-3" /> ID Type
                    </Label>
                    <select
                      id="kyc-idtype"
                      value={idType}
                      onChange={(e) => setIdType(e.target.value)}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ring-offset-background"
                    >
                      <option value="">Select ID type</option>
                      {ID_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="kyc-idnumber" className="text-xs flex items-center gap-1.5 mb-1.5">
                      <Hash className="w-3 h-3" /> ID Number
                    </Label>
                    <Input
                      id="kyc-idnumber"
                      placeholder="Enter your ID number"
                      value={idNumber}
                      onChange={(e) => setIdNumber(e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Document uploads */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Upload className="w-4 h-4 text-primary" /> Upload Documents
                  </CardTitle>
                  <CardDescription className="text-xs">
                    All 3 are required · JPG, PNG or WEBP · Max 10 MB each
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {SLOTS.map((slot, idx) => {
                    const s = slots[idx];
                    return (
                      <div key={idx}>
                        <input
                          ref={fileRefs[idx]}
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileChange(idx, f);
                            e.target.value = "";
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => fileRefs[idx].current?.click()}
                          disabled={s.uploading}
                          className={cn(
                            "w-full flex items-center gap-3 p-3 rounded-xl border-2 border-dashed transition-all text-left",
                            s.objectPath
                              ? "border-emerald-500/40 bg-emerald-500/5"
                              : s.error
                              ? "border-red-500/40 bg-red-500/5"
                              : "border-border hover:border-primary/40 hover:bg-muted/20",
                          )}
                        >
                          <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 flex items-center justify-center bg-muted/50">
                            {s.preview ? (
                              <img src={s.preview} alt={slot.label} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-muted-foreground">{slot.icon}</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm">{slot.label}</p>
                            <p className="text-xs text-muted-foreground">{slot.hint}</p>
                            {s.error && <p className="text-xs text-red-400 mt-0.5">{s.error}</p>}
                          </div>
                          <div className="shrink-0">
                            {s.uploading ? (
                              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                            ) : s.objectPath ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                            ) : (
                              <Upload className="w-5 h-5 text-muted-foreground" />
                            )}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              {/* Progress indicator */}
              <div className="flex gap-2">
                {[
                  { label: "Personal Details", done: !!(fullName && country && idType && idNumber) },
                  { label: "Documents", done: !!allDocsReady },
                ].map((step, i) => (
                  <div key={i} className={cn(
                    "flex-1 flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl",
                    step.done ? "bg-emerald-500/10 text-emerald-400" : "bg-muted/40 text-muted-foreground"
                  )}>
                    {step.done
                      ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      : <div className="w-3.5 h-3.5 rounded-full border border-current shrink-0" />}
                    {step.label}
                  </div>
                ))}
              </div>

              <Button
                className="w-full bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white font-semibold"
                size="lg"
                onClick={handleSubmit}
                disabled={!allDocsReady || submitKyc.isPending}
              >
                {submitKyc.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4 mr-2" />
                )}
                Submit KYC Verification
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Your documents are encrypted and stored securely. We never share your information.
              </p>
            </>
          )}

          {/* Why verify */}
          <Card className="bg-muted/20">
            <CardContent className="p-4 space-y-2">
              <p className="text-sm font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary" />
                Why verify your identity?
              </p>
              <ul className="text-xs text-muted-foreground space-y-1.5">
                {[
                  "Required for processing withdrawals when KYC is enabled",
                  "Protects your account from unauthorized access",
                  "Ensures compliance with platform regulations",
                  "Increases your account trust level and withdrawal limits",
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3 h-3 text-primary/60 shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </UserLayout>
  );
}
