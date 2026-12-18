import * as React from "react";
import { cn } from "@/lib/utils";
import { inputStyles } from "./input";

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(inputStyles, "min-h-24 h-auto py-2", className)} {...props} />;
}
