import { useState } from "react";
import { useMutation } from "convex/react";
import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import { Loader2, LogIn, UserPlus } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";

type Mode = "signIn" | "signUp";

/** Turns an auth error code into a message staff can act on. */
function describeError(userError: { error: string; [key: string]: unknown }): string {
  switch (userError.error) {
    case "USER_NOT_FOUND":
      return "No account with that username. Check the spelling or create an account.";
    case "INVALID_CREDENTIALS":
      return "Wrong password. Please try again.";
    case "RATE_LIMITED":
      return "Too many attempts. Wait a minute, then try again.";
    case "USERNAME_TAKEN":
      return "That username is already taken. Pick another one.";
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
    case "USERNAME_HAS_INVALID_CHARACTERS":
      return "Usernames can use letters, numbers, dots, dashes and underscores.";
    case "PASSWORD_TOO_SHORT":
      return `Password must be at least ${DEFAULT_MIN_PASSWORD_LENGTH} characters.`;
    case "PASSWORD_TOO_LONG":
      return "That password is too long.";
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Password can't start or end with a space.";
    case "PASSWORD_TOO_COMMON":
      return "That password is too common. Choose something harder to guess.";
    default:
      return "Something went wrong. Check your connection and try again.";
  }
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;

export function SignInForm() {
  const [mode, setMode] = useState<Mode>("signIn");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const saveProfile = useMutation(api.users.updateCurrentUser);
  const pending = signingIn || signingUp;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUsername = username.trim().toLowerCase();
    if (mode === "signIn") {
      const result = await signIn({ username: cleanUsername, password });
      if (result.status !== "complete") setError(describeError(result.userError));
      return;
    }
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      setError("Username must be 3–32 characters: letters, numbers, dots, dashes or underscores.");
      return;
    }
    const result = await signUp({ username: cleanUsername, password });
    if (result.status !== "complete") {
      setError(describeError(result.userError));
      return;
    }
    try {
      await saveProfile({ name: name.trim() || undefined });
    } catch (err) {
      // The account exists; the name can be fixed later
      console.error("Could not save profile", err);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 text-left">
      <Tabs
        value={mode}
        onValueChange={(v) => {
          setMode(v as Mode);
          setError(null);
        }}
      >
        <TabsList className="w-full">
          <TabsTrigger value="signIn" className="flex-1">
            Sign in
          </TabsTrigger>
          <TabsTrigger value="signUp" className="flex-1">
            Create account
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {mode === "signUp" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Your name</Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Juan Dela Cruz"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
            disabled={pending}
          />
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          disabled={pending}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "signIn" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={mode === "signUp" ? DEFAULT_MIN_PASSWORD_LENGTH : undefined}
          required
          disabled={pending}
        />
        {mode === "signUp" && (
          <p className="text-xs text-muted-foreground">
            At least {DEFAULT_MIN_PASSWORD_LENGTH} characters.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : mode === "signIn" ? (
          <LogIn className="size-4" />
        ) : (
          <UserPlus className="size-4" />
        )}
        {mode === "signIn" ? "Sign in" : "Create account"}
      </Button>
    </form>
  );
}
