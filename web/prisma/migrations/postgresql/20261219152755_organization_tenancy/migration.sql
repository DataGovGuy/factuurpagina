-- Fase 2: platformfundament — organisaties (tenant), memberships en rollen.
-- Zie ADR-0009 (organisatie als tenant) en ADR-0010 (backfill bestaande gegevens).
-- Deze migratie behoudt alle bestaande data: elke bestaande gebruiker krijgt een
-- standaardorganisatie met rol OWNER en alle bestaande domeindata wordt daaraan gekoppeld.

-- CreateTable: organization (tenant)
CREATE TABLE "organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable: membership (user <-> organization met rol)
CREATE TABLE "membership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'OWNER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "membership_pkey" PRIMARY KEY ("id")
);

-- AddColumn: organizationId op domeindata (eerst nullable voor de backfill)
ALTER TABLE "UserProfile" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "Client" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "Invoice" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "Expense" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "TimeEntry" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "InvoiceCounter" ADD COLUMN "organizationId" TEXT;

-- Backfill: één standaardorganisatie per bestaande gebruiker.
-- De organisatienaam wordt waar mogelijk afgeleid van de bedrijfsnaam in het profiel.
INSERT INTO "organization" ("id", "name", "createdAt", "updatedAt")
SELECT
    'org_' || u."id",
    COALESCE(NULLIF((SELECT up."companyName" FROM "UserProfile" up WHERE up."userId" = u."id" LIMIT 1), ''), 'Mijn organisatie'),
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "user" u
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "membership" ("id", "userId", "organizationId", "role", "createdAt", "updatedAt")
SELECT 'mem_' || u."id", u."id", 'org_' || u."id", 'OWNER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "user" u
ON CONFLICT ("id") DO NOTHING;

-- Backfill: koppel bestaande domeindata aan de standaardorganisatie van de eigenaar
UPDATE "UserProfile" SET "organizationId" = 'org_' || "userId" WHERE "organizationId" IS NULL;
UPDATE "Client" SET "organizationId" = 'org_' || "userId" WHERE "organizationId" IS NULL;
UPDATE "Invoice" SET "organizationId" = 'org_' || "userId" WHERE "organizationId" IS NULL;
UPDATE "Expense" SET "organizationId" = 'org_' || "userId" WHERE "organizationId" IS NULL;
UPDATE "TimeEntry" SET "organizationId" = 'org_' || "userId" WHERE "organizationId" IS NULL;
UPDATE "InvoiceCounter" SET "organizationId" = 'org_' || "userId" WHERE "organizationId" IS NULL;

-- Make required
ALTER TABLE "UserProfile" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "Client" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "Invoice" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "Expense" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "TimeEntry" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "InvoiceCounter" ALTER COLUMN "organizationId" SET NOT NULL;

-- Drop old user-scoped unique constraints (organisationscope vervangt deze)
ALTER TABLE "UserProfile" DROP CONSTRAINT "UserProfile_userId_key";
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_userId_documentType_invoiceNumber_key";
ALTER TABLE "InvoiceCounter" DROP CONSTRAINT "InvoiceCounter_userId_year_documentType_key";

-- CreateIndex / unique constraints op organisationscope
CREATE UNIQUE INDEX "UserProfile_organizationId_key" ON "UserProfile"("organizationId");
CREATE UNIQUE INDEX "Invoice_organizationId_documentType_invoiceNumber_key" ON "Invoice"("organizationId", "documentType", "invoiceNumber");
CREATE UNIQUE INDEX "InvoiceCounter_organizationId_year_documentType_key" ON "InvoiceCounter"("organizationId", "year", "documentType");
CREATE UNIQUE INDEX "membership_userId_organizationId_key" ON "membership"("userId", "organizationId");

CREATE INDEX "membership_organizationId_idx" ON "membership"("organizationId");
CREATE INDEX "Client_organizationId_idx" ON "Client"("organizationId");
CREATE INDEX "Invoice_organizationId_status_dueDate_idx" ON "Invoice"("organizationId", "status", "dueDate");
CREATE INDEX "Expense_organizationId_date_idx" ON "Expense"("organizationId", "date");
CREATE INDEX "TimeEntry_organizationId_clientId_isBilled_idx" ON "TimeEntry"("organizationId", "clientId", "isBilled");

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "membership" ADD CONSTRAINT "membership_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Client" ADD CONSTRAINT "Client_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvoiceCounter" ADD CONSTRAINT "InvoiceCounter_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
