import Link from "next/link";
import type { ComponentPropsWithoutRef, ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const pillClass =
  "button-pill inline-flex min-w-0 items-center justify-center gap-2 px-4 py-2 font-sans text-[0.78rem] font-semibold tracking-[0.02em]";

function PillDot() {
  return (
    <span
      aria-hidden="true"
      className="size-1.5 shrink-0 rounded-full bg-brand"
    />
  );
}

export function PillLink({
  children,
  className,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link className={cn(pillClass, className)} {...props}>
      <PillDot />
      {children}
    </Link>
  );
}

export function PillButton({
  children,
  className,
  leadingIcon,
  type = "button",
  ...props
}: ComponentPropsWithoutRef<"button"> & { leadingIcon?: ReactNode }) {
  return (
    <button
      type={type}
      className={cn(
        pillClass,
        "cursor-pointer leading-[1.6] disabled:cursor-default disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {leadingIcon == null ? (
        <PillDot />
      ) : (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {leadingIcon}
        </span>
      )}
      {children}
    </button>
  );
}
