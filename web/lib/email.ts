import { Resend } from "resend";

/**
 * Server-only transactional email via Resend.
 *
 * Never called from client components. Requires RESEND_API_KEY and EMAIL_FROM
 * to be configured; missing configuration is a hard error, never a simulated
 * send. In non-production environments EMAIL_TEST_RECIPIENT can redirect all
 * mail to a single test mailbox (the intended recipient is noted in the body).
 */

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM = process.env.EMAIL_FROM || "Factuurpagina <no-reply@diplobots.eu>";
const REPLY_TO = process.env.EMAIL_REPLY_TO || undefined;

const BRAND = "#1e293b";
const ACCENT = "#0ea5e9";

function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000"
  );
}

function layout({
  title,
  preheader,
  body,
  cta,
}: {
  title: string;
  preheader: string;
  body: string;
  cta?: { label: string; url: string };
}) {
  const button = cta
    ? `<tr><td align="center" style="padding:8px 0 24px 0;">
        <a href="${cta.url}" style="display:inline-block;background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 28px;border-radius:8px;">${cta.label}</a>
      </td></tr>
      <tr><td style="padding:0 0 24px 0;color:#64748b;font-size:12px;line-height:18px;word-break:break-all;">
        Werkt de knop niet? Kopieer deze link naar je browser:<br/>
        <a href="${cta.url}" style="color:${ACCENT};">${cta.url}</a>
      </td></tr>`
    : "";

  return `<!doctype html>
<html lang="nl">
  <head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;">${preheader}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr><td style="background:${BRAND};padding:20px 32px;">
            <span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:0.2px;">Factuurpagina</span>
          </td></tr>
          <tr><td style="padding:32px;">
            <h1 style="margin:0 0 16px 0;font-size:20px;color:#0f172a;">${title}</h1>
            <div style="font-size:14px;line-height:22px;color:#334155;">${body}</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">${button}</table>
          </td></tr>
          <tr><td style="padding:16px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:12px;line-height:18px;">
            Je ontvangt deze e-mail omdat er een actie op je Factuurpagina-account is uitgevoerd.
            Herken je deze actie niet? Neem dan contact op via
            <a href="mailto:${REPLY_TO ?? "no-reply@diplobots.eu"}" style="color:${ACCENT};">${REPLY_TO ?? "no-reply@diplobots.eu"}</a>.
          </td></tr>
        </table>
        <p style="color:#94a3b8;font-size:11px;margin-top:16px;">${appUrl()}</p>
      </td></tr>
    </table>
  </body>
</html>`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function send({
  to,
  subject,
  html,
  text,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
}) {
  // Log-only transport voor development en preview: verstuurt geen echte mail
  // en verbruikt dus geen Resend-quotum. Zet EMAIL_TRANSPORT=log in .env.local.
  // Let op: op Vercel is NODE_ENV altijd "production", daarom sturen we op
  // VERCEL_ENV (ontbreekt lokaal → log-transport blijft lokaal werken).
  // Er worden bewust géén mailteksten gelogd: die kunnen verificatie- en
  // reset-tokens bevatten (review 2026-12-19).
  if (process.env.EMAIL_TRANSPORT === "log" && process.env.VERCEL_ENV !== "production") {
    console.info("[email:log]", { to, subject });
    return;
  }

  if (!resend) {
    throw new Error(
      "RESEND_API_KEY is niet geconfigureerd; e-mail kan niet worden verzonden.",
    );
  }

  let recipient = to;
  let note = "";
  if (process.env.EMAIL_TEST_RECIPIENT && process.env.VERCEL_ENV !== "production") {
    recipient = process.env.EMAIL_TEST_RECIPIENT;
    note = `<p style="font-size:12px;color:#b45309;">Testomgeving: oorspronkelijk bedoeld voor ${escapeHtml(to)}.</p>`;
  }

  const { error } = await resend.emails.send({
    from: FROM,
    to: recipient,
    replyTo: REPLY_TO,
    subject,
    html: html.replace("</body>", `${note}</body>`),
    text,
  });
  if (error) {
    throw new Error(`E-mail verzenden mislukt: ${error.message}`);
  }
}

export async function sendVerificationEmail({
  to,
  name,
  url,
}: {
  to: string;
  name: string;
  url: string;
}) {
  const safeName = escapeHtml(name);
  await send({
    to,
    subject: "Bevestig je e-mailadres voor Factuurpagina",
    html: layout({
      title: "Bevestig je e-mailadres",
      preheader: "Klik op de knop om je e-mailadres te bevestigen. De link is 24 uur geldig.",
      body: `<p>Hallo ${safeName},</p>
        <p>Bedankt voor je registratie bij Factuurpagina. Bevestig je e-mailadres om je account te activeren en in te loggen.</p>
        <p>Deze link is <strong>24 uur</strong> geldig en kan eenmalig worden gebruikt.</p>`,
      cta: { label: "Bevestig e-mailadres", url },
    }),
    text: `Hallo ${name},\n\nBevestig je e-mailadres voor Factuurpagina via deze link (24 uur geldig, eenmalig te gebruiken):\n${url}\n\nWerkte je niet aan dit account? Negeer deze e-mail dan.`,
  });
}

export async function sendWelcomeEmail({ to, name }: { to: string; name: string }) {
  const safeName = escapeHtml(name);
  await send({
    to,
    subject: "Welkom bij Factuurpagina!",
    html: layout({
      title: "Je account is geactiveerd",
      preheader: "Je e-mailadres is bevestigd. Je kunt nu inloggen.",
      body: `<p>Hallo ${safeName},</p>
        <p>Je e-mailadres is bevestigd en je account is nu actief. Je kunt direct inloggen en je eerste factuur aanmaken.</p>
        <p>Veiligheidstip: zet tweefactorauthenticatie aan via <strong>Instellingen → Beveiliging</strong>.</p>`,
      cta: { label: "Inloggen", url: `${appUrl()}/login` },
    }),
    text: `Hallo ${name},\n\nJe e-mailadres is bevestigd en je account is actief. Log in op ${appUrl()}/login.\n\nVeiligheidstip: zet tweefactorauthenticatie aan via Instellingen → Beveiliging.`,
  });
}

export async function sendPasswordResetEmail({
  to,
  name,
  url,
}: {
  to: string;
  name: string;
  url: string;
}) {
  const safeName = escapeHtml(name);
  await send({
    to,
    subject: "Reset je wachtwoord voor Factuurpagina",
    html: layout({
      title: "Wachtwoord resetten",
      preheader: "Gebruik de eenmalige link om een nieuw wachtwoord te kiezen. De link is 60 minuten geldig.",
      body: `<p>Hallo ${safeName},</p>
        <p>We hebben een verzoek ontvangen om je wachtwoord te resetten. Kies via de knop hieronder een nieuw wachtwoord.</p>
        <p>Deze link is <strong>60 minuten</strong> geldig en kan eenmalig worden gebruikt. Na een geslaagde reset worden al je bestaande sessies op alle apparaten ingetrokken.</p>
        <p>Heb je dit verzoek niet gedaan? Dan kun je deze e-mail veilig negeren; je wachtwoord blijft ongewijzigd.</p>`,
      cta: { label: "Kies nieuw wachtwoord", url },
    }),
    text: `Hallo ${name},\n\nReset je wachtwoord via deze eenmalige link (60 minuten geldig):\n${url}\n\nHeb je dit niet aangevraagd? Negeer deze e-mail dan.`,
  });
}

export async function sendPasswordChangedEmail({
  to,
  name,
}: {
  to: string;
  name: string;
}) {
  const safeName = escapeHtml(name);
  await send({
    to,
    subject: "Je wachtwoord is gewijzigd",
    html: layout({
      title: "Wachtwoord gewijzigd",
      preheader: "Dit is een bevestiging dat je wachtwoord zojuist is gewijzigd.",
      body: `<p>Hallo ${safeName},</p>
        <p>Je wachtwoord voor Factuurpagina is zojuist gewijzigd. Als je dit zelf hebt gedaan, is er niets aan de hand.</p>
        <p><strong>Herken je deze wijziging niet?</strong> Reset direct je wachtwoord via de inlogpagina en neem contact met ons op.</p>`,
      cta: { label: "Naar de inlogpagina", url: `${appUrl()}/login` },
    }),
    text: `Hallo ${name},\n\nJe wachtwoord voor Factuurpagina is zojuist gewijzigd. Herken je dit niet? Reset direct je wachtwoord via ${appUrl()}/login en neem contact op.`,
  });
}

export async function sendEmailChangeNotice({
  to,
  name,
  newEmail,
}: {
  to: string;
  name: string;
  newEmail: string;
}) {
  const safeName = escapeHtml(name);
  const safeNewEmail = escapeHtml(newEmail);
  await send({
    to,
    subject: "Verzoek om je e-mailadres te wijzigen",
    html: layout({
      title: "E-mailadres wijzigen",
      preheader: `Er is een verzoek ingediend om je e-mailadres te wijzigen naar ${newEmail}.`,
      body: `<p>Hallo ${safeName},</p>
        <p>Er is een verzoek ingediend om het e-mailadres van je Factuurpagina-account te wijzigen naar <strong>${safeNewEmail}</strong>.</p>
        <p>Het nieuwe adres moet eerst worden bevestigd via een verificatielink die naar dat adres is verzonden. Tot die tijd blijft je huidige e-mailadres actief.</p>
        <p><strong>Heb je dit verzoek niet gedaan?</strong> Wijzig dan direct je wachtwoord en neem contact met ons op.</p>`,
    }),
    text: `Hallo ${name},\n\nEr is een verzoek ingediend om je e-mailadres te wijzigen naar ${newEmail}. Het nieuwe adres moet eerst worden bevestigd. Heb je dit niet aangevraagd? Wijzig je wachtwoord en neem contact op.`,
  });
}

export async function sendOrganizationInvitationEmail({
  to,
  organizationName,
  roleLabel,
  url,
  expiresAt,
}: {
  to: string;
  organizationName: string;
  roleLabel: string;
  url: string;
  expiresAt: Date;
}) {
  const safeOrg = escapeHtml(organizationName);
  const safeRole = escapeHtml(roleLabel);
  const expiry = new Intl.DateTimeFormat("nl-NL", { dateStyle: "long" }).format(expiresAt);
  await send({
    to,
    subject: `Uitnodiging voor ${organizationName} op Factuurpagina`,
    html: layout({
      title: `Uitnodiging voor ${safeOrg}`,
      preheader: `Je bent uitgenodigd om lid te worden van ${safeOrg} als ${safeRole}.`,
      body: `<p>Je bent uitgenodigd om lid te worden van <strong>${safeOrg}</strong> op Factuurpagina, met de rol <strong>${safeRole}</strong>.</p>
        <p>Accepteer de uitnodiging via de knop hieronder. De link is eenmalig bruikbaar en verloopt op <strong>${expiry}</strong>.</p>
        <p>Heb je nog geen account? Maak er eerst een aan met dit e-mailadres en open daarna deze link opnieuw.</p>
        <p><strong>Verwacht je deze uitnodiging niet?</strong> Je kunt deze e-mail veilig negeren; er wordt zonder jouw acceptatie niets toegevoegd.</p>`,
      cta: { label: "Uitnodiging accepteren", url },
    }),
    text: `Je bent uitgenodigd voor ${organizationName} (rol: ${roleLabel}). Accepteer via deze eenmalige link (verloopt op ${expiry}):\n${url}\n\nHeb je nog geen account? Maak er eerst een aan met dit e-mailadres en open daarna deze link opnieuw.`,
  });
}
