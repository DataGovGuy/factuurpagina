import { Badge } from "@/components/ui/badge";
import { expenseStatusLabels, invoiceStatusLabels, invoiceStatusStyles } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ExpenseStatus, InvoiceStatus } from "@/types";

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <Badge className={cn("border", invoiceStatusStyles[status])}>{invoiceStatusLabels[status]}</Badge>;
}

export function ExpenseStatusBadge({ status }: { status: ExpenseStatus }) {
  return (
    <Badge variant={status === "VERWERKT" ? "green" : status === "VERVALLEN" ? "default" : "orange"}>
      {expenseStatusLabels[status]}
    </Badge>
  );
}
