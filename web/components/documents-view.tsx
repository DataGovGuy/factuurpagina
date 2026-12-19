"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Download, FileText, FolderOpen, LoaderCircle, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/client-api";
import { formatDate } from "@/lib/format";

type DocumentItem = {
  id: string;
  name: string;
  url: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
};

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentsView() {
  const [documents, setDocuments] = useState<DocumentItem[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setDocuments(await apiFetch<DocumentItem[]>("/api/documents"));
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Laden mislukt");
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const result = await apiFetch<DocumentItem[]>("/api/documents");
        if (active) {
          setDocuments(result);
          setLoadError("");
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Laden mislukt");
      }
    }
    void initialLoad();
    return () => {
      active = false;
    };
  }, []);

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setFormError("Selecteer eerst een bestand");
      return;
    }
    setUploading(true);
    setFormError("");
    try {
      const body = new FormData();
      body.append("file", file);
      if (name.trim()) body.append("name", name.trim());
      await apiFetch("/api/documents", { method: "POST", body });
      toast.success("Document geüpload");
      setName("");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Uploaden mislukt");
    } finally {
      setUploading(false);
    }
  }

  async function remove(document: DocumentItem) {
    if (!window.confirm(`Document "${document.name}" verwijderen?`)) return;
    try {
      await apiFetch(`/api/documents/${document.id}`, { method: "DELETE" });
      toast.success("Document verwijderd");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documenten"
        description="Centraal documentbeheer voor de organisatie (max. 8 MB per bestand)"
      />

      <Card>
        <CardContent className="p-4">
          <form onSubmit={upload} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="doc-name">Naam (optioneel)</Label>
              <Input
                id="doc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bijv. statuten 2026"
              />
            </div>
            <div className="flex-1 space-y-2">
              <Label htmlFor="doc-file">Bestand *</Label>
              <Input
                id="doc-file"
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <Button type="submit" disabled={uploading}>
              {uploading ? <LoaderCircle className="size-4 animate-spin" /> : <Upload className="size-4" />}
              Uploaden
            </Button>
          </form>
          {formError ? <p className="mt-2 text-sm text-red-600">{formError}</p> : null}
        </CardContent>
      </Card>

      {loadError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>
      ) : documents === null ? (
        <div className="flex items-center gap-2 py-16 text-sm text-slate-500">
          <LoaderCircle className="size-4 animate-spin" /> Documenten laden…
        </div>
      ) : documents.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <FolderOpen className="size-8 text-slate-300" />
            <p className="text-sm text-slate-500">Nog geen documenten geüpload.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-slate-100 p-0">
            {documents.map((document) => (
              <div key={document.id} className="flex items-center gap-3 p-4">
                <span className="rounded-xl bg-slate-100 p-2.5 text-slate-600">
                  <FileText className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{document.name}</p>
                  <p className="text-xs text-slate-500">
                    {formatSize(document.sizeBytes)} · {formatDate(document.createdAt)}
                  </p>
                </div>
                <Button variant="ghost" size="icon" asChild aria-label="Downloaden">
                  <a href={document.url} target="_blank" rel="noreferrer">
                    <Download className="size-4" />
                  </a>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(document)}
                  aria-label="Verwijderen"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
