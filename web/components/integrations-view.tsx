"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, LoaderCircle, Plug, Unplug, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/client-api";
import { formatDate } from "@/lib/format";

type IntegrationItem = {
  key: string;
  name: string;
  description: string;
  category: string;
  status: "available" | "planned";
  docsUrl: string | null;
  requiredConfig: { env: string; label: string; secret: boolean; configured: boolean }[];
  configured: boolean;
  connection: {
    id: string;
    status: string;
    externalRef: string;
    externalLabel: string;
    createdAt: string;
  } | null;
};

const categoryLabel: Record<string, string> = {
  boekhouding: "Boekhouding",
  bank: "Bank",
  overig: "Overig",
};

export function IntegrationsView() {
  const [role, setRole] = useState<string>("");
  const [items, setItems] = useState<IntegrationItem[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await apiFetch<{ role: string; integrations: IntegrationItem[] }>("/api/integrations");
      setRole(result.role);
      setItems(result.integrations);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Laden mislukt");
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const result = await apiFetch<{ role: string; integrations: IntegrationItem[] }>("/api/integrations");
        if (!active) return;
        setRole(result.role);
        setItems(result.integrations);
        setLoadError("");
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Laden mislukt");
      }
    }
    void initialLoad();
    return () => {
      active = false;
    };
  }, []);

  const canManage = role === "OWNER" || role === "ADMIN";

  async function connect(key: string) {
    setBusyKey(key);
    try {
      const connection = await apiFetch<{ externalLabel: string }>(`/api/integrations/${key}/connect`, {
        method: "POST",
      });
      toast.success(`Gekoppeld met ${connection.externalLabel}`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Koppelen mislukt");
    } finally {
      setBusyKey(null);
    }
  }

  async function disconnect(key: string, name: string) {
    if (!window.confirm(`Koppeling met ${name} verbreken?`)) return;
    setBusyKey(key);
    try {
      await apiFetch(`/api/integrations/${key}/connect`, { method: "DELETE" });
      toast.success("Koppeling verbroken");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verbreken mislukt");
    } finally {
      setBusyKey(null);
    }
  }

  if (loadError) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integraties"
        description="Koppel externe diensten aan je organisatie. Secrets stel je in bij de hostingprovider, nooit in de app."
      />

      {!canManage && items !== null ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          Je rol ({role === "ADVISOR" ? "externe adviseur" : role.toLowerCase()}) mag koppelingen bekijken, maar
          niet beheren. Alleen eigenaren en beheerders kunnen koppelen en verbreken.
        </p>
      ) : null}

      {items === null ? (
        <div className="flex items-center gap-2 py-16 text-sm text-slate-500">
          <LoaderCircle className="size-4 animate-spin" /> Integraties laden…
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <Card key={item.key}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Plug className="size-4 text-brand-700" />
                      {item.name}
                    </CardTitle>
                    <CardDescription>{categoryLabel[item.category] ?? item.category}</CardDescription>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {item.connection ? (
                      <Badge variant="green">Verbonden</Badge>
                    ) : item.status === "planned" ? (
                      <Badge variant="outline">In ontwikkeling</Badge>
                    ) : item.configured ? (
                      <Badge variant="blue">Klaar om te koppelen</Badge>
                    ) : (
                      <Badge variant="orange">Configuratie ontbreekt</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-600">{item.description}</p>

                {item.connection ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
                    <p className="font-medium text-emerald-900">
                      Verbonden met {item.connection.externalLabel}
                    </p>
                    <p className="text-xs text-emerald-700">
                      Sinds {formatDate(item.connection.createdAt)}
                      {item.connection.externalRef ? ` · referentie ${item.connection.externalRef}` : ""}
                    </p>
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Benodigde configuratie (omgevingsvariabelen)
                  </p>
                  {item.requiredConfig.map((field) => (
                    <div key={field.env} className="flex items-start gap-2 text-xs">
                      {field.configured ? (
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                      )}
                      <span className="text-slate-600">
                        <code className="rounded bg-slate-100 px-1">{field.env}</code>
                        {field.secret ? " (geheim)" : ""} — {field.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {item.connection ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!canManage || busyKey === item.key}
                      onClick={() => disconnect(item.key, item.name)}
                    >
                      {busyKey === item.key ? (
                        <LoaderCircle className="size-4 animate-spin" />
                      ) : (
                        <Unplug className="size-4" />
                      )}
                      Verbreken
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={
                        !canManage ||
                        busyKey === item.key ||
                        item.status === "planned" ||
                        !item.configured
                      }
                      onClick={() => connect(item.key)}
                      title={
                        item.status === "planned"
                          ? "De adapter is nog in ontwikkeling"
                          : !item.configured
                            ? "Stel eerst de omgevingsvariabelen in bij de hostingprovider"
                            : !canManage
                              ? "Alleen eigenaren en beheerders kunnen koppelen"
                              : undefined
                      }
                    >
                      {busyKey === item.key ? (
                        <LoaderCircle className="size-4 animate-spin" />
                      ) : (
                        <Plug className="size-4" />
                      )}
                      Koppelen
                    </Button>
                  )}
                  {item.docsUrl ? (
                    <Button variant="ghost" size="sm" asChild>
                      <a href={item.docsUrl} target="_blank" rel="noreferrer">
                        Documentatie <ExternalLink className="size-3" />
                      </a>
                    </Button>
                  ) : null}
                </div>
                {item.status === "planned" ? (
                  <p className="text-xs text-slate-500">
                    De adapter voor deze koppeling is nog in ontwikkeling. De architectuur is
                    voorbereid; er wordt niets gesimuleerd.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
