import { auth } from "../lib/auth";
import { createInvoice, updateInvoice } from "../lib/invoices";
import { prisma } from "../lib/prisma";
import { ensureDefaultOrganization } from "../lib/organization";

const demoEmail = "demo@diploboard.example";
const demoPassword = "Demo1234!";

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function daysFromNow(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

/**
 * Creates the demo user directly in the database with a properly hashed
 * credential account. This deliberately does NOT go through signUpEmail:
 * seeding must never send real verification email, and the local demo
 * account is explicitly marked as verified so it can be used for local
 * development and testing.
 */
async function createDemoUser() {
  const context = await auth.$context;
  const hashedPassword = await context.password.hash(demoPassword);
  const user = await prisma.user.create({
    data: {
      name: "Demo Ondernemer",
      email: demoEmail,
      // Only the locally seeded demo account is pre-verified. Real users
      // always verify their own email address via the verification link.
      emailVerified: true,
    },
  });
  await prisma.account.create({
    data: {
      accountId: user.id,
      providerId: "credential",
      userId: user.id,
      password: hashedPassword,
    },
  });
  return user;
}

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error(
      "Seeden is uitgeschakeld in productie. Zet ALLOW_DEMO_SEED=true om dit bewust toe te staan.",
    );
  }
  // Extra guard (review 2026-12-19): ook buiten productie nooit seeden op een
  // niet-lokale database, bijv. als lokaal per ongeluk de productie-DATABASE_URL
  // geladen is. Demo-data hoort alleen in een lokale of expliciet toegestane DB.
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const isLocalDatabase =
    databaseUrl.startsWith("file:") ||
    /^postgres(ql)?:\/\/([^@/]+@)?(localhost|127\.0\.0\.1)(:|\/|$)/.test(databaseUrl);
  if (!isLocalDatabase && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error(
      "Seed weigeren: DATABASE_URL wijst niet naar een lokale database. Zet ALLOW_DEMO_SEED=true om dit bewust toe te staan.",
    );
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: demoEmail },
    select: { id: true },
  });
  const user = existingUser ?? (await createDemoUser());
  const membership = await ensureDefaultOrganization(user.id, { organizationName: "Noordstar Studio B.V." });
  const actor = { userId: user.id, organizationId: membership.organizationId };

  await prisma.invoice.deleteMany({ where: { organizationId: actor.organizationId } });
  await prisma.expense.deleteMany({ where: { organizationId: actor.organizationId } });
  await prisma.timeEntry.deleteMany({ where: { organizationId: actor.organizationId } });
  await prisma.client.deleteMany({ where: { organizationId: actor.organizationId } });
  await prisma.invoiceCounter.deleteMany({ where: { organizationId: actor.organizationId } });

  const profileData = {
    companyName: "Noordstar Studio B.V.",
    address: "Herengracht 123",
    postalCode: "1015 BG",
    city: "Amsterdam",
    country: "Nederland",
    kvkNumber: "87654321",
    vatId: "NL812345678B01",
    iban: "NL91 ABNA 0417 1643 00",
    bic: "ABNANL2A",
    email: "hello@noordstar.example",
    phone: "+31 20 123 4567",
    defaultInvoiceTerms: "Betaling binnen 30 dagen na factuurdatum. Vermeld altijd het factuurnummer bij de betaling.",
    paymentTermDays: 30,
    defaultHourlyRateCents: 8500,
  };
  await prisma.userProfile.upsert({
    where: { organizationId: actor.organizationId },
    create: { ...profileData, userId: user.id, organizationId: actor.organizationId },
    update: profileData,
  });

  const clientData = [
    {
      companyName: "Van Dijk Design B.V.",
      contactPerson: "Sanne van Dijk",
      email: "sanne@vandijk-design.example",
      address: "Prinsengracht 456",
      postalCode: "1017 KC",
      city: "Amsterdam",
      kvkNumber: "12345678",
      vatNumber: "NL823456789B01",
    },
    {
      companyName: "Bakker & Zn. Bouw B.V.",
      contactPerson: "Jeroen Bakker",
      email: "jeroen@bakkerbouw.example",
      address: "Stationsplein 12",
      postalCode: "3511 ED",
      city: "Utrecht",
      kvkNumber: "23456789",
      vatNumber: "NL834567890B01",
    },
    {
      companyName: "De Vries Consultancy",
      contactPerson: "Eva de Vries",
      email: "eva@devriesconsult.example",
      address: "Wilhelminakade 88",
      postalCode: "3072 AP",
      city: "Rotterdam",
      kvkNumber: "34567890",
      vatNumber: "NL845678901B01",
    },
  ];
  const clients = [];
  for (const data of clientData) {
    clients.push(await prisma.client.create({ data: { ...data, userId: user.id, organizationId: actor.organizationId } }));
  }

  const paidInvoice = await createInvoice(actor, {
    clientId: clients[0].id,
    issueDate: isoDate(daysFromNow(-75)),
    dueDate: isoDate(daysFromNow(-45)),
    documentType: "FACTUUR",
    status: "VERZONDEN",
    notes: profileData.defaultInvoiceTerms,
    paymentReference: "",
    timeEntryIds: [],
    items: [
      { description: "Merkstrategie en creatief advies", quantity: 1, unitPriceCents: 125000, vatCategory: "STANDARD" },
      { description: "Workshops en alignment", quantity: 2, unitPriceCents: 45000, vatCategory: "STANDARD" },
    ],
  });
  await updateInvoice(paidInvoice.id, actor, { status: "BETAALD" });
  await createInvoice(actor, {
    clientId: clients[1].id,
    issueDate: isoDate(daysFromNow(-45)),
    dueDate: isoDate(daysFromNow(-10)),
    documentType: "FACTUUR",
    status: "VERZONDEN",
    notes: profileData.defaultInvoiceTerms,
    paymentReference: "",
    timeEntryIds: [],
    items: [
      { description: "Projectmanagement nieuwbouw", quantity: 18, unitPriceCents: 9500, vatCategory: "STANDARD" },
      { description: "Reiskosten", quantity: 1, unitPriceCents: 8750, vatCategory: "REDUCED" },
    ],
  });
  await createInvoice(actor, {
    clientId: clients[2].id,
    issueDate: isoDate(daysFromNow(-12)),
    dueDate: isoDate(daysFromNow(18)),
    documentType: "FACTUUR",
    status: "VERZONDEN",
    notes: profileData.defaultInvoiceTerms,
    paymentReference: "",
    timeEntryIds: [],
    items: [
      { description: "Financieel en operationeel advies", quantity: 6.5, unitPriceCents: 11000, vatCategory: "STANDARD" },
    ],
  });
  await createInvoice(actor, {
    clientId: clients[0].id,
    issueDate: isoDate(new Date()),
    dueDate: isoDate(daysFromNow(30)),
    documentType: "FACTUUR",
    status: "CONCEPT",
    notes: profileData.defaultInvoiceTerms,
    paymentReference: "",
    timeEntryIds: [],
    items: [
      { description: "Ontwerp sprint website", quantity: 1, unitPriceCents: 245000, vatCategory: "STANDARD" },
    ],
  });
  await createInvoice(actor, {
    clientId: clients[2].id,
    issueDate: isoDate(daysFromNow(-5)),
    dueDate: isoDate(daysFromNow(25)),
    documentType: "OFFERTE",
    status: "VERZONDEN",
    notes: "Deze offerte is geldig tot de genoemde datum. Prijzen zijn exclusief BTW.",
    paymentReference: "",
    timeEntryIds: [],
    items: [
      { description: "Ontwerp en productie interactief jaarrapport", quantity: 1, unitPriceCents: 375000, vatCategory: "STANDARD" },
    ],
  });

  const timeEntries = [
    { clientId: clients[0].id, projectName: "Website", description: "Designreview homepage", durationMinutes: 120, hourlyRateCents: 8500, daysAgo: 2, isBilled: false },
    { clientId: clients[0].id, projectName: "Website", description: "Componenten designsystem", durationMinutes: 90, hourlyRateCents: 8500, daysAgo: 1, isBilled: false },
    { clientId: clients[1].id, projectName: "Nieuwbouw", description: "Bouwvergadering op locatie", durationMinutes: 180, hourlyRateCents: 9500, daysAgo: 4, isBilled: false },
    { clientId: clients[0].id, projectName: "Merkstrategie", description: "Strategiesessie", durationMinutes: 75, hourlyRateCents: 11000, daysAgo: 8, isBilled: true },
  ];
  for (const entry of timeEntries) {
    const startTime = daysFromNow(-entry.daysAgo);
    startTime.setHours(9, 0, 0, 0);
    const endTime = new Date(startTime.getTime() + entry.durationMinutes * 60000);
    await prisma.timeEntry.create({
      data: {
        userId: user.id,
        organizationId: actor.organizationId,
        clientId: entry.clientId,
        projectName: entry.projectName,
        description: entry.description,
        startTime,
        endTime,
        durationMinutes: entry.durationMinutes,
        hourlyRateCents: entry.hourlyRateCents,
        isBilled: entry.isBilled,
        invoiceId: entry.isBilled ? paidInvoice.id : null,
      },
    });
  }
  const activeStart = new Date(Date.now() - 25 * 60000);
  await prisma.timeEntry.create({
    data: {
      userId: user.id,
      organizationId: actor.organizationId,
      clientId: clients[0].id,
      projectName: "Website",
      description: "Live designreview met klant",
      startTime: activeStart,
      hourlyRateCents: 8500,
    },
  });

  const expenses = [
    { supplier: "Adobe Systems", daysAgo: 3, amountExclCents: 5785, vatAmountCents: 1215, category: "Software", status: "VERWERKT" },
    { supplier: "NS Zakelijk", daysAgo: 5, amountExclCents: 4128, vatAmountCents: 372, category: "Reizen", status: "VERWERKT" },
    { supplier: "Kantoorboekhandel Centraal", daysAgo: 1, amountExclCents: 8264, vatAmountCents: 1736, category: "Kantoor", status: "TE_CONTROLEREN" },
  ];
  for (const expense of expenses) {
    await prisma.expense.create({
      data: {
        userId: user.id,
        organizationId: actor.organizationId,
        supplier: expense.supplier,
        date: daysFromNow(-expense.daysAgo),
        amountExclCents: expense.amountExclCents,
        vatAmountCents: expense.vatAmountCents,
        totalCents: expense.amountExclCents + expense.vatAmountCents,
        category: expense.category,
        status: expense.status,
      },
    });
  }

  console.log(`Demo-data klaar voor ${demoEmail} / ${demoPassword}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
