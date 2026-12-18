import * as React from "react";
import { cn } from "@/lib/utils";
import { inputStyles } from "./input";

export function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(inputStyles, "appearance-auto", className)} {...props}>{children}</select>;
}
