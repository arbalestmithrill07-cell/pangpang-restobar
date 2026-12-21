import type { ReactNode } from "react";
import { motion } from "motion/react";
import { BRAND_TAGLINE, LOGO_URL } from "@/lib/brand.ts";
import BuiltByCredit from "./built-by-credit.tsx";

/** Sunset-themed full-screen backdrop used for sign-in and approval screens. */
export default function BrandScreen({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,oklch(0.85_0.16_75/0.55),transparent_55%),radial-gradient(circle_at_100%_100%,oklch(0.45_0.16_258/0.35),transparent_50%),radial-gradient(circle_at_0%_90%,oklch(0.45_0.1_160/0.3),transparent_45%)] dark:bg-[radial-gradient(circle_at_50%_0%,oklch(0.6_0.17_50/0.35),transparent_55%),radial-gradient(circle_at_100%_100%,oklch(0.45_0.16_258/0.4),transparent_50%),radial-gradient(circle_at_0%_90%,oklch(0.4_0.1_160/0.35),transparent_45%)]" />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative w-full max-w-md rounded-3xl border bg-card/85 p-8 text-center shadow-2xl backdrop-blur"
      >
        <motion.img
          src={LOGO_URL}
          alt="Pang Pang Restobar logo"
          className="mx-auto size-40 rounded-full object-contain"
          initial={{ scale: 0.8, rotate: -8 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ duration: 0.7, ease: "easeOut", delay: 0.1 }}
        />
        <p className="pt-2 font-display text-lg tracking-wide text-secondary dark:text-secondary-foreground/80">
          {BRAND_TAGLINE}
        </p>
        <div className="pt-6">{children}</div>
        <BuiltByCredit className="pt-6" />
      </motion.div>
    </div>
  );
}
