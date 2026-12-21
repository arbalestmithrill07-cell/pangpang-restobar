import { Link, useNavigate } from "react-router-dom";
import { useConvexAuth, useQuery } from "convex/react";
import { motion } from "motion/react";
import {
  Armchair,
  Boxes,
  CalendarHeart,
  type LucideIcon,
  ReceiptText,
  UtensilsCrossed,
  UserCheck,
  Users,
} from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import { BRAND_ADDRESS, BRAND_TAGLINE } from "@/lib/brand.ts";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import BuiltByCredit from "@/components/built-by-credit.tsx";

type Shortcut = { title: string; text: string; icon: LucideIcon; tone: string; to: string; adminOnly?: boolean };

const SHORTCUTS: Shortcut[] = [
  { title: "Dine-in Tables", text: "Open tables, add orders, bill out", icon: Armchair, tone: "bg-primary/15 text-primary", to: "/tables" },
  { title: "Menu & Pricing", text: "All dishes, drinks, and packages", icon: UtensilsCrossed, tone: "bg-secondary/15 text-secondary dark:text-secondary-foreground", to: "/menu" },
  { title: "Inventory", text: "Stock levels and low-stock alerts", icon: Boxes, tone: "bg-chart-3/15 text-chart-3", to: "/inventory", adminOnly: true },
  { title: "Events", text: "Monitor event area sales", icon: CalendarHeart, tone: "bg-chart-5/15 text-chart-5", to: "/events" },
  { title: "Bill-out log", text: "Every paid bill and who billed it out", icon: ReceiptText, tone: "bg-chart-4/20 text-foreground", to: "/bill-outs", adminOnly: true },
  { title: "Team", text: "Approve and manage staff", icon: Users, tone: "bg-muted text-foreground", to: "/team", adminOnly: true },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function PendingApprovals() {
  const { isAuthenticated } = useConvexAuth();
  const { isAdmin } = useCurrentUser();
  const count = useQuery(api.users.pendingCount, isAuthenticated && isAdmin ? {} : "skip");
  if (!isAdmin || !count) return null;
  return (
    <Link to="/team" className="block cursor-pointer">
      <Card className="border-primary/40 bg-primary/10 py-4 transition-colors hover:bg-primary/15">
        <CardContent className="flex items-center gap-3">
          <UserCheck className="size-5 text-primary" />
          <p className="flex-1 text-sm font-medium">
            {count >= 10 ? "9+" : count} team member{count === 1 ? "" : "s"} waiting for approval
          </p>
          <Badge>Review</Badge>
        </CardContent>
      </Card>
    </Link>
  );
}

export default function Index() {
  const { user, isAdmin } = useCurrentUser();
  const navigate = useNavigate();
  const firstName = user?.name?.split(" ")[0];
  const shortcuts = SHORTCUTS.filter((s) => !s.adminOnly || isAdmin);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[oklch(0.82_0.16_80)] via-[oklch(0.7_0.19_45)] to-[oklch(0.45_0.16_258)] p-6 text-white md:p-10"
      >
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-[oklch(0.9_0.15_90/0.5)] blur-2xl" />
        <p className="relative text-sm font-medium text-white/85">{BRAND_TAGLINE}</p>
        <h1 className="relative pt-1 font-display text-4xl text-balance drop-shadow md:text-5xl">
          {greeting()}{firstName ? `, ${firstName}` : ""}!
        </h1>
        <p className="relative pt-2 max-w-xl text-sm text-white/85">{BRAND_ADDRESS}</p>
      </motion.section>

      <PendingApprovals />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shortcuts.map((s, i) => (
          <motion.button
            key={s.title}
            type="button"
            onClick={() => navigate(s.to)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut", delay: 0.1 + i * 0.06 }}
            className="cursor-pointer text-left"
          >
            <Card className="h-full transition-shadow hover:shadow-lg">
              <CardContent className="flex items-start gap-4">
                <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${s.tone}`}>
                  <s.icon className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-sm text-muted-foreground">{s.text}</p>
                </div>
              </CardContent>
            </Card>
          </motion.button>
        ))}
      </div>

      <BuiltByCredit className="pt-4 text-center md:hidden" />
    </div>
  );
}
