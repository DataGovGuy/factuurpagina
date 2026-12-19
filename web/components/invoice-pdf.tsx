/* eslint-disable jsx-a11y/alt-text -- @react-pdf/renderer Image heeft geen alt-prop */
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { UserProfile } from "@/lib/generated/prisma/client";
import { formatCurrency, formatDate } from "@/lib/format";
import type { InvoiceDTO } from "@/types";

// Bewust neutraal: de factuur is van de organisatie, niet van Diploboard.
const colors = {
  navy: "#1f2937",
  accent: "#374151",
  text: "#1e293b",
  muted: "#64748b",
  border: "#dbe3ef",
  light: "#f8fafc",
  accentLight: "#f3f4f6",
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 40,
    paddingHorizontal: 44,
    paddingBottom: 48,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: colors.text,
    lineHeight: 1.35,
  },
  accentBar: { height: 5, backgroundColor: colors.accent, marginBottom: 22 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 },
  headerCompany: { width: "52%" },
  logo: { width: 120, height: 48, objectFit: "contain", marginBottom: 10 },
  companyName: { fontSize: 18, fontFamily: "Helvetica-Bold", color: colors.navy },
  headerContact: { fontSize: 8.5, color: colors.muted, lineHeight: 1.45, marginTop: 7 },
  documentMeta: { width: "44%", alignItems: "flex-end" },
  documentTitle: { fontSize: 25, fontFamily: "Helvetica-Bold", color: colors.accent, letterSpacing: 1.4, lineHeight: 1.1, marginBottom: 8 },
  invoiceNumber: { fontSize: 12, fontFamily: "Helvetica-Bold", color: colors.navy, lineHeight: 1.2, marginBottom: 12 },
  metaRow: { flexDirection: "row", justifyContent: "flex-end", marginTop: 4 },
  metaLabel: { color: colors.muted, fontSize: 8.5, marginRight: 12 },
  metaValue: { fontSize: 8.5, fontFamily: "Helvetica-Bold", color: colors.text },
  parties: { flexDirection: "row", gap: 14, marginBottom: 22 },
  partyCard: {
    flex: 1,
    backgroundColor: colors.light,
    border: 1,
    borderColor: "#e2e8f0",
    borderRadius: 7,
    padding: 14,
  },
  partyLabel: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: colors.accent, textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 7 },
  partyName: { fontSize: 11, fontFamily: "Helvetica-Bold", color: colors.navy, marginBottom: 4 },
  partyText: { fontSize: 8.5, color: "#475569", lineHeight: 1.45, marginTop: 3 },
  table: { marginBottom: 18 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: colors.navy,
    color: "#ffffff",
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
  },
  row: {
    flexDirection: "row",
    borderBottom: 1,
    borderColor: "#e2e8f0",
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: "flex-start",
  },
  rowAlternate: { backgroundColor: colors.light },
  description: { width: "44%", paddingRight: 8 },
  quantity: { width: "10%", textAlign: "right" },
  price: { width: "16%", textAlign: "right" },
  vat: { width: "10%", textAlign: "right" },
  total: { width: "20%", textAlign: "right" },
  lineTotal: { fontFamily: "Helvetica-Bold", color: colors.navy },
  summary: { flexDirection: "row", justifyContent: "space-between", gap: 18, marginBottom: 20 },
  paymentBox: {
    width: "52%",
    backgroundColor: colors.accentLight,
    borderRadius: 7,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    padding: 14,
  },
  paymentTitle: { fontSize: 8, fontFamily: "Helvetica-Bold", color: colors.accent, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 7 },
  paymentRow: { flexDirection: "row", justifyContent: "space-between", gap: 8, marginTop: 5 },
  paymentLabel: { width: "28%", fontSize: 8, color: colors.muted },
  paymentValue: { flex: 1, fontSize: 8.5, fontFamily: "Helvetica-Bold", color: colors.text, textAlign: "right" },
  paymentNote: { fontSize: 8.5, color: "#475569", lineHeight: 1.45, marginTop: 7 },
  totalsTable: { width: "44%" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, gap: 12 },
  totalLabel: { color: colors.muted, fontSize: 8.5 },
  totalValue: { color: colors.text, fontSize: 8.5, textAlign: "right" },
  grandTotal: { backgroundColor: colors.navy, borderRadius: 7, padding: 14, marginTop: 8 },
  grandLabel: { color: "#d1d5db", fontSize: 8, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.5 },
  grandAmount: { color: "#ffffff", fontSize: 18, fontFamily: "Helvetica-Bold", marginTop: 4 },
  footer: { flexDirection: "row", gap: 20, borderTop: 1, borderColor: colors.border, paddingTop: 12 },
  footerColumn: { flex: 1 },
  footerTitle: { fontSize: 8, fontFamily: "Helvetica-Bold", color: colors.navy, marginBottom: 5 },
  footerText: { fontSize: 8, color: colors.muted, lineHeight: 1.45 },
  pageNumber: { position: "absolute", bottom: 22, left: 44, right: 44, textAlign: "right", color: colors.muted, fontSize: 7.5 },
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
  const contact = [profile.email, profile.phone].filter(Boolean).join("\n");
  const isQuote = invoice.documentType === "OFFERTE";
  const isCredit = invoice.documentType === "CREDITNOTA";
  const documentLabel = isQuote ? "OFFERTE" : isCredit ? "CREDITNOTA" : "FACTUUR";
  const documentTitle = isQuote ? "Offerte" : isCredit ? "Creditnota" : "Factuur";
  const dateLabel = isQuote ? "Offertedatum" : isCredit ? "Creditnotadatum" : "Factuurdatum";
  const hasReverseCharge = invoice.items.some((item) => item.vatCategory === "REVERSE_CHARGE");
  const hasExempt = invoice.items.some((item) => item.vatCategory === "EXEMPT");
  const showSupplyDate = Boolean(invoice.supplyDate) && invoice.supplyDate !== invoice.issueDate;

  return (
    <Document title={`${documentTitle} ${invoice.invoiceNumber}`} author={profile.companyName}>
      <Page size="A4" style={styles.page}>
        <View style={styles.accentBar} fixed />

        <View style={styles.header} wrap={false}>
          <View style={styles.headerCompany}>
            {logoDataUrl ? <Image src={logoDataUrl} style={styles.logo} /> : null}
            <Text style={styles.companyName}>{profile.companyName}</Text>
            {contact ? <Text style={styles.headerContact}>{contact}</Text> : null}
          </View>
          <View style={styles.documentMeta}>
            <Text style={styles.documentTitle}>{documentLabel}</Text>
            <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>{dateLabel}</Text>
              <Text style={styles.metaValue}>{formatDate(invoice.issueDate)}</Text>
            </View>
            {showSupplyDate ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Leverdatum</Text>
                <Text style={styles.metaValue}>{formatDate(invoice.supplyDate)}</Text>
              </View>
            ) : null}
            {isCredit && invoice.creditOfNumber ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Bij factuur</Text>
                <Text style={styles.metaValue}>{invoice.creditOfNumber}</Text>
              </View>
            ) : null}
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>{isQuote ? "Geldig tot" : "Vervaldatum"}</Text>
              <Text style={styles.metaValue}>{formatDate(invoice.dueDate)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.parties} wrap={false}>
          <View style={styles.partyCard}>
            <Text style={styles.partyLabel}>Van</Text>
            <Text style={styles.partyName}>{profile.companyName}</Text>
            <Text style={styles.partyText}>{address}</Text>
            <Text style={styles.partyText}>{`KVK: ${profile.kvkNumber}`}</Text>
            {profile.vatId ? <Text style={styles.partyText}>{`BTW-id: ${profile.vatId}`}</Text> : null}
          </View>
          <View style={styles.partyCard}>
            <Text style={styles.partyLabel}>{isQuote ? "Offerte aan" : isCredit ? "Creditnota aan" : "Factuur aan"}</Text>
            <Text style={styles.partyName}>{invoice.client?.companyName || "—"}</Text>
            {invoice.client?.contactPerson ? <Text style={styles.partyText}>{`t.a.v. ${invoice.client.contactPerson}`}</Text> : null}
            <Text style={styles.partyText}>{clientAddress}</Text>
            {invoice.client?.kvkNumber ? <Text style={styles.partyText}>{`KVK: ${invoice.client.kvkNumber}`}</Text> : null}
            {invoice.client?.vatNumber ? <Text style={styles.partyText}>{`BTW-nummer: ${invoice.client.vatNumber}`}</Text> : null}
            {invoice.client?.email ? <Text style={styles.partyText}>{invoice.client.email}</Text> : null}
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader} wrap={false}>
            <Text style={styles.description}>Omschrijving</Text>
            <Text style={styles.quantity}>Aantal</Text>
            <Text style={styles.price}>Prijs excl.</Text>
            <Text style={styles.vat}>BTW</Text>
            <Text style={styles.total}>Bedrag excl.</Text>
          </View>
          {invoice.items.map((item, index) => (
            <View style={[styles.row, index % 2 === 1 ? styles.rowAlternate : {}]} key={item.id || index} wrap={false}>
              <Text style={styles.description}>{item.description}</Text>
              <Text style={styles.quantity}>{item.quantity.toLocaleString("nl-NL")}</Text>
              <Text style={styles.price}>{formatCurrency(item.unitPriceCents)}</Text>
              <Text style={styles.vat}>
                {item.vatCategory === "EXEMPT" ? "vrijgest." : item.vatCategory === "REVERSE_CHARGE" ? "verlegd" : `${item.vatPercentage}%`}
              </Text>
              <Text style={[styles.total, styles.lineTotal]}>{formatCurrency(item.lineTotalCents || 0)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.summary} wrap={false}>
          <View style={styles.paymentBox}>
            <Text style={styles.paymentTitle}>{isCredit ? "Verrekening" : isQuote ? "Geldigheid" : "Betalingsgegevens"}</Text>
            {isCredit ? (
              <>
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>Bij factuur</Text>
                  <Text style={styles.paymentValue}>{invoice.creditOfNumber || "—"}</Text>
                </View>
                <Text style={styles.paymentNote}>Dit creditbedrag wordt verrekend met de originele factuur.</Text>
              </>
            ) : isQuote ? (
              <>
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>Geldig tot</Text>
                  <Text style={styles.paymentValue}>{formatDate(invoice.dueDate)}</Text>
                </View>
                <Text style={styles.paymentNote}>Na akkoord ontvang je een factuur met het definitieve bedrag.</Text>
              </>
            ) : (
              <>
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>IBAN</Text>
                  <Text style={styles.paymentValue}>{profile.iban || "—"}</Text>
                </View>
                {profile.bic ? (
                  <View style={styles.paymentRow}>
                    <Text style={styles.paymentLabel}>BIC</Text>
                    <Text style={styles.paymentValue}>{profile.bic}</Text>
                  </View>
                ) : null}
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>Kenmerk</Text>
                  <Text style={styles.paymentValue}>{invoice.paymentReference || invoice.invoiceNumber}</Text>
                </View>
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>Vervaldatum</Text>
                  <Text style={styles.paymentValue}>{formatDate(invoice.dueDate)}</Text>
                </View>
              </>
            )}
          </View>

          <View style={styles.totalsTable}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotaal</Text>
              <Text style={styles.totalValue}>{formatCurrency(invoice.subtotalCents)}</Text>
            </View>
            {invoice.vatBreakdown?.map((entry) => (
              <View style={styles.totalRow} key={entry.rate}>
                <Text style={styles.totalLabel}>{`BTW ${entry.rate}%`}</Text>
                <Text style={styles.totalValue}>{formatCurrency(entry.amountCents)}</Text>
              </View>
            ))}
            {hasReverseCharge ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>BTW verlegd</Text>
                <Text style={styles.totalValue}>afnemer is verschuldigd</Text>
              </View>
            ) : null}
            {hasExempt ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Vrijgesteld van btw</Text>
                <Text style={styles.totalValue}>art. 11 Wet OB</Text>
              </View>
            ) : null}
            <View style={styles.grandTotal}>
              <Text style={styles.grandLabel}>{isCredit ? "Totaal te crediteren" : isQuote ? "Totaal offerte" : "Totaal te betalen"}</Text>
              <Text style={styles.grandAmount}>{formatCurrency(invoice.totalCents)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer} wrap={false}>
          <View style={styles.footerColumn}>
            <Text style={styles.footerTitle}>Voorwaarden</Text>
            <Text style={styles.footerText}>{invoice.notes || profile.defaultInvoiceTerms}</Text>
          </View>
          <View style={styles.footerColumn}>
            <Text style={styles.footerTitle}>Vragen over dit document?</Text>
            <Text style={styles.footerText}>{contact}</Text>
          </View>
        </View>
        <Text style={styles.pageNumber} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} fixed />
      </Page>
    </Document>
  );
}
