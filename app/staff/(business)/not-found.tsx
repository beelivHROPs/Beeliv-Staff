import { StaffNotFound } from "@/components/staff/StaffNotFound";

// Staff "page not found" inside the signed-in frame (top bar + bottom nav), for notFound() thrown by any page in this
// group and for addresses that match no page ([...missing]).
export default function StaffAppNotFound() {
  return <StaffNotFound />;
}
