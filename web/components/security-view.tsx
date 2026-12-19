"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Laptop,
  Mail,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, useSession } from "@/lib/auth-client";
import { apiFetch } from "@/lib/client-api";

type SessionItem = {
  id: string;
  token: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string | Date;
};

export function SecurityView({
  notice,
}: {
  notice?: "email-verified";
}) {
  const router = useRouter();
  const { data: session, refetch } = useSession();
  const twoFactorEnabled = Boolean(
    (session?.user as { twoFactorEnabled?: boolean } | undefined)?.twoFactorEnabled,
  );

  return (
    <>
      <PageHeader
        title="Beveiliging"
        description="Beheer je wachtwoord, e-mailadres, tweefactorauthenticatie en actieve sessies."
      />
      {notice === "email-verified" ? (
        <p className="mb-6 flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          Je nieuwe e-mailadres is bevestigd en is nu actief voor je account.
        </p>
      ) : null}
      <div className="grid gap-6">
        <TwoFactorCard
          enabled={twoFactorEnabled}
          onChanged={() => refetch()}
        />
        <ChangePasswordCard />
        <ChangeEmailCard currentEmail={session?.user.email ?? ""} />
        <SessionsCard email={session?.user.email ?? ""} onChanged={() => router.refresh()} />
      </div>
    </>
  );
}

function TwoFactorCard({ enabled, onChanged }: { enabled: boolean; onChanged: () => void }) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [setup, setSetup] = useState<{
    totpURI: string;
    backupCodes: string[];
    qrDataUrl: string;
  } | null>(null);
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);

  async function startSetup(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = await authClient.twoFactor.enable({ password });
    if (result.error) {
      setLoading(false);
      setError(
        result.error.code === "INVALID_PASSWORD"
          ? "Je wachtwoord is onjuist."
          : "Tweefactorauthenticatie instellen is mislukt. Probeer het opnieuw.",
      );
      return;
    }
    const data = result.data as { totpURI: string; backupCodes: string[] };
    const qrDataUrl = await QRCode.toDataURL(data.totpURI, { margin: 1, width: 192 });
    setSetup({ totpURI: data.totpURI, backupCodes: data.backupCodes, qrDataUrl });
    setLoading(false);
  }

  async function confirmSetup(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = await authClient.twoFactor.verifyTotp({ code });
    setLoading(false);
    if (result.error) {
      setError("De code is onjuist. Controleer de code in je authenticator-app.");
      return;
    }
    setBackupCodes(setup?.backupCodes ?? null);
    setSetup(null);
    setPassword("");
    setCode("");
    onChanged();
    toast.success("Tweefactorauthenticatie is ingeschakeld");
  }

  async function disable(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = await authClient.twoFactor.disable({ password });
    setLoading(false);
    if (result.error) {
      setError(
        result.error.code === "INVALID_PASSWORD"
          ? "Je wachtwoord is onjuist."
          : "Uitschakelen is mislukt. Probeer het opnieuw.",
      );
      return;
    }
    setPassword("");
    onChanged();
    toast.success("Tweefactorauthenticatie is uitgeschakeld");
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <CardTitle>Tweefactorauthenticatie (2FA)</CardTitle>
              <CardDescription>
                Extra beveiliging met een code uit je authenticator-app.
              </CardDescription>
            </div>
          </div>
          <Badge variant={enabled ? "green" : "outline"}>
            {enabled ? "Ingeschakeld" : "Uitgeschakeld"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        {backupCodes ? (
          <div className="grid gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-amber-900">
              <KeyRound className="size-4" /> Bewaar je back-upcodes op een veilige plek
            </p>
            <p className="text-xs leading-relaxed text-amber-800">
              Met deze codes kun je toch inloggen als je je authenticator-app kwijt bent. Elke code is eenmalig te gebruiken. Je ziet ze nu voor het laatst.
            </p>
            <ul className="grid grid-cols-2 gap-2 font-mono text-sm text-amber-950">
              {backupCodes.map((backupCode) => (
                <li key={backupCode} className="rounded-md bg-white/70 px-2 py-1">{backupCode}</li>
              ))}
            </ul>
            <Button variant="outline" size="sm" onClick={() => setBackupCodes(null)}>
              Ik heb ze veilig bewaard
            </Button>
          </div>
        ) : null}

        {setup ? (
          <form onSubmit={confirmSetup} className="grid gap-4 rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-medium text-slate-900">1. Scan de QR-code met je authenticator-app</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qrDataUrl} alt="QR-code voor authenticator-app" className="size-48 rounded-lg border border-slate-200" />
            <p className="text-xs text-slate-500">
              Kan je niet scannen? Gebruik de code: <span className="font-mono">{new URL(setup.totpURI).searchParams.get("secret")}</span>
            </p>
            <p className="text-sm font-medium text-slate-900">2. Voer de 6-cijferige code in</p>
            <div className="grid gap-2">
              <Label htmlFor="setup-code">Verificatiecode</Label>
              <Input id="setup-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\s/g, ""))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" required />
            </div>
            {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" disabled={loading}>
                {loading ? <LoaderCircle className="animate-spin" /> : null}
                Activeren
              </Button>
              <Button type="button" variant="ghost" onClick={() => { setSetup(null); setError(""); }}>
                Annuleren
              </Button>
            </div>
          </form>
        ) : enabled ? (
          <form onSubmit={disable} className="grid gap-4">
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <CheckCircle2 className="size-4 text-emerald-600" />
              Je account is beveiligd met een authenticator-app.
            </p>
            <div className="grid gap-2">
              <Label htmlFor="disable-2fa-password">Wachtwoord om uit te schakelen</Label>
              <Input id="disable-2fa-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            </div>
            {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            <div>
              <Button type="submit" variant="destructive" disabled={loading}>
                {loading ? <LoaderCircle className="animate-spin" /> : <ShieldOff />}
                2FA uitschakelen
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={startSetup} className="grid gap-4">
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <Smartphone className="size-4" />
              Je hebt een authenticator-app nodig, zoals 2FAS, Aegis, Google Authenticator of 1Password.
            </p>
            <div className="grid gap-2">
              <Label htmlFor="enable-2fa-password">Bevestig met je wachtwoord</Label>
              <Input id="enable-2fa-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            </div>
            {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            <div>
              <Button type="submit" variant="primary" disabled={loading}>
                {loading ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}
                2FA instellen
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("De nieuwe wachtwoorden komen niet overeen.");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/api/account/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Je wachtwoord is gewijzigd. Andere apparaten zijn uitgelogd.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Wijzigen mislukt");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <KeyRound className="size-5" />
          </span>
          <div>
            <CardTitle>Wachtwoord wijzigen</CardTitle>
            <CardDescription>Andere apparaten worden na het wijzigen uitgelogd.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="current-password">Huidig wachtwoord</Label>
            <Input id="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="new-password">Nieuw wachtwoord</Label>
              <Input id="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" minLength={8} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm-new-password">Bevestig nieuw wachtwoord</Label>
              <Input id="confirm-new-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} required />
            </div>
          </div>
          {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
          <div>
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? <LoaderCircle className="animate-spin" /> : null}
              Wachtwoord wijzigen
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ChangeEmailCard({ currentEmail }: { currentEmail: string }) {
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await apiFetch("/api/account/change-email", {
        method: "POST",
        body: JSON.stringify({ newEmail, password }),
      });
      setSent(true);
      setPassword("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Wijzigen mislukt");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <Mail className="size-5" />
          </span>
          <div>
            <CardTitle>E-mailadres wijzigen</CardTitle>
            <CardDescription>
              Je huidige adres: <strong>{currentEmail}</strong>
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {sent ? (
          <div className="grid gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-brand-900">
              <CheckCircle2 className="size-4" /> Verificatiemail verzonden
            </p>
            <p className="text-sm leading-relaxed text-brand-800">
              Open de link in de e-mail die we naar <strong>{newEmail}</strong> hebben gestuurd om je nieuwe adres te bevestigen. Tot die tijd blijft je huidige adres actief. Je oude adres heeft een melding ontvangen.
            </p>
            <div>
              <Button variant="outline" size="sm" onClick={() => { setSent(false); setNewEmail(""); }}>
                Sluiten
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="new-email">Nieuw e-mailadres</Label>
              <Input id="new-email" type="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} autoComplete="email" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="change-email-password">Bevestig met je huidige wachtwoord</Label>
              <Input id="change-email-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            </div>
            {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            <div>
              <Button type="submit" variant="primary" disabled={loading}>
                {loading ? <LoaderCircle className="animate-spin" /> : null}
                Wijzigingsverzoek versturen
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function SessionsCard({ email, onChanged }: { email: string; onChanged: () => void }) {
  const [sessions, setSessions] = useState<SessionItem[] | null>(null);
  const [error, setError] = useState("");
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthPassword, setReauthPassword] = useState("");
  const [reauthLoading, setReauthLoading] = useState(false);

  const applySessionsResult = useCallback(
    (result: { data: unknown; error: { code?: string } | null }) => {
      if (result.error) {
        if (result.error.code === "SESSION_NOT_FRESH") {
          // Session listing requires a recent sign-in; ask for re-authentication.
          setNeedsReauth(true);
          return;
        }
        setError("Sessies laden is mislukt. Ververs de pagina.");
        return;
      }
      setNeedsReauth(false);
      setSessions((result.data as SessionItem[]) ?? []);
    },
    [],
  );

  const load = useCallback(async () => {
    applySessionsResult(await authClient.listSessions());
  }, [applySessionsResult]);

  useEffect(() => {
    let active = true;
    authClient
      .listSessions()
      .then((result) => {
        if (active) applySessionsResult(result);
      })
      .catch(() => {
        if (active) setError("Sessies laden is mislukt. Ververs de pagina.");
      });
    return () => {
      active = false;
    };
  }, [applySessionsResult]);

  async function reauthenticate(event: FormEvent) {
    event.preventDefault();
    setReauthLoading(true);
    setError("");
    // Signing in again creates a fresh session, which unlocks session management.
    const result = await authClient.signIn.email({ email, password: reauthPassword });
    setReauthLoading(false);
    if (result.error) {
      setError("Je wachtwoord is onjuist.");
      return;
    }
    setReauthPassword("");
    await load();
  }

  async function revoke(token: string) {
    const result = await authClient.revokeSession({ token });
    if (result.error) {
      toast.error("Sessie intrekken is mislukt");
      return;
    }
    toast.success("Sessie ingetrokken");
    await load();
    onChanged();
  }

  async function revokeOthers() {
    const result = await authClient.revokeOtherSessions();
    if (result.error) {
      toast.error("Andere sessies intrekken is mislukt");
      return;
    }
    toast.success("Alle andere apparaten zijn uitgelogd");
    await load();
    onChanged();
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Laptop className="size-5" />
            </span>
            <div>
              <CardTitle>Actieve sessies</CardTitle>
              <CardDescription>Apparaten waarop je bent ingelogd.</CardDescription>
            </div>
          </div>
          {sessions && sessions.length > 1 ? (
            <Button variant="outline" size="sm" onClick={revokeOthers}>
              Log overal uit
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-3">
        {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        {needsReauth ? (
          <form onSubmit={reauthenticate} className="grid gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm text-amber-900">
              Voor je veiligheid moet je je wachtwoord opnieuw invoeren om je sessies te beheren.
            </p>
            <div className="grid gap-2">
              <Label htmlFor="reauth-password">Wachtwoord</Label>
              <Input id="reauth-password" type="password" value={reauthPassword} onChange={(event) => setReauthPassword(event.target.value)} autoComplete="current-password" required />
            </div>
            <div>
              <Button type="submit" variant="primary" size="sm" disabled={reauthLoading}>
                {reauthLoading ? <LoaderCircle className="animate-spin" /> : null}
                Opnieuw verifiëren
              </Button>
            </div>
          </form>
        ) : null}
        {sessions === null && !needsReauth ? (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <LoaderCircle className="size-4 animate-spin" /> Sessies laden…
          </p>
        ) : sessions !== null && sessions.length === 0 ? (
          <p className="text-sm text-slate-500">Geen actieve sessies gevonden.</p>
        ) : sessions !== null ? (
          <ul className="grid gap-2">
            {sessions.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {item.userAgent ?? "Onbekend apparaat"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(item.createdAt).toLocaleString("nl-NL")}
                    {item.ipAddress ? ` · ${item.ipAddress}` : ""}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => revoke(item.token)}>
                  Intrekken
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}
