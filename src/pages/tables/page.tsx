import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { formatDistanceToNowStrict } from "date-fns";
import { motion } from "motion/react";
import { Armchair, Pencil, Plus, ReceiptText, Settings2, Tag, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api.js";
import { cn } from "@/lib/utils.ts";
import { errorMessage } from "@/lib/errors.ts";
import { formatPeso } from "@/lib/money.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import PageHeader from "@/components/page-header.tsx";
import OpenBillDialog from "@/components/open-bill-dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";

type BoardTable = FunctionReturnType<typeof api.orders.tables.listBoard>[number];

function TableCard({ table, index, onOpen, editing, onEdit }: {
  table: BoardTable;
  index: number;
  onOpen: (t: BoardTable) => void;
  editing: boolean;
  onEdit: (t: BoardTable) => void;
}) {
  const order = table.order;
  return (
    <motion.button
      type="button"
      onClick={() => (editing ? onEdit(table) : onOpen(table))}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: "easeOut", delay: Math.min(index * 0.02, 0.3) }}
      className={cn(
        "relative flex min-h-36 cursor-pointer flex-col rounded-2xl border-2 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg",
        order
          ? "border-primary bg-primary/10"
          : "border-dashed border-border bg-card hover:border-chart-3",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-display text-xl tracking-wide">{table.name}</p>
        {editing ? (
          <Pencil className="size-4 text-muted-foreground" />
        ) : (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-bold uppercase",
              order ? "bg-primary text-primary-foreground" : "bg-chart-3/15 text-chart-3",
            )}
          >
            {order ? "Occupied" : "Free"}
          </span>
        )}
      </div>
      {order ? (
        <div className="mt-auto space-y-1 pt-3">
          <p className="font-display text-2xl text-primary tabular-nums">{formatPeso(order.total)}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Users className="size-3" />{order.guests}</span>
            <span>{order.itemCount} items</span>
            <span>{formatDistanceToNowStrict(new Date(order.openedAt))}</span>
            {order.hasDiscount && <Tag className="size-3 text-chart-3" />}
          </p>
        </div>
      ) : (
        <p className="mt-auto pt-3 text-sm text-muted-foreground">Tap to seat guests</p>
      )}
    </motion.button>
  );
}

function TableNameDialog({ table, open, onOpenChange }: {
  table: BoardTable | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const createTable = useMutation(api.orders.tables.createTable);
  const renameTable = useMutation(api.orders.tables.renameTable);
  const deleteTable = useMutation(api.orders.tables.deleteTable);
  const [name, setName] = useState(table?.name ?? "");

  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast.success(done);
      onOpenChange(false);
    } catch (e) {
      toast.error(errorMessage(e, "Something went wrong"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">{table ? "Edit table" : "New table"}</DialogTitle>
        </DialogHeader>
        <Input autoFocus placeholder="Table 13, Cabana 2" value={name} onChange={(e) => setName(e.target.value)} />
        <DialogFooter className="gap-2">
          {table && (
            <Button
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => run(() => deleteTable({ tableId: table._id }), "Table removed")}
            >
              <Trash2 /> Remove
            </Button>
          )}
          <Button
            disabled={!name.trim()}
            onClick={() =>
              run(
                () => (table ? renameTable({ tableId: table._id, name }) : createTable({ name })),
                table ? "Table renamed" : "Table added",
              )
            }
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function TablesPage() {
  const navigate = useNavigate();
  const { isAdmin } = useCurrentUser();
  const board = useQuery(api.orders.tables.listBoard);
  const openTable = useMutation(api.orders.tables.openTable);
  const [seating, setSeating] = useState<BoardTable | null>(null);
  const [editing, setEditing] = useState(false);
  const [nameDialog, setNameDialog] = useState<{ open: boolean; table: BoardTable | null }>({ open: false, table: null });

  const occupied = board?.filter((t) => t.order) ?? [];
  const running = occupied.reduce((s, t) => s + (t.order?.total ?? 0), 0);

  const handleOpen = (t: BoardTable) => {
    if (t.order) navigate(`/orders/${t.order._id}`);
    else setSeating(t);
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <PageHeader
        title="Dine-in Tables"
        description="Seat guests, add orders, and bill out."
        actions={
          isAdmin && board ? (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => navigate("/bill-outs")}>
                <ReceiptText /> Bill-out log
              </Button>
              <Button variant={editing ? "default" : "secondary"} onClick={() => setEditing((e) => !e)}>
                <Settings2 /> {editing ? "Done" : "Edit tables"}
              </Button>
              {editing && (
                <Button onClick={() => setNameDialog({ open: true, table: null })}>
                  <Plus /> Table
                </Button>
              )}
            </div>
          ) : null
        }
      />

      {board === undefined ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : board.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><Armchair /></EmptyMedia>
            <EmptyTitle>No tables yet</EmptyTitle>
            <EmptyDescription>{isAdmin ? "Use Edit tables to add your tables." : "Ask an admin to add tables."}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-3 gap-3">
            {[
              { label: "Occupied", value: `${occupied.length} / ${board.length}` },
              { label: "Guests seated", value: String(occupied.reduce((s, t) => s + (t.order?.guests ?? 0), 0)) },
              { label: "Open bills", value: formatPeso(running) },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-secondary p-3 text-secondary-foreground md:p-4">
                <p className="text-xs opacity-80">{s.label}</p>
                <p className="truncate font-display text-xl md:text-2xl">{s.value}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {board.map((t, i) => (
              <TableCard
                key={t._id}
                table={t}
                index={i}
                editing={editing}
                onOpen={handleOpen}
                onEdit={(table) => setNameDialog({ open: true, table })}
              />
            ))}
          </div>
        </>
      )}

      <OpenBillDialog
        open={seating !== null}
        onOpenChange={(o) => !o && setSeating(null)}
        title={`Seat ${seating?.name ?? ""}`}
        onConfirm={async ({ guests }) => {
          if (!seating) return;
          const orderId = await openTable({ tableId: seating._id, guests });
          navigate(`/orders/${orderId}`);
        }}
      />
      {nameDialog.open && (
        <TableNameDialog
          key={nameDialog.table?._id ?? "new"}
          open
          table={nameDialog.table}
          onOpenChange={(open) => setNameDialog((s) => ({ ...s, open }))}
        />
      )}
    </div>
  );
}
