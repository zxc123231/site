import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="15" fill="#0b0d14" />
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="14.25"
        fill="none"
        stroke="#2a3143"
        strokeWidth="1.5"
      />
      <path
        d="M32 13 51 32 32 51 13 32Z"
        fill="none"
        stroke="#a78bfa"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M32 13v9M32 42v9M13 32h9M42 32h9"
        stroke="#a78bfa"
        strokeWidth="2"
        strokeLinecap="round"
        opacity=".45"
      />
      <circle cx="32" cy="32" r="5.5" fill="#a3e635" />
      <circle cx="32" cy="32" r="9.5" fill="none" stroke="#a3e635" strokeWidth="1.2" opacity=".35" />
    </svg>
  );
}

export function Logo({
  className,
  wordmarkClassName,
  href = "/",
}: {
  className?: string;
  wordmarkClassName?: string;
  href?: string;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-8 w-8" />
      <span
        className={cn(
          "text-[15px] font-semibold tracking-[0.18em] text-ink",
          wordmarkClassName,
        )}
      >
        DrosGraph
      </span>
      <span className="rounded-full border border-brand/25 bg-brand/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-brand-soft">
        бета
      </span>
    </Link>
  );
}
