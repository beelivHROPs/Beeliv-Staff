import type { Metadata } from "next";
import { Suspense } from "react";
import { OfferLetterPage } from "@/components/applicant/OfferLetterPage";

export const metadata: Metadata = { title: "Your offer letter" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="ap-shimmer h-[520px] rounded-2xl" role="status" aria-busy="true" aria-label="Loading your letter" />}>
      <OfferLetterPage applicationId={id} />
    </Suspense>
  );
}
