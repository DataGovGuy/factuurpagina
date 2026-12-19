"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Building2, CheckCircle2, LoaderCircle, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/client-api";
import { modules } from "@/lib/modules";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/roles";

type Member = {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  isSelf: boolean;
  createdAt: string;
};

type OrganizationData = {
  organization: { id: string; name: string };
  role: string;
  roleLabel: string;
  myOrganizations: {
    organizationId: string;
    name: string;
    role: string;
    roleLabel: string;
    isActive: boolean;
  }[];
  members: Member[];
};

export function OrganizationView() {
  const [data, setData] = useState<OrganizationData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<Role>("FINANCE");
  const [addingMember, setAddingMember] = useState(false);
  const [formError, setFormError] = useState("");

  const canManage = data?.role === "OWNER" || data?.role === "ADMIN";

  const load = useCallback(async () => {
    try {
      const result = await apiFetch<OrganizationData>("/api/organization");
      setData(result);
      setName(result.organization.name);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Laden mislukt");
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<OrganizationData>("/api/organization")
      .then((result) => {
        if (!active) return;
        setData(result);
        setName(result.organization.name);
      })
      .catch((error) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Laden mislukt");
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveName(event: FormEvent) {
    event.preventDefault();
    setSavingName(true);
    setFormError("");
    try {
      await apiFetch("/api/organization", { method: "PATCH", body: JSON.stringify({ name }) });
      toast.success("Organisatienaam bijgewerkt");
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Opslaan mislukt");
    } finally {
      setSavingName(false);
    }
  }

  async function addMember(event: FormEvent) {
    event.preventDefault();
    setAddingMember(true);
    setFormError("");
    try {
      await apiFetch("/api/organization/members", {
        method: "POST",
        body: JSON.stringify({ email: memberEmail, role: memberRole }),
      });
      toast.success("Lid toegevoegd aan de organisatie");
      setMemberEmail("");
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Toevoegen mislukt");
    } finally {
      setAddingMember(false);
    }
  }

  async function changeRole(member: Member, role: Role) {
    setFormError("");
    try {
      await apiFetch(`/api/organization/members/${member.membershipId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      toast.success(`Rol van ${member.name} gewijzigd naar ${ROLE_LABELS[role]}`);
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Wijzigen mislukt");
    }
  }

  async function removeMember(member: Member) {
    setFormError("");
    try {
      await apiFetch(`/api/organization/members/${member.membershipId}`, { method: "DELETE" });
      toast.success(`${member.name} is verwijderd uit de organisatie`);
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  async function switchOrganization(organizationId: string) {
    setFormError("");
    try {
      await apiFetch("/api/organization/switch", {
        method: "POST",
        body: JSON.stringify({ organizationId }),
      });
      toast.success("Organisatie gewisseld");
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Wisselen mislukt");
    }
  }

  if (loadError) {
    return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>;
  }
  if (!data) {
    return <p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin" /> Organisatie laden…</p>;
  }

  return (
    <>
      <PageHeader
        title="Organisatie"
        description="Je organisatie is de tenant van het platform: alle gegevens en leden horen hierbij."
      />
      <div className="grid gap-6">
        {data.myOrganizations.length > 1 ? (
          <Card>
            <CardHeader>
              <CardTitle>Jouw organisaties</CardTitle>
              <CardDescription>Je bent lid van meerdere organisaties. Wissel om de gegevens van een andere organisatie te beheren.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2">
                {data.myOrganizations.map((org) => (
                  <li key={org.organizationId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{org.name}</p>
                      <p className="text-xs text-slate-500">Jouw rol: {org.roleLabel}</p>
                    </div>
                    {org.isActive ? (
                      <Badge variant="green">Actief</Badge>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => switchOrganization(org.organizationId)}>
                        Maak actief
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Building2 className="size-5" />
                </span>
                <div>
                  <CardTitle>Organisatieprofiel</CardTitle>
                  <CardDescription>Je huidige rol: {data.roleLabel}</CardDescription>
                </div>
              </div>
              <Badge variant="blue">{data.roleLabel}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveName} className="flex flex-wrap items-end gap-3">
              <div className="grid min-w-64 flex-1 gap-2">
                <Label htmlFor="org-name">Organisatienaam</Label>
                <Input id="org-name" value={name} onChange={(event) => setName(event.target.value)} disabled={!canManage} required minLength={2} />
              </div>
              {canManage ? (
                <Button type="submit" variant="primary" disabled={savingName}>
                  {savingName ? <LoaderCircle className="animate-spin" /> : null}
                  Opslaan
                </Button>
              ) : null}
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Users className="size-5" />
              </span>
              <div>
                <CardTitle>Leden ({data.members.length})</CardTitle>
                <CardDescription>Iedereen met toegang tot de gegevens van deze organisatie.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4">
            {formError ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p> : null}
            <ul className="grid gap-2">
              {data.members.map((member) => (
                <li key={member.membershipId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {member.name} {member.isSelf ? <span className="text-xs font-normal text-slate-500">(jij)</span> : null}
                    </p>
                    <p className="truncate text-xs text-slate-500">{member.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {canManage && !(member.isSelf && member.role === "OWNER") ? (
                      <select
                        value={member.role}
                        onChange={(event) => changeRole(member, event.target.value as Role)}
                        className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                        aria-label={`Rol van ${member.name}`}
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                        ))}
                      </select>
                    ) : (
                      <Badge variant="outline">{member.roleLabel}</Badge>
                    )}
                    {canManage && !member.isSelf ? (
                      <Button variant="ghost" size="icon" onClick={() => removeMember(member)} aria-label={`${member.name} verwijderen`}>
                        <X className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>

            {canManage ? (
              <form onSubmit={addMember} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <UserPlus className="size-4" /> Bestaande gebruiker toevoegen
                </p>
                <p className="text-xs text-slate-500">
                  De gebruiker moet al een account hebben (geregistreerd en geverifieerd). Uitnodigen van nieuwe gebruikers per e-mail volgt in een volgende fase.
                </p>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="grid min-w-56 flex-1 gap-2">
                    <Label htmlFor="member-email">E-mailadres</Label>
                    <Input id="member-email" type="email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="naam@bedrijf.nl" required />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="member-role">Rol</Label>
                    <select
                      id="member-role"
                      value={memberRole}
                      onChange={(event) => setMemberRole(event.target.value as Role)}
                      className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                      ))}
                    </select>
                  </div>
                  <Button type="submit" variant="primary" disabled={addingMember}>
                    {addingMember ? <LoaderCircle className="animate-spin" /> : null}
                    Toevoegen
                  </Button>
                </div>
              </form>
            ) : (
              <p className="flex items-center gap-2 text-sm text-slate-500">
                <CheckCircle2 className="size-4" /> Alleen eigenaren en beheerders kunnen leden beheren.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Modules</CardTitle>
            <CardDescription>Het moduleregister van het platform (ADR-0011). Facturatie is de actieve CFO-module.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 sm:grid-cols-2">
              {modules.map((module) => (
                <li key={module.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900">{module.name}</p>
                    <Badge variant={module.status === "active" ? "green" : "outline"}>
                      {module.status === "active" ? "Actief" : "Gepland"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{module.description}</p>
                  <p className="mt-1 text-xs text-slate-400">Domein: {module.domain}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
