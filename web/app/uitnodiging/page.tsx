"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, MailWarning } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/client-api";

type InvitationInfo = {
  organizationName: string;
  email: string;
  role: string;
  roleLabel: string;
  expiresAt: string;
};

function InvitationAccept() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [info, setInfo] = useState<InvitationInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState<{ organizationName: string } | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiFetch<InvitationInfo>(`/api/organization/invitations/accept?token=${encodeURIComponent(token)}`)
      .then(setInfo)
      .catch((err) => setError(err instanceof Error ? err.message : "Uitnodiging laden mislukt"));
  }, [token]);

  async function accept() {
    setAccepting(true);
    setNeedsLogin(false);
    try {
      const result = await apiFetch<{ organizationName: string }>("/api/organization/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      setAccepted({ organizationName: result.organizationName });
      toast.success(`Je bent nu lid van ${result.organizationName}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Accepteren mislukt";
      if (/log in|inloggen/i.test(message) || /authenticatie|sessie/i.test(message)) {
        setNeedsLogin(true);
      } else {
        toast.error(message, { duration: 7000 });
      }
    } finally {
      setAccepting(false);
    }
  }

  if (accepted) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-emerald-600" /> Uitnodiging geaccepteerd</CardTitle>
          <CardDescription>Je bent nu lid van {accepted.organizationName}.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="primary" asChild><Link href="/organisatie">Naar je organisatie</Link></Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Uitnodiging accepteren</CardTitle>
        <CardDescription>Je bent uitgenodigd om lid te worden van een organisatie op Diploboard.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!token ? (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <MailWarning className="mt-0.5 size-4 shrink-0" /> Deze link is onvolledig. Open de uitnodiging via de link in je e-mail.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <MailWarning className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
        ) : null}
        {info ? (
          <>
            <dl className="grid gap-2 rounded-xl border border-slate-200 p-4 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-slate-500">Organisatie</dt><dd className="font-medium">{info.organizationName}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-500">Rol</dt><dd className="font-medium">{info.roleLabel}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-500">E-mailadres</dt><dd className="font-medium">{info.email}</dd></div>
            </dl>
            {needsLogin ? (
              <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-medium">Log eerst in met {info.email}.</p>
                <p className="mt-1">Heb je nog geen account? Registreer je eerst met dit e-mailadres en open daarna deze link opnieuw via je e-mail.</p>
                <div className="mt-3 flex gap-2">
                  <Button variant="primary" asChild><Link href="/login">Inloggen</Link></Button>
                  <Button variant="outline" asChild><Link href="/login?mode=register">Account aanmaken</Link></Button>
                </div>
              </div>
            ) : (
              <Button variant="primary" onClick={accept} disabled={accepting}>
                {accepting ? <LoaderCircle className="animate-spin" /> : null}
                Uitnodiging accepteren
              </Button>
            )}
            <p className="text-xs text-slate-500">
              Door te accepteren word je lid met de rol {info.roleLabel}. Zonder acceptatie wordt er niets toegevoegd.
            </p>
          </>
        ) : !error && token ? (
          <p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin" /> Uitnodiging laden…</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default function InvitationPage() {
  return (
    <AuthLayout title="Uitnodiging">
      <Suspense fallback={<p className="text-sm text-slate-500">Laden…</p>}>
        <InvitationAccept />
      </Suspense>
    </AuthLayout>
  );
}
