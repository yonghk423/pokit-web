import Village from "./village";
import { notFound } from "next/navigation";
export const metadata = {
  title: "Village",
  robots: { index: false, follow: false },
};
export default function Page() {
  if (
    process.env.NODE_ENV !== "development" &&
    process.env.VERCEL_ENV !== "production"
  )
    notFound();
  return <Village />;
}
