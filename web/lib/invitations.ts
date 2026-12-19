import { createHash, randomBytes } from "crypto";
import { HttpError } from "./errors";
import { prisma } from "./prisma";

/**
 * Organisatie-uitnodigingen: eenmalige, verlopende tokens per e-mail.
 * De token zelf gaat alleen in de e-mail; in de database staat uitsluitend
 * de SHA-256-hash, zodat een database-lek geen bruikbare links oplevert.
 */

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dagen

export function generateInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type InvitationWithOrganization = {
  id: string;
  organizationId: string;
  email: string;
  role: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  organization: { name: string };
};

/**
 * Zoekt een uitnodiging op token-hash en controleert geldigheid
 * (bestaan, nog niet geaccepteerd, niet verlopen). Gooit een HttpError
 * met een bewust neutrale melding bij ongeldige tokens.
 */
export async function findValidInvitation(token: string): Promise<InvitationWithOrganization> {
  const invitation = await prisma.organizationInvitation.findUnique({
    where: { tokenHash: hashInvitationToken(token) },
    include: { organization: { select: { name: true } } },
  });
  if (!invitation || invitation.acceptedAt || invitation.expiresAt.getTime() <= Date.now()) {
    throw new HttpError(410, "Deze uitnodiging is ongeldig, al gebruikt of verlopen. Vraag een nieuwe uitnodiging aan.");
  }
  return invitation;
}
