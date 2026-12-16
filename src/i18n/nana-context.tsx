"use client";

import { createContext, useContext, type ReactNode } from "react";
import type messages from "./messages/ko/nana.json";

const NanaContext = createContext<typeof messages | null>(null);

export function useNanaMessages() {
  const messages = useContext(NanaContext);
  if (!messages) throw new Error("Missing Nana messages");
  return messages;
}

export function NanaMessages({ value, children }: { value: typeof messages; children: ReactNode }) {
  return <NanaContext.Provider value={value}>{children}</NanaContext.Provider>;
}
