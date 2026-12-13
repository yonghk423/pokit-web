import type { Metadata } from "next";
import { UiFeedback } from "./ui-feedback";

export const metadata: Metadata = {
  title: "AI Infra",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <UiFeedback />;
}
