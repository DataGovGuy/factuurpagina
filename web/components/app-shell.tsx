"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronsUpDown,
  FilePlus2,
  FileText,
  FolderOpen,
  Gauge,
  LogOut,
  Menu,
  MessagesSquare,
  Plug,
  Plus,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Target,
  TimerReset,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { signOut } from "@/lib/auth-client";
import { apiFetch } from "@/lib/client-api";
import {
  administrationItems,
  cockpitItems,
  companyItems,
  isActiveRoute,
  isAdministrationRoute,
  moduleItems,
  type NavigationHref,
  type NavigationItem,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

const icons: Record<NavigationHref, LucideIcon> = {
  "/": Gauge,
  "/strategie": Target,
  "/vergadering": MessagesSquare,
  "/dossier": Briefcase,
  "/documenten": FolderOpen,
  "/organisatie": Users,
  "/administratie": ReceiptText,
  "/integraties": Plug,
};

const quickActions = [
  { href: "/vergadering", label: "Vraag voorleggen", description: "Leg een vraag voor aan het managementteam", icon: MessagesSquare },
  { href: "/facturen/nieuw", label: "Nieuwe factuur", description: "Maak een factuur of offerte", icon: FilePlus2 },
  { href: "/uitgaven?scan=1", label: "Bon scannen", description: "Foto of PDF automatisch uitlezen", icon: ScanLine },
  { href: "/uren?timer=1", label: "Start urentimer", description: "Registreer direct declareerbare uren", icon: TimerReset },
];

const sheetStyles =
  "top-auto bottom-0 left-0 w-full max-w-none translate-x-0 translate-y-0 rounded-b-none sm:bottom-6 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:rounded-xl";

const menuStyles =
  "z-50 min-w-(--radix-dropdown-menu-trigger-width) rounded-lg border border-slate-200 bg-white p-1 text-sm text-slate-900 shadow-xl";

const menuItemStyles =
  "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-3 outline-none data-highlighted:bg-brand-50 [&_svg]:size-4 [&_svg]:shrink-0";

const onBrandFocus = "outline-none focus-visible:ring-2 focus-visible:ring-marker";

export type ShellOrganization = { id: string; name: string };

type ShellProps = {
  children: ReactNode;
  user: { name: string; email: string };
  activeOrganization: ShellOrganization | null;
  organizations: ShellOrganization[];
  /** Alleen-lezen-rollen krijgen geen knop om iets nieuws te maken. */
  canCreate: boolean;
};

export function AppShell({ children, user, activeOrganization, organizations, canCreate }: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [quickOpen, setQuickOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  async function logout() {
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  async function switchOrganization(organizationId: string) {
    if (organizationId === activeOrganization?.id) return;
    try {
      await apiFetch("/api/organization/switch", {
        method: "POST",
        body: JSON.stringify({ organizationId }),
      });
      // Volledig herladen, zodat geen gegevens van de vorige organisatie in beeld blijven.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Wisselen van organisatie mislukt");
    }
  }

  const organizationSwitcher = (
    <OrganizationSwitcher active={activeOrganization} organizations={organizations} onSwitch={switchOrganization} />
  );

  return (
    <div className="min-h-screen lg:flex">
      <a href="#inhoud" className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-medium focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Naar de inhoud
      </a>

      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-brand-600 px-3.5 py-5 text-white lg:flex" data-no-print>
        <Brand className="px-2 pb-4" />
        {organizationSwitcher}
        {canCreate ? (
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className={cn("mt-2 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-100 text-sm font-semibold text-brand-800 transition-colors hover:bg-white", onBrandFocus)}
          >
            <Plus className="size-4" />Nieuw
          </button>
        ) : null}
        <nav aria-label="Hoofdnavigatie" className="-mx-1 mt-4 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
          <NavigationGroups pathname={pathname} tone="brand" />
        </nav>
        <UserMenu user={user} onLogout={logout} />
      </aside>

      <header className="flex h-16 items-center justify-between gap-4 bg-brand-600 px-4 text-white lg:hidden" data-no-print>
        <Brand />
        <div className="min-w-0">{organizationSwitcher}</div>
      </header>

      <main id="inhoud" tabIndex={-1} className="relative min-w-0 flex-1 outline-none">
        <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 sm:pt-8 lg:px-10 lg:pb-12 lg:pt-10">{children}</div>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Hoofdnavigatie"
        data-no-print
      >
        <div className="mx-auto flex h-18 max-w-xl items-center px-2">
          {cockpitItems.slice(0, 2).map((item) => <TabItem key={item.href} item={item} icon={icons[item.href]} pathname={pathname} />)}
          {canCreate ? (
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className={cn("flex size-13 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition-colors hover:bg-brand-700", onBrandFocus)}
              aria-label="Nieuw"
            >
              <Plus className="size-6" />
            </button>
          ) : null}
          {cockpitItems.slice(2).map((item) => <TabItem key={item.href} item={item} icon={icons[item.href]} pathname={pathname} />)}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <Menu className="size-5" />Meer
          </button>
        </div>
      </nav>

      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogContent className={sheetStyles}>
          <DialogHeader>
            <DialogTitle>Wat wil je doen?</DialogTitle>
            <DialogDescription>Start direct een vraag, factuur, bon of urenregistratie.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                onClick={() => setQuickOpen(false)}
                className="flex items-center gap-4 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-brand-300 hover:bg-brand-50"
              >
                <span className="rounded-lg bg-brand-600 p-2.5 text-white"><action.icon className="size-5" /></span>
                <span>
                  <span className="block font-medium text-slate-900">{action.label}</span>
                  <span className="text-sm text-slate-500">{action.description}</span>
                </span>
              </Link>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className={sheetStyles}>
          <DialogHeader>
            <DialogTitle>Menu</DialogTitle>
            <DialogDescription>{user.name}, {user.email}</DialogDescription>
          </DialogHeader>
          <nav aria-label="Alle onderdelen">
            <NavigationGroups pathname={pathname} tone="light" expanded onNavigate={() => setMoreOpen(false)} />
          </nav>
          <div className="mt-4 grid gap-0.5 border-t border-slate-200 pt-3">
            <Link href="/beveiliging" onClick={() => setMoreOpen(false)} className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm hover:bg-slate-100">
              <ShieldCheck className="size-5" />Beveiliging
            </Link>
            <button type="button" onClick={logout} className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-slate-100">
              <LogOut className="size-5" />Uitloggen
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-3 rounded-lg text-lg font-bold tracking-tight text-white", onBrandFocus, className)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-600"><FileText className="size-5" /></span>
      <span>Factuurpagina</span>
    </Link>
  );
}

function OrganizationSwitcher({ active, organizations, onSwitch }: {
  active: ShellOrganization | null;
  organizations: ShellOrganization[];
  onSwitch: (organizationId: string) => void;
}) {
  const name = active?.name ?? "Geen organisatie";
  // Met één organisatie valt er niets te wisselen: toon dan alleen de naam.
  if (organizations.length < 2) {
    return <p className="truncate text-sm text-brand-100 lg:px-3 lg:py-2" title={name}>{name}</p>;
  }
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn("flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-brand-400 bg-brand-800 px-3 text-left text-sm font-medium", onBrandFocus)}
        aria-label={`Wissel van organisatie, nu ${name}`}
      >
        <span className="truncate">{name}</span>
        <ChevronsUpDown className="size-4 shrink-0" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={6} className={menuStyles}>
          {organizations.map((organization) => (
            <DropdownMenu.Item key={organization.id} className={menuItemStyles} onSelect={() => onSwitch(organization.id)}>
              <Check className={organization.id === active?.id ? "text-brand-600" : "invisible"} />
              {organization.name}
              {organization.id === active?.id ? <span className="sr-only">(actief)</span> : null}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function UserMenu({ user, onLogout }: { user: ShellProps["user"]; onLogout: () => void }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn("flex min-h-13 w-full items-center justify-between gap-2 border-t border-brand-500 px-3 pt-2 text-left", onBrandFocus)}
        aria-label={`Accountmenu van ${user.name}`}
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{user.name}</span>
          <span className="block truncate text-xs text-brand-100">{user.email}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" side="top" sideOffset={6} className={menuStyles}>
          <DropdownMenu.Item asChild className={menuItemStyles}>
            <Link href="/beveiliging"><ShieldCheck />Beveiliging</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item className={menuItemStyles} onSelect={onLogout}><LogOut />Uitloggen</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

type Tone = "brand" | "light";

function NavigationGroups({ pathname, tone, expanded = false, onNavigate }: {
  pathname: string;
  tone: Tone;
  /** Toon de onderdelen van Administratie altijd (menu op de telefoon). */
  expanded?: boolean;
  onNavigate?: () => void;
}) {
  const showAdministration = expanded || isAdministrationRoute(pathname);
  const groups = [
    { title: null, items: cockpitItems },
    { title: "Bedrijf", items: companyItems },
    { title: "Modules", items: moduleItems },
  ];
  return groups.map((group) => (
    <div key={group.title ?? "cockpit"}>
      {group.title ? (
        <p className={cn("px-3 pb-1 pt-4 text-xs", tone === "brand" ? "text-brand-200" : "text-slate-500")}>{group.title}</p>
      ) : null}
      <ul className="grid gap-0.5">
        {group.items.map((item) => {
          const isAdministration = item.href === "/administratie";
          return (
            <li key={item.href}>
              <NavigationLink
                item={item}
                icon={icons[item.href]}
                tone={tone}
                active={!isAdministration && isActiveRoute(item.href, pathname)}
                onNavigate={onNavigate}
                trailing={isAdministration && !expanded
                  ? <ChevronDown className={cn("ml-auto size-4 transition-transform", !showAdministration && "-rotate-90")} />
                  : null}
              />
              {isAdministration && showAdministration ? (
                <ul className="mt-0.5 grid gap-0.5">
                  {administrationItems.map((child) => (
                    <li key={child.href}>
                      <NavigationLink item={child} tone={tone} active={isActiveRoute(child.href, pathname)} onNavigate={onNavigate} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  ));
}

function NavigationLink({ item, icon: Icon, tone, active, trailing, onNavigate }: {
  item: NavigationItem;
  icon?: LucideIcon;
  tone: Tone;
  active: boolean;
  trailing?: ReactNode;
  onNavigate?: () => void;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  // Houd het actieve onderdeel in beeld als de zijbalk op lage schermen scrollt.
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <Link
      ref={ref}
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 text-sm transition-colors",
        onBrandFocus,
        tone === "brand" ? (Icon ? "min-h-9" : "min-h-8 pl-11") : (Icon ? "min-h-11" : "min-h-11 pl-11"),
        tone === "brand" ? "text-brand-50 hover:bg-brand-500" : "text-slate-800 hover:bg-slate-100",
        active && "bg-brand-100 font-semibold text-brand-800 hover:bg-brand-100",
      )}
    >
      {Icon ? <Icon className="size-5 shrink-0" /> : null}
      {item.label}
      {trailing}
    </Link>
  );
}

function TabItem({ item, icon: Icon, pathname }: { item: NavigationItem; icon: LucideIcon; pathname: string }) {
  const active = isActiveRoute(item.href, pathname);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs transition-colors",
        active ? "font-bold text-brand-600" : "font-medium text-slate-500 hover:text-slate-900",
      )}
    >
      <Icon className="size-5" />{item.shortLabel ?? item.label}
    </Link>
  );
}
