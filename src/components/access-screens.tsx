import { Clock, ShieldX } from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { SignOutButton } from "@/components/ui/signin.tsx";
import BrandScreen from "./brand-screen.tsx";
import { SignInForm } from "./sign-in-form.tsx";

export function WelcomeScreen() {
  return (
    <BrandScreen>
      <h1 className="font-display text-3xl text-balance">Team Portal</h1>
      <p className="pt-2 text-sm text-muted-foreground text-balance">
        Sign in to manage tables, orders, inventory, and events. New team
        members need admin approval.
      </p>
      <div className="pt-6">
        <SignInForm />
      </div>
    </BrandScreen>
  );
}

export function AccessPendingScreen({ user }: { user: Doc<"users"> }) {
  const rejected = user.status === "rejected";
  const Icon = rejected ? ShieldX : Clock;
  return (
    <BrandScreen>
      <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Icon className="size-6" />
      </div>
      <h1 className="pt-4 font-display text-2xl text-balance">
        {rejected ? "Access not approved" : "Waiting for approval"}
      </h1>
      <p className="pt-2 text-sm text-muted-foreground text-balance">
        {rejected
          ? "An admin declined access for this account. Talk to your manager if this is a mistake."
          : `Thanks${user.name ? `, ${user.name}` : ""}! An admin needs to approve ${user.username ? `@${user.username}` : "your account"} before you can start. This page updates automatically.`}
      </p>
      <SignOutButton variant="ghost" className="mt-6" />
    </BrandScreen>
  );
}
