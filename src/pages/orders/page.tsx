import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, Ban, Receipt, Users } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { errorMessage } from "@/lib/errors.ts";
import { formatPeso } from "@/lib/money.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog.tsx";
import MenuPicker from "./_components/menu-picker.tsx";
import BillPanel from "./_components/bill-panel.tsx";
import { PAYMENT_LABELS } from "./_lib/types.ts";

export default function OrderPage() {
  const { orderId = "" } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useCurrentUser();
  const order = useQuery(api.orders.orders.getOrder, { orderId });
  const voidOrder = useMutation(api.orders.orders.voidOrder);

  const backTo = order?.kind === "event" && order.eventId ? `/events/${order.eventId}` : "/tables";
  const goBack = () => navigate(backTo);

  if (order === undefined) {
    return (
      <div className="mx-auto grid max-w-7xl gap-6 p-4 md:p-8 lg:grid-cols-[1fr_400px]">
        <Skeleton className="h-[60svh] w-full" />
        <Skeleton className="h-[60svh] w-full" />
      </div>
    );
  }
  if (order === null) {
    return (
      <Empty className="py-20">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Receipt /></EmptyMedia>
          <EmptyTitle>Bill not found</EmptyTitle>
          <EmptyDescription>It may have been removed.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button size="sm" onClick={() => navigate("/tables")}>Back to tables</Button>
        </EmptyContent>
      </Empty>
    );
  }

  const isOpen = order.status === "open";
  const canVoid = isOpen && (isAdmin || order.lines.length === 0);

  const handleVoid = async () => {
    try {
      await voidOrder({ orderId: order._id });
      toast.success(order.lines.length ? "Bill voided" : "Table closed");
      goBack();
    } catch (e) {
      toast.error(errorMessage(e, "Could not void bill"));
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <div className="flex flex-wrap items-center gap-3 pb-5">
        <Button size="icon" variant="ghost" aria-label="Back" onClick={goBack}>
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl tracking-wide">{order.label}</h1>
            {order.status === "paid" && <Badge className="bg-chart-3 text-white">Paid</Badge>}
            {order.status === "voided" && <Badge variant="destructive">Voided</Badge>}
          </div>
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" /> {order.guests} guest{order.guests === 1 ? "" : "s"}</span>
            <span>Opened {formatDistanceToNow(new Date(order.openedAt), { addSuffix: true })} by {order.openedByName}</span>
            {order.payment && <span>{PAYMENT_LABELS[order.payment.method]} · change {formatPeso(order.payment.change)}</span>}
          </p>
        </div>
        {canVoid && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="text-destructive hover:text-destructive">
                <Ban /> {order.lines.length ? "Void bill" : "Close table"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{order.lines.length ? "Void this bill?" : "Close this table?"}</AlertDialogTitle>
                <AlertDialogDescription>
                  {order.lines.length
                    ? "The bill is cancelled and won't count as a sale. The table becomes free."
                    : "Nothing was ordered. The table becomes free."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep</AlertDialogCancel>
                <AlertDialogAction onClick={handleVoid} className="bg-destructive text-white hover:bg-destructive/90">
                  Confirm
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        {isOpen ? (
          <MenuPicker orderId={order._id} />
        ) : (
          <Empty className="rounded-2xl border">
            <EmptyHeader>
              <EmptyMedia variant="icon"><Receipt /></EmptyMedia>
              <EmptyTitle>This bill is closed</EmptyTitle>
              <EmptyDescription>Items can no longer be added.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        <div className="lg:sticky lg:top-4">
          <BillPanel order={order} onClosed={goBack} />
        </div>
      </div>
    </div>
  );
}
