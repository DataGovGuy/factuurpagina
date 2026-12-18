"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FileText, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp } from "@/lib/auth-client";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = mode === "login"
      ? await signIn.email({ email, password })
      : await signUp.email({ name, email, password });
    if (result.error) {
      setError(result.error.message || "Inloggen mislukt");
      setLoading(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-lg"><FileText className="size-7" /></span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Factuurpagina</h1>
          <p className="mt-2 text-sm text-slate-500">Facturen, bonnen en uren. Overzichtelijk bij elkaar.</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{mode === "login" ? "Welkom terug" : "Account aanmaken"}</CardTitle>
            <CardDescription>{mode === "login" ? "Log in om verder te gaan." : "Start met je eigen administratie."}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
              <button type="button" onClick={() => setMode("login")} className={`rounded-md px-3 py-2 text-sm font-medium ${mode === "login" ? "bg-white shadow-sm" : "text-slate-500"}`}>Inloggen</button>
              <button type="button" onClick={() => setMode("register")} className={`rounded-md px-3 py-2 text-sm font-medium ${mode === "register" ? "bg-white shadow-sm" : "text-slate-500"}`}>Registreren</button>
            </div>
            <form onSubmit={submit} className="grid gap-4">
              {mode === "register" ? (
                <div className="grid gap-2"><Label htmlFor="name">Naam</Label><Input id="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required /></div>
              ) : null}
              <div className="grid gap-2"><Label htmlFor="email">E-mailadres</Label><Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></div>
              <div className="grid gap-2"><Label htmlFor="password">Wachtwoord</Label><Input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required /></div>
              {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
              <Button type="submit" variant="primary" size="lg" disabled={loading}>
                {loading ? <LoaderCircle className="animate-spin" /> : null}
                {mode === "login" ? "Inloggen" : "Account aanmaken"}
              </Button>
            </form>
            <div className="mt-6 rounded-xl border border-sky-100 bg-sky-50 p-4 text-xs leading-relaxed text-sky-900">
              <strong>Demo-account</strong><br />E-mail: demo@factuurpagina.nl<br />Wachtwoord: Demo1234!
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
