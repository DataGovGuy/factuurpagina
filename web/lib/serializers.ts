import type { Expense, TimeEntry } from "./generated/prisma/client";
import type { ExpenseDTO, TimeEntryDTO } from "@/types";

export function presentExpense(expense: Expense): ExpenseDTO {
  return {
    id: expense.id,
    supplier: expense.supplier,
    date: expense.date.toISOString(),
    amountExclCents: expense.amountExclCents,
    vatAmountCents: expense.vatAmountCents,
    totalCents: expense.totalCents,
    category: expense.category,
    receiptImageUrl: expense.receiptImageUrl,
    status: expense.status as ExpenseDTO["status"],
    notes: expense.notes,
    updatedAt: expense.updatedAt.toISOString(),
  };
}

export function presentTimeEntry(
  entry: TimeEntry & { client?: { id: string; companyName: string } },
): TimeEntryDTO {
  return {
    id: entry.id,
    clientId: entry.clientId,
    client: entry.client,
    projectName: entry.projectName,
    description: entry.description,
    startTime: entry.startTime.toISOString(),
    endTime: entry.endTime?.toISOString() ?? null,
    durationMinutes: entry.durationMinutes,
    hourlyRateCents: entry.hourlyRateCents,
    isBilled: entry.isBilled,
    invoiceId: entry.invoiceId,
  };
}
