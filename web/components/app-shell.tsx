"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Briefcase,
  Building2,
  Clock3,
  FilePlus2,
  FileText,
  FolderOpen,
  Gauge,
  LogOut,
  MessagesSquare,
  Plus,
  Plug,
  ReceiptText,
  ScanLine,
  Settings,
  ShieldCheck,
  Target,
  TimerReset,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/cockpit", label: "Cockpit", icon: Gauge },
  { href: "/facturen", label: "Facturen", icon: FileText },
  { href: "/uitgaven", label: "Bonnen", icon: ReceiptText },
  { href: "/uren", label: "Uren", icon: Clock3 },
  { href: "/relaties", label: "Relaties", icon: Users },
];

const quickActions = [
  { href: "/facturen/nieuw", label: "Nieuwe factuur", description: "Maak een factuur of offerte", icon: FilePlus2 },
  { href: "/uitgaven?scan=1", label: "Bon scannen", description: "Foto of PDF automatisch uitlezen", icon: ScanLine },
  { href: "/uren?timer=1", label: "Start urentimer", description: "Registreer direct declareerbare uren", icon: TimerReset },
];

export function AppShell({ children, user }: {
  children: ReactNode;
  user: { name: string; email: string };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [quickOpen, setQuickOpen] = useState(false);

  async function logout() {
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur" data-no-print>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-slate-950">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-600 text-white"><FileText className="size-5" /></span>
            <span>Factuurpagina</span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="mr-2 hidden text-right sm:block">
              <div className="text-sm font-medium text-slate-900">{user.name}</div>
              <div className="text-xs text-slate-500">{user.email}</div>
            </div>
            <Button variant="ghost" size="icon" asChild aria-label="Organisatie">
              <Link href="/organisatie"><Building2 /></Link>
            </Button>
            <span className="hidden sm:block">
              <Button variant="ghost" size="icon" asChild aria-label="Bedrijfsdossier">
                <Link href="/dossier"><Briefcase /></Link>
              </Button>
            </span>
            <span className="hidden sm:block">
              <Button variant="ghost" size="icon" asChild aria-label="Documenten">
                <Link href="/documenten"><FolderOpen /></Link>
              </Button>
            </span>
            <span className="hidden sm:block">
              <Button variant="ghost" size="icon" asChild aria-label="Strategie">
                <Link href="/strategie"><Target /></Link>
              </Button>
            </span>
            <span className="hidden sm:block">
              <Button variant="ghost" size="icon" asChild aria-label="Managementvergadering">
                <Link href="/vergadering"><MessagesSquare /></Link>
              </Button>
            </span>
            <span className="hidden sm:block">
              <Button variant="ghost" size="icon" asChild aria-label="Integraties">
                <Link href="/integraties"><Plug /></Link>
              </Button>
            </span>
            <Button variant="ghost" size="icon" asChild aria-label="Beveiliging">
              <Link href="/beveiliging"><ShieldCheck /></Link>
            </Button>
            <Button variant="ghost" size="icon" asChild aria-label="Instellingen">
              <Link href="/instellingen"><Settings /></Link>
            </Button>
            <Button variant="ghost" size="icon" onClick={logout} aria-label="Uitloggen"><LogOut /></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 sm:pt-8 lg:px-8">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg" aria-label="Hoofdnavigatie" data-no-print>
        <div className="mx-auto grid h-20 max-w-2xl grid-cols-6 items-end px-2">
          {navigation.slice(0, 2).map((item) => <NavItem key={item.href} item={item} pathname={pathname} />)}
          <div className="flex h-20 items-start justify-center">
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="-mt-5 flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 transition hover:bg-brand-700 focus:outline-none focus:ring-4 focus:ring-brand-200"
              aria-label="Snelle acties openen"
            >
              <Plus className="size-7" />
            </button>
          </div>
          {navigation.slice(2).map((item) => <NavItem key={item.href} item={item} pathname={pathname} />)}
        </div>
      </nav>

      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogContent className="top-auto bottom-0 left-0 w-full max-w-none translate-x-0 translate-y-0 rounded-b-none rounded-t-3xl sm:bottom-6 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:rounded-3xl">
          <DialogHeader>
            <DialogTitle>Wat wil je doen?</DialogTitle>
            <DialogDescription>Snel een factuur, bon of urenregistratie starten.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                onClick={() => setQuickOpen(false)}
                className="flex items-center gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-brand-50"
              >
                <span className="rounded-xl bg-brand-600 p-3 text-white"><action.icon className="size-5" /></span>
                <span><span className="block font-medium text-slate-900">{action.label}</span><span className="text-sm text-slate-500">{action.description}</span></span>
              </Link>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NavItem({ item, pathname }: {
  item: (typeof navigation)[number];
  pathname: string;
}) {
  const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  return (
    <Link
      href={item.href}
      className={cn(
        "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition",
        active ? "text-brand-700" : "text-slate-500 hover:text-slate-900",
      )}
      aria-current={active ? "page" : undefined}
    >
      <item.icon className={cn("size-5", active && "stroke-[2.5]")} />
      <span>{item.label}</span>
    </Link>
  );
}
