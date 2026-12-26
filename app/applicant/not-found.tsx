import { TalentNotFound } from "@/components/staff/StaffNotFound";

// Applicant "page not found" inside the app frame (top bar + bottom nav), for notFound() thrown inside /applicant and
// for addresses that match no page ([...missing]).
export default function ApplicantNotFound() {
  return <TalentNotFound home="/applicant" />;
}
