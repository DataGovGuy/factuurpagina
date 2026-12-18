/* eslint-disable jsx-a11y/alt-text -- @react-pdf/renderer Image heeft geen alt-prop */
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { UserProfile } from "@/lib/generated/prisma/client";
import { formatCurrency, formatDate } from "@/lib/format";
import type { InvoiceDTO } from "@/types";

const styles = StyleSheet.create({
  page: { padding: 42, fontSize: 9, fontFamily: "Helvetica", color: "#0f172a" },
  header: { flexDirection: "row", justifyContent: "space-between", borderBottom: 2, borderColor: "#1e293b", paddingBottom: 20, marginBottom: 22 },
  company: { maxWidth: "52%" },
  logo: { width: 90, height: 45, objectFit: "contain", marginBottom: 8 },
  companyName: { fontSize: 16, fontFamily: "Helvetica-Bold", marginBottom: 5 },
  muted: { color: "#64748b", lineHeight: 1.5 },
  meta: { alignItems: "flex-end" },
  invoiceNumber: { fontSize: 22, fontFamily: "Helvetica-Bold", color: "#1e293b", marginBottom: 8 },
  metaRow: { flexDirection: "row", gap: 12, marginTop: 2 },
  client: { backgroundColor: "#f8fafc", border: 1, borderColor: "#e2e8f0", borderRadius: 4, padding: 12, marginBottom: 22 },
  label: { fontSize: 7, color: "#64748b", textTransform: "uppercase", marginBottom: 5 },
  clientName: { fontSize: 11, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  table: { marginBottom: 18 },
  tableHeader: { flexDirection: "row", borderBottom: 1, borderColor: "#cbd5e1", paddingBottom: 6, color: "#64748b", fontSize: 7, textTransform: "uppercase" },
  row: { flexDirection: "row", borderBottom: 1, borderColor: "#e2e8f0", paddingVertical: 8, alignItems: "flex-start" },
  description: { width: "46%", paddingRight: 8 },
  quantity: { width: "10%", textAlign: "right" },
  price: { width: "16%", textAlign: "right" },
  vat: { width: "10%", textAlign: "right" },
  total: { width: "18%", textAlign: "right" },
  totals: { alignItems: "flex-end", marginBottom: 24 },
  totalsTable: { width: 220 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  grandRow: { flexDirection: "row", justifyContent: "space-between", borderTop: 1.5, borderColor: "#1e293b", paddingTop: 7, marginTop: 4, fontSize: 12, fontFamily: "Helvetica-Bold", color: "#1e293b" },
  footer: { flexDirection: "row", gap: 24, borderTop: 1, borderColor: "#e2e8f0", paddingTop: 14, lineHeight: 1.5 },
  footerColumn: { flex: 1 },
  footerTitle: { fontSize: 8, fontFamily: "Helvetica-Bold", marginBottom: 5 },
  pageNumber: { position: "absolute", bottom: 24, left: 42, right: 42, textAlign: "right", color: "#64748b", fontSize: 8 },
});

export function InvoicePDF({ invoice, profile: liveProfile, logoDataUrl }: {
  invoice: InvoiceDTO;
  profile: UserProfile;
  logoDataUrl?: string;
}) {
  const profile = invoice.seller ?? liveProfile;
  const address = [profile.address, `${profile.postalCode} ${profile.city}`.trim(), profile.country]
    .filter(Boolean).join("\n");
  const clientAddress = invoice.client
    ? [invoice.client.address, `${invoice.client.postalCode} ${invoice.client.city}`.trim()].filter(Boolean).join("\n")
    : "";
  const isQuote = invoice.documentType === "OFFERTE";
  const documentLabel = isQuote ? "Offerte" : "Factuur";
  return (
    <Document title={`${documentLabel} ${invoice.invoiceNumber}`} author={profile.companyName}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.company}>
            {logoDataUrl ? <Image src={logoDataUrl} style={styles.logo} /> : null}
            <Text style={styles.companyName}>{profile.companyName}</Text>
            <Text style={styles.muted}>{address}</Text>
            <Text style={styles.muted}>{profile.email}{profile.phone ? `\n${profile.phone}` : ""}</Text>
            <Text style={styles.muted}>{`KVK: ${profile.kvkNumber}\nBTW-id: ${profile.vatId}`}</Text>
          </View>
          <View style={styles.meta}>
            <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
            <View style={styles.metaRow}><Text style={styles.muted}>{isQuote ? "Offertainedatum" : "Factuurdatum"}</Text><Text>{formatDate(invoice.issueDate)}</Text></View>
            <View style={styles.metaRow}><Text style={styles.muted}>{isQuote ? "Geldig tot" : "Vervaldatum"}</Text><Text>{formatDate(invoice.dueDate)}</Text></View>
          </View>
        </View>

        <View style={styles.client}>
          <Text style={styles.label}>{isQuote ? "Offerte aan" : "Factuur aan"}</Text>
          <Text style={styles.clientName}>{invoice.client?.companyName}</Text>
          {invoice.client?.contactPerson ? <Text>{`t.a.v. ${invoice.client.contactPerson}`}</Text> : null}
          <Text style={styles.muted}>{clientAddress}</Text>
          {invoice.client?.vatNumber ? <Text style={styles.muted}>{`BTW-nummer: ${invoice.client.vatNumber}`}</Text> : null}
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.description}>Omschrijving</Text>
            <Text style={styles.quantity}>Aantal</Text>
            <Text style={styles.price}>Prijs excl.</Text>
            <Text style={styles.vat}>BTW</Text>
            <Text style={styles.total}>Bedrag excl.</Text>
          </View>
          {invoice.items.map((item, index) => (
            <View style={styles.row} key={item.id || index}>
              <Text style={styles.description}>{item.description}</Text>
              <Text style={styles.quantity}>{item.quantity.toLocaleString("nl-NL")}</Text>
              <Text style={styles.price}>{formatCurrency(item.unitPriceCents)}</Text>
              <Text style={styles.vat}>{`${item.vatPercentage}%`}</Text>
              <Text style={styles.total}>{formatCurrency(item.lineTotalCents || 0)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalsTable}>
            <View style={styles.totalRow}><Text style={styles.muted}>Subtotaal</Text><Text>{formatCurrency(invoice.subtotalCents)}</Text></View>
            {invoice.vatBreakdown?.map((entry) => (
              <View style={styles.totalRow} key={entry.rate}>
                <Text style={styles.muted}>{`BTW ${entry.rate}%`}</Text>
                <Text>{formatCurrency(entry.amountCents)}</Text>
              </View>
            ))}
            <View style={styles.grandRow}><Text>{isQuote ? "Totaal offerte" : "Totaal te betalen"}</Text><Text>{formatCurrency(invoice.totalCents)}</Text></View>
          </View>
        </View>

        <View style={styles.footer}>
          <View style={styles.footerColumn}>
            <Text style={styles.footerTitle}>{isQuote ? "Geldigheid" : "Betaling"}</Text>
            <Text style={styles.muted}>{isQuote
              ? `Deze offerte is geldig tot ${formatDate(invoice.dueDate)}. Na akkoord ontvang je een factuur met het definitieve bedrag.`
              : `Gelieve ${formatCurrency(invoice.totalCents)} over te maken vóór ${formatDate(invoice.dueDate)} op ${profile.iban} t.n.v. ${profile.companyName} o.v.v. ${invoice.paymentReference || invoice.invoiceNumber}.`}</Text>
          </View>
          <View style={styles.footerColumn}>
            <Text style={styles.footerTitle}>Voorwaarden</Text>
            <Text style={styles.muted}>{invoice.notes || profile.defaultInvoiceTerms}</Text>
          </View>
        </View>
        <Text style={styles.pageNumber} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} fixed />
      </Page>
    </Document>
  );
}
