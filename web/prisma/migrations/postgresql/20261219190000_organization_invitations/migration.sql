-- CreateTable: organisatie-uitnodigingen (e-mailflow met eenmalige, verlopende token)
CREATE TABLE "organizationInvitation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'VIEWER',
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizationInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizationInvitation_tokenHash_key" ON "organizationInvitation"("tokenHash");

-- CreateIndex
CREATE INDEX "organizationInvitation_organizationId_idx" ON "organizationInvitation"("organizationId");

-- AddForeignKey
ALTER TABLE "organizationInvitation" ADD CONSTRAINT "organizationInvitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
