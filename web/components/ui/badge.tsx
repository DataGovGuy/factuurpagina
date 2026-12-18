import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "border-slate-200 bg-slate-100 text-slate-700",
      blue: "border-blue-200 bg-blue-50 text-blue-700",
      green: "border-emerald-200 bg-emerald-50 text-emerald-700",
      red: "border-red-200 bg-red-50 text-red-700",
      orange: "border-orange-200 bg-orange-50 text-orange-700",
      outline: "border-slate-200 bg-white text-slate-600",
    },
  },
  defaultVariants: { variant: "default" },
});

export type BadgeProps = React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
