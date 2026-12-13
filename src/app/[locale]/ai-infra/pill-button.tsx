import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";

// Same dot, typography and button-pill surface as the magazine's “모두 보기”.
export function PillButton({
  children,
  className,
  type = "button",
  ...props
}: ComponentPropsWithoutRef<"button">) {
  return (
    <button
      type={type}
      className={cn(
        "button-pill inline-flex cursor-pointer items-center justify-center gap-2 px-4 py-2 font-sans text-[0.78rem] leading-[1.6] font-semibold tracking-[0.02em] disabled:cursor-default disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full bg-brand"
      />
      {children}
    </button>
  );
}
