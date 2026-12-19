import { NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { saveUpload } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

type Extraction = {
  supplier: string;
  date: string;
  totalCents: number;
  amountExclCents: number;
  vatAmountCents: number;
  category: string;
};

function parseDutchAmount(value: string) {
  let normalized = value.replace(/[€\s]/g, "");
  if (normalized.includes(",") && normalized.includes(".")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else if (normalized.includes(",")) {
    normalized = normalized.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(normalized)) {
    normalized = normalized.replace(/\./g, "");
  }
  const amount = Number(normalized);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

function normalizeExtraction(value: Partial<Extraction>): Extraction {
  const totalCents = Math.max(0, Math.round(Number(value.totalCents) || 0));
  const vatAmountCents = Math.max(0, Math.round(Number(value.vatAmountCents) || 0));
  const amountExclCents = Math.max(0, Math.round(Number(value.amountExclCents) || Math.max(0, totalCents - vatAmountCents)));
  return {
    supplier: String(value.supplier || "").slice(0, 200),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(value.date)) ? String(value.date) : "",
    totalCents,
    amountExclCents,
    vatAmountCents,
    category: String(value.category || "Algemeen").slice(0, 100),
  };
}

function parseReceiptText(text: string): Extraction {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const amountPattern = /(?:€\s*)?(\d{1,3}(?:[.\s]\d{3})*|\d+),(\d{2})/g;
  const amounts = [...text.matchAll(amountPattern)].map((match) => parseDutchAmount(match[0]));
  const totalLines = lines.filter((line) => /totaal|te betalen|total/i.test(line));
  const totalAmounts = totalLines.flatMap((line) =>
    [...line.matchAll(amountPattern)].map((match) => parseDutchAmount(match[0])),
  );
  const totalCents = totalAmounts.at(-1) || Math.max(0, ...amounts);
  const dateMatch = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/);
  const date = dateMatch
    ? `${dateMatch[3]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[1].padStart(2, "0")}`
    : "";
  const vatLine = lines.find((line) => /(btw|vat)/i.test(line) && /\d+,\d{2}/.test(line));
  const vatMatch = vatLine?.match(amountPattern);
  const rateMatch = text.match(/(21|9)\s*%/);
  let vatAmountCents = vatMatch ? parseDutchAmount(vatMatch[0]) : 0;
  if (!vatAmountCents && rateMatch && totalCents) {
    const rate = Number(rateMatch[1]);
    const excl = Math.round(totalCents / (1 + rate / 100));
    vatAmountCents = totalCents - excl;
  }
  const supplier = lines.find((line) =>
    line.length > 2 && !/factuur|invoice|btw|kvk|datum|date|totaal/i.test(line),
  ) || "";
  return normalizeExtraction({
    supplier,
    date,
    totalCents,
    vatAmountCents,
    amountExclCents: Math.max(0, totalCents - vatAmountCents),
    category: "Algemeen",
  });
}

async function extractText(file: File, buffer: Buffer) {
  if (file.type === "application/pdf") {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["nld", "eng"]);
  try {
    const result = await worker.recognize(buffer);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}

async function extractWithOpenAI(file: File, buffer: Buffer, text: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.OPENAI_OCR_MODEL || "gpt-4o-mini";
  const instruction = `Extract receipt data and return only JSON with keys supplier, date (YYYY-MM-DD), totalCents, amountExclCents, vatAmountCents and category. Use integer euro cents. If a field is uncertain, use an empty string or 0.`;
  const content = text
    ? [{ type: "text", text: `${instruction}\n\nReceipt text:\n${text.slice(0, 20000)}` }]
    : [
        { type: "text", text: instruction },
        {
          type: "image_url",
          image_url: { url: `data:${file.type};base64,${buffer.toString("base64")}` },
        },
      ];
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content }],
      response_format: { type: "json_object" },
      temperature: 0,
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new HttpError(502, "De OCR-service kon het document niet verwerken");
  const result = await response.json();
  const message = result.choices?.[0]?.message?.content;
  if (typeof message !== "string") throw new HttpError(502, "Onleesbaar antwoord van de OCR-service");
  let parsed: Partial<Extraction>;
  try {
    parsed = JSON.parse(message) as Partial<Extraction>;
  } catch {
    throw new HttpError(502, "De OCR-service gaf ongeldige data terug. Probeer het opnieuw.");
  }
  return normalizeExtraction(parsed);
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Kies een bon of factuur");
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      throw new HttpError(400, "Alleen afbeeldingen en PDF zijn toegestaan");
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length > 8 * 1024 * 1024) throw new HttpError(400, "Bestand is groter dan 8 MB");

    let extraction: Extraction | null = null;
    let text = "";
    if (process.env.OPENAI_API_KEY && file.type.startsWith("image/")) {
      extraction = await extractWithOpenAI(file, buffer, "");
    } else {
      text = await extractText(file, buffer);
      if (process.env.OPENAI_API_KEY) {
        extraction = await extractWithOpenAI(file, buffer, text);
      }
    }
    if (!extraction) {
      if (!text.trim()) {
        throw new HttpError(422, "Geen tekst herkend. Gebruik een scherpere foto of een PDF met tekst.");
      }
      extraction = parseReceiptText(text);
    }
    const receiptImageUrl = await saveUpload(ctx, file);
    return NextResponse.json({
      ...extraction,
      receiptImageUrl,
      needsReview: true,
      provider: process.env.OPENAI_API_KEY ? "openai" : "local",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
