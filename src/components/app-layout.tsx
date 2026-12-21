import { NavLink, Outlet } from "react-router-dom";
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react";
import {
  Boxes,
  CalendarHeart,
  LayoutDashboard,
  type LucideIcon,
  UtensilsCrossed,
  Armchair,
  ReceiptText,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { BRAND_NAME, LOGO_URL } from "@/lib/brand.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import { SignOutButton } from "@/components/ui/signin.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { AccessPendingScreen, WelcomeScreen } from "./access-screens.tsx";
import RootErrorBoundary from "./root-error-boundary.tsx";
import BuiltByCredit from "./built-by-credit.tsx";

type NavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  adminOnly?: boolean;
  // Shown in the compact mobile bottom bar (others are reachable from the dashboard)
  mobile?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { label: "Home", to: "/", icon: LayoutDashboard, mobile: true },
  { label: "Tables", to: "/tables", icon: Armchair, mobile: true },
  { label: "Menu", to: "/menu", icon: UtensilsCrossed, mobile: true },
  { label: "Inventory", to: "/inventory", icon: Boxes, adminOnly: true, mobile: true },
  { label: "Events", to: "/events", icon: CalendarHeart, mobile: true },
  { label: "Bill-out log", to: "/bill-outs", icon: ReceiptText, adminOnly: true },
  { label: "Team", to: "/team", icon: Users, adminOnly: true },
];

function NavEntry({ item, compact }: { item: NavItem; compact?: boolean }) {
  const base = compact
    ? "flex flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium"
    : "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors";
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      className={({ isActive }) =>
        cn(
          base,
          "cursor-pointer",
          isActive
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground",
        )
      }
    >
      <item.icon className={compact ? "size-5" : "size-4"} />
      {item.label}
    </NavLink>
  );
}

function Shell() {
  const { user, isLoading, isAdmin } = useCurrentUser();

  if (isLoading || user === undefined) return <FullScreenSpinner />;
  // The account row may still be loading right after sign-up
  if (user === null) return <FullScreenSpinner />;
  if (user.status !== "approved") return <AccessPendingScreen user={user} />;

  const items = NAV_ITEMS.filter((i) => !i.adminOnly || isAdmin);
  const mobileItems = items.filter((i) => i.mobile);

  return (
    <div className="flex h-svh">
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <img src={LOGO_URL} alt="" className="size-11 rounded-full bg-white/90 object-contain" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg leading-tight">Pang Pang</p>
            <p className="text-xs text-sidebar-foreground/60">Restobar Team</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {items.map((item) => (
            <NavEntry key={item.to} item={item} />
          ))}
        </nav>
        <div className="border-t border-sidebar-border p-4">
          <p className="truncate text-sm font-medium">{user.name ?? user.username}</p>
          <p className="pb-3 text-xs capitalize text-sidebar-foreground/60">{user.role}</p>
          <SignOutButton size="sm" variant="secondary" className="w-full" />
          <BuiltByCredit className="pt-3 text-center text-sidebar-foreground/60" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b bg-card px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <img src={LOGO_URL} alt="" className="size-9 rounded-full object-contain" />
            <span className="font-display text-lg">{BRAND_NAME}</span>
          </div>
          <SignOutButton size="sm" variant="ghost" showIcon={false} />
        </header>
        <main className="flex-1 overflow-auto pb-20 md:pb-0">
          <RootErrorBoundary>
            <Outlet />
          </RootErrorBoundary>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t bg-sidebar py-1.5 text-sidebar-foreground md:hidden">
        {mobileItems.map((item) => (
          <NavEntry key={item.to} item={item} compact />
        ))}
      </nav>
    </div>
  );
}

function FullScreenSpinner() {
  return (
    <div className="flex h-svh items-center justify-center">
      <Spinner className="size-8" />
    </div>
  );
}

export default function AppLayout() {
  return (
    <>
      <AuthLoading>
        <div className="flex h-svh">
          <Skeleton className="hidden h-full w-64 rounded-none md:block" />
          <div className="flex-1 space-y-4 p-8">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </AuthLoading>
      <Unauthenticated>
        <WelcomeScreen />
      </Unauthenticated>
      <Authenticated>
        <Shell />
      </Authenticated>
    </>
  );
}
