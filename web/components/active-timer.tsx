"use client";

import { useEffect, useState } from "react";
import { Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/client-api";
import type { TimeEntryDTO } from "@/types";

function elapsed(startTime: string, now: number) {
  const seconds = Math.max(0, Math.floor((now - new Date(startTime).getTime()) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours, minutes, rest].map((value) => String(value).padStart(2, "0")).join(":");
}

export function ActiveTimer({ timer, onStopped }: {
  timer: TimeEntryDTO;
  onStopped?: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  async function stop() {
    setStopping(true);
    try {
      await apiFetch(`/api/time-entries/${timer.id}`, {
        method: "PATCH",
        body: JSON.stringify({ endTime: new Date().toISOString() }),
      });
      toast.success("Timer gestopt en uren opgeslagen");
      onStopped?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Stoppen mislukt");
    } finally {
      setStopping(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-brand-600 p-5 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-brand-100">
          <span className="size-2 animate-pulse rounded-full bg-marker" /> Timer loopt
        </div>
        <div className="font-medium">{timer.description}</div>
        <div className="text-sm text-brand-100">{timer.client?.companyName}{timer.projectName ? ` · ${timer.projectName}` : ""}</div>
      </div>
      <div className="flex items-center justify-between gap-5 sm:justify-end">
        <span className="font-mono text-3xl font-semibold tabular-nums tracking-tight">{elapsed(timer.startTime, now)}</span>
        <Button variant="outline" onClick={stop} disabled={stopping}><Square />Stop</Button>
      </div>
    </div>
  );
}
