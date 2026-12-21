import { forwardRef, useState } from "react";
import { type VariantProps } from "class-variance-authority";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useAuthActions } from "@convex-dev/auth/react";
import { Button, buttonVariants } from "@/components/ui/button.tsx";

export interface SignOutButtonProps
  extends
    Omit<React.ComponentProps<"button">, "onClick">,
    VariantProps<typeof buttonVariants> {
  /** Whether to show the icon. @default true */
  showIcon?: boolean;
  /** @default "Sign Out" */
  signOutText?: string;
}

/** Signs the current user out of this device. */
export const SignOutButton = forwardRef<HTMLButtonElement, SignOutButtonProps>(
  ({ showIcon = true, signOutText = "Sign Out", disabled, ...props }, ref) => {
    const { signOut } = useAuthActions();
    const [pending, setPending] = useState(false);

    const handleClick = async () => {
      setPending(true);
      try {
        await signOut();
      } catch (err) {
        console.error("Sign-out error:", err);
        toast.error("Could not sign out. Please try again.");
      } finally {
        setPending(false);
      }
    };

    return (
      <Button
        ref={ref}
        onClick={handleClick}
        disabled={disabled || pending}
        aria-label="Sign out of your account"
        {...props}
      >
        {showIcon &&
          (pending ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />)}
        {pending ? "Signing Out..." : signOutText}
      </Button>
    );
  },
);

SignOutButton.displayName = "SignOutButton";
