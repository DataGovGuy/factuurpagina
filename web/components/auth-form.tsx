"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  LoaderCircle,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, signIn, signUp } from "@/lib/auth-client";

type View = "form" | "check-email" | "verify-required" | "two-factor";

/**
 * Maps engine error codes to safe, generic Dutch messages. Raw engine
 * messages are never shown: they must not reveal whether an account exists.
 */
function safeErrorMessage(code: string | undefined, fallback: string) {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
      return "E-mailadres of wachtwoord is onjuist.";
    case "ACCOUNT_TEMPORARILY_LOCKED":
      return "Te veel mislukte pogingen. Probeer het over 15 minuten opnieuw.";
    case "TOO_MANY_REQUESTS":
      return "Te veel verzoeken. Probeer het later opnieuw.";
    case "USER_ALREADY_EXISTS":
      return "Er bestaat al een account met dit e-mailadres. Log in of reset je wachtwoord.";
    case "INVALID_TOKEN":
      return "Deze link is ongeldig of verlopen. Vraag een nieuwe aan.";
    default:
      return fallback;
  }
}

export function AuthForm({
  notice,
  initialMode,
}: {
  notice?: "verified" | "reset" | "registered";
  initialMode?: "login" | "register";
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">(initialMode ?? "login");
  const [view, setView] = useState<View>("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function resendVerification() {
    setLoading(true);
    setError("");
    setInfo("");
    const result = await authClient.sendVerificationEmail({
      email,
      callbackURL: "/login?verified=1",
    });
    setLoading(false);
    if (result.error) {
      setError(safeErrorMessage(result.error.code, "Verzenden mislukt. Probeer het later opnieuw."));
      return;
    }
    setInfo("De verificatiemail is opnieuw verzonden. Controleer je mailbox.");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");

    if (mode === "register") {
      if (password !== confirmPassword) {
        setError("De wachtwoorden komen niet overeen.");
        setLoading(false);
        return;
      }
      const result = await signUp.email({
        name,
        email,
        password,
        callbackURL: "/login?verified=1",
      });
      setLoading(false);
      if (result.error) {
        setError(safeErrorMessage(result.error.code, "Registreren mislukt. Probeer het opnieuw."));
        return;
      }
      setView("check-email");
      return;
    }

    const result = await signIn.email({ email, password, rememberMe });
    if (result.error) {
      setLoading(false);
      if (result.error.code === "EMAIL_NOT_VERIFIED") {
        setView("verify-required");
        return;
      }
      setError(safeErrorMessage(result.error.code, "Inloggen mislukt. Probeer het opnieuw."));
      return;
    }
    const data = result.data as { twoFactorRedirect?: boolean } | null;
    if (data?.twoFactorRedirect) {
      setLoading(false);
      setView("two-factor");
      return;
    }
    router.replace("/");
    router.refresh();
  }

  async function submitTwoFactor(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = useBackupCode
      ? await authClient.twoFactor.verifyBackupCode({ code: totpCode })
      : await authClient.twoFactor.verifyTotp({ code: totpCode });
    setLoading(false);
    if (result.error) {
      setError(
        result.error.code === "ACCOUNT_TEMPORARILY_LOCKED"
          ? safeErrorMessage(result.error.code, "")
          : "De code is onjuist of verlopen. Probeer het opnieuw.",
      );
      return;
    }
    router.replace("/");
    router.refresh();
  }

  const noticeBanner = {
    verified: "Je e-mailadres is bevestigd. Je kunt nu inloggen.",
    reset: "Je wachtwoord is gewijzigd. Log in met je nieuwe wachtwoord.",
    registered: "Je account is aangemaakt. Bevestig je e-mailadres om in te loggen.",
  }[notice ?? "registered"];

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg"><FileText className="size-7" /></span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Factuurpagina</h1>
          <p className="mt-2 text-sm text-slate-500">Facturen, bonnen en uren. Overzichtelijk bij elkaar.</p>
        </div>
        <Card>
          {view === "check-email" ? (
            <>
              <CardHeader>
                <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><MailCheck className="size-6" /></span>
                <CardTitle>Controleer je mailbox</CardTitle>
                <CardDescription>
                  We hebben een verificatielink gestuurd naar <strong>{email}</strong>. Klik op de link in de e-mail om je account te activeren. De link is 24 uur geldig.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                {info ? <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-800">{info}</p> : null}
                {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
                <Button type="button" variant="outline" onClick={resendVerification} disabled={loading}>
                  {loading ? <LoaderCircle className="animate-spin" /> : null}
                  Verificatiemail opnieuw verzenden
                </Button>
                <button type="button" onClick={() => { setView("form"); setMode("login"); }} className="text-sm text-slate-500 underline-offset-4 hover:underline">
                  Terug naar inloggen
                </button>
              </CardContent>
            </>
          ) : view === "verify-required" ? (
            <>
              <CardHeader>
                <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><MailCheck className="size-6" /></span>
                <CardTitle>Bevestig eerst je e-mailadres</CardTitle>
                <CardDescription>
                  Je account <strong>{email}</strong> is nog niet geactiveerd. Open de verificatielink in je mailbox, of vraag een nieuwe aan.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                {info ? <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-800">{info}</p> : null}
                {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
                <Button type="button" variant="primary" onClick={resendVerification} disabled={loading}>
                  {loading ? <LoaderCircle className="animate-spin" /> : null}
                  Verificatiemail opnieuw verzenden
                </Button>
                <button type="button" onClick={() => setView("form")} className="text-sm text-slate-500 underline-offset-4 hover:underline">
                  Terug naar inloggen
                </button>
              </CardContent>
            </>
          ) : view === "two-factor" ? (
            <>
              <CardHeader>
                <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-brand-600 text-white"><ShieldCheck className="size-6" /></span>
                <CardTitle>Tweefactorauthenticatie</CardTitle>
                <CardDescription>
                  {useBackupCode
                    ? "Voer een van je back-upcodes in."
                    : "Open je authenticator-app en voer de 6-cijferige code in."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={submitTwoFactor} className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="totp">{useBackupCode ? "Back-upcode" : "Verificatiecode"}</Label>
                    <Input
                      id="totp"
                      value={totpCode}
                      onChange={(event) => setTotpCode(event.target.value.replace(/\s/g, ""))}
                      inputMode={useBackupCode ? "text" : "numeric"}
                      autoComplete="one-time-code"
                      placeholder={useBackupCode ? "XXXXX-XXXXX" : "123456"}
                      required
                      autoFocus
                    />
                  </div>
                  {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
                  <Button type="submit" variant="primary" size="lg" disabled={loading}>
                    {loading ? <LoaderCircle className="animate-spin" /> : null}
                    Verifiëren
                  </Button>
                  <button
                    type="button"
                    onClick={() => { setUseBackupCode((value) => !value); setTotpCode(""); setError(""); }}
                    className="text-sm text-slate-500 underline-offset-4 hover:underline"
                  >
                    {useBackupCode ? "Gebruik authenticator-app" : "Gebruik een back-upcode"}
                  </button>
                </form>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader>
                <CardTitle>{mode === "login" ? "Welkom terug" : "Account aanmaken"}</CardTitle>
                <CardDescription>{mode === "login" ? "Log in om verder te gaan." : "Start met je eigen administratie."}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
                  <button type="button" onClick={() => { setMode("login"); setError(""); }} className={`rounded-md px-3 py-2 text-sm font-medium ${mode === "login" ? "bg-white shadow-sm" : "text-slate-500"}`}>Inloggen</button>
                  <button type="button" onClick={() => { setMode("register"); setError(""); }} className={`rounded-md px-3 py-2 text-sm font-medium ${mode === "register" ? "bg-white shadow-sm" : "text-slate-500"}`}>Registreren</button>
                </div>
                {notice ? (
                  <p className="mb-4 flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                    {noticeBanner}
                  </p>
                ) : null}
                <form onSubmit={submit} className="grid gap-4">
                  {mode === "register" ? (
                    <div className="grid gap-2"><Label htmlFor="name">Naam</Label><Input id="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required /></div>
                  ) : null}
                  <div className="grid gap-2"><Label htmlFor="email">E-mailadres</Label><Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></div>
                  <div className="grid gap-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Wachtwoord</Label>
                      {mode === "login" ? (
                        <Link href="/wachtwoord-vergeten" className="text-xs text-brand-700 underline-offset-4 hover:underline">Wachtwoord vergeten?</Link>
                      ) : null}
                    </div>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        minLength={8}
                        className="pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? "Wachtwoord verbergen" : "Wachtwoord tonen"}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>
                  {mode === "register" ? (
                    <div className="grid gap-2">
                      <Label htmlFor="confirmPassword">Bevestig wachtwoord</Label>
                      <Input
                        id="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        autoComplete="new-password"
                        minLength={8}
                        required
                      />
                    </div>
                  ) : (
                    <label className="flex items-center gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(event) => setRememberMe(event.target.checked)}
                        className="size-4 rounded border-slate-300 accent-brand-600"
                      />
                      Ingelogd blijven op dit apparaat
                    </label>
                  )}
                  {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
                  <Button type="submit" variant="primary" size="lg" disabled={loading}>
                    {loading ? <LoaderCircle className="animate-spin" /> : null}
                    {mode === "login" ? "Inloggen" : "Account aanmaken"}
                  </Button>
                </form>
                {mode === "register" ? (
                  <p className="mt-4 text-xs leading-relaxed text-slate-500">
                    Na registratie ontvang je een e-mail om je adres te bevestigen. Je kunt pas inloggen nadat je e-mailadres is geverifieerd.
                  </p>
                ) : null}
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </main>
  );
}
