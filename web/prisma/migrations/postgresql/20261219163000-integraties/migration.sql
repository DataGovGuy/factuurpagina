-- CreateTable
CREATE TABLE "integrationConnection" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "integrationKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIEF',
    "externalRef" TEXT NOT NULL DEFAULT '',
    "externalLabel" TEXT NOT NULL DEFAULT '',
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integrationConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "integrationConnection_organizationId_idx" ON "integrationConnection"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "integrationConnection_organizationId_integrationKey_key" ON "integrationConnection"("organizationId", "integrationKey");

-- AddForeignKey
ALTER TABLE "integrationConnection" ADD CONSTRAINT "integrationConnection_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

