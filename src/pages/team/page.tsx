import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { errorMessage } from "@/lib/errors.ts";
import { Check, Shield, UserX, Users } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import type { Doc, Id } from "@/convex/_generated/dataModel.d.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import PageHeader from "@/components/page-header.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";

type Status = "pending" | "approved" | "rejected";
type Role = "admin" | "staff";

function MemberRow({ member, me }: { member: Doc<"users">; me: Id<"users"> }) {
  const setStatus = useMutation(api.users.setStatus);
  const setRole = useMutation(api.users.setRole);
  const isMe = member._id === me;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(errorMessage(e, "Could not update team member"));
    }
  };

  return (
    <Card className="py-4">
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent font-display text-accent-foreground">
            {(member.name ?? member.username ?? "?").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">
              {member.name ?? "Unnamed"} {isMe && <span className="text-muted-foreground">(you)</span>}
            </p>
            <p className="truncate text-sm text-muted-foreground">{member.username ? `@${member.username}` : "No username"}</p>
          </div>
        </div>
        {!isMe && (
          <div className="flex flex-wrap items-center gap-2">
            {member.status === "approved" && (
              <Select
                value={member.role ?? "staff"}
                onValueChange={(role) =>
                  run(() => setRole({ userId: member._id, role: role as Role }), "Role updated")
                }
              >
                <SelectTrigger className="w-28 cursor-pointer">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="staff">Staff</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            )}
            {member.status !== "approved" && (
              <Button size="sm" onClick={() => run(() => setStatus({ userId: member._id, status: "approved" }), "Approved")}>
                <Check /> Approve
              </Button>
            )}
            {member.status !== "rejected" && (
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => run(() => setStatus({ userId: member._id, status: "rejected" }), member.status === "approved" ? "Access removed" : "Request declined")}
              >
                <UserX /> {member.status === "approved" ? "Remove" : "Decline"}
              </Button>
            )}
          </div>
        )}
        {isMe && (
          <Badge variant="secondary" className="w-fit">
            <Shield /> Admin
          </Badge>
        )}
      </CardContent>
    </Card>
  );
}

const EMPTY_TEXT: Record<Status, string> = {
  pending: "No one is waiting for approval right now.",
  approved: "No approved team members yet.",
  rejected: "No declined requests.",
};

function TeamList({ status, me }: { status: Status; me: Id<"users"> }) {
  const members = useQuery(api.users.listTeam, { status });
  if (members === undefined) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-[72px] w-full" />
        ))}
      </div>
    );
  }
  if (members.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><Users /></EmptyMedia>
          <EmptyTitle>All clear</EmptyTitle>
          <EmptyDescription>{EMPTY_TEXT[status]}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <div className="space-y-3">
      {members.map((m) => (
        <MemberRow key={m._id} member={m} me={me} />
      ))}
    </div>
  );
}

export default function TeamPage() {
  const { user, isAdmin } = useCurrentUser();
  const [tab, setTab] = useState<Status>("pending");

  if (!user) return null;
  if (!isAdmin) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <PageHeader
        title="Team"
        description="Approve new sign-ups and manage who can use the system."
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Status)} className="pb-4">
        <TabsList>
          <TabsTrigger value="pending" className="cursor-pointer">Pending</TabsTrigger>
          <TabsTrigger value="approved" className="cursor-pointer">Approved</TabsTrigger>
          <TabsTrigger value="rejected" className="cursor-pointer">Declined</TabsTrigger>
        </TabsList>
      </Tabs>
      <TeamList status={tab} me={user._id} />
    </div>
  );
}
