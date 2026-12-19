-- AlterTable: leverdatum en creditnota-verwijzing op facturen
ALTER TABLE "Invoice" ADD COLUMN "supplyDate" TIMESTAMP(3),
ADD COLUMN "creditOfId" TEXT,
ADD COLUMN "creditOfNumber" TEXT;

-- AlterTable: BTW-categorie per factuurregel
ALTER TABLE "InvoiceItem" ADD COLUMN "vatCategory" TEXT NOT NULL DEFAULT 'STANDARD';

-- Backfill: leid de categorie af uit het bestaande percentage
UPDATE "InvoiceItem" SET "vatCategory" = CASE "vatPercentage"
    WHEN 9 THEN 'REDUCED'
    WHEN 0 THEN 'ZERO'
    ELSE 'STANDARD'
END;

-- AlterTable: KOR-vlag op het bedrijfsprofiel (BTW-id wordt daarmee optioneel)
ALTER TABLE "UserProfile" ADD COLUMN "korApplied" BOOLEAN NOT NULL DEFAULT false;
