import type { Metadata } from "next";
import { MoreRoute } from "./MoreRoute";

export const metadata: Metadata = { title: "More" };

/** Phone More page (design sheet PT_AMore). Desktop has the sidebar and account menu instead. */
export default function Page() {
  return <MoreRoute />;
}
