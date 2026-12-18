import { InvoiceBuilder } from "@/components/invoice-builder";

export const metadata = { title: "Factuur bewerken" };

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceBuilder invoiceId={id} />;
}
