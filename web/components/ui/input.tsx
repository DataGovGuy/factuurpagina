import * as React from "react";
import { cn } from "@/lib/utils";

export const inputStyles = "flex h-10 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-marker disabled:cursor-not-allowed disabled:opacity-50";

export function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} className={cn(inputStyles, className)} {...props} />;
}
