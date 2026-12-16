import { NanaMessages } from "./nana-context";
import type { ReactNode } from "react";
import type { Locale } from "./config";
import { loadMessages } from "./server";

export async function NanaProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const nana = await loadMessages(locale, "nana");
  return <NanaMessages key={locale} value={nana}>{children}</NanaMessages>;
}
