/**
 * The applicant's own offer letter (docs/contracts/offer-letter.sql, offer_letter_talent_get): only for their own
 * application, only once the offer was sent. Live only; the localhost preview builds the letter from the sample offer.
 */
import { parseOfferLetter, type OfferLetter } from "@/lib/offer-letter/types";
import type { Offer } from "./types";

export type LetterResult = { ok: true; letter: OfferLetter } | { ok: false; reason: "not_found" | "restricted" | "unavailable" };

export async function getMyOfferLetter(applicationId: string): Promise<LetterResult> {
  try {
    const res = await fetch("/api/applicant/offer-letter/get", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId }) });
    const j = (await res.json().catch(() => null)) as { ok?: boolean; reason?: string; item?: unknown } | null;
    if (j?.ok === true) return { ok: true, letter: parseOfferLetter(j.item) };
    if (j?.reason === "not_found") return { ok: false, reason: "not_found" };
    if (j?.reason === "no_access" || j?.reason === "unauthenticated") return { ok: false, reason: "restricted" };
    return { ok: false, reason: "unavailable" };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Localhost preview only: the sample offer as a letter (no signature, no company details). */
export function previewLetter(applicationId: string, applicant: string, offer: Offer): OfferLetter {
  const [outlet, ...rest] = offer.outlet.split(", ");
  return {
    offerId: offer.id ?? applicationId, applicationId, reference: "", status: offer.status === "pending" ? "sent" : offer.status, applicant, role: offer.role,
    client: offer.client ?? rest.join(", "), outlet, location: offer.location, employmentType: offer.employmentType, reportingTo: offer.reportingTo ?? "",
    startDate: offer.resumptionDate, expiresOn: offer.respondBy, sentAt: offer.sentAt, acceptedAt: offer.status === "accepted" ? offer.respondedAt : null,
    pay: offer.pay ?? [], extraTerms: "", letterRevision: 0, signer: null, signed: false, company: null,
  };
}
