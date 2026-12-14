import type { ComponentProps } from "react";

import { Badge } from "@/components/ui/badge";
import { saleLabel } from "@/features/sales/domain/sales";

const statusAppearance: Record<string, ComponentProps<typeof Badge>["variant"]> = {
  DRAFT: "neutral",
  COMPLETED: "success",
  CANCELLED: "danger",
  UNPAID: "warning",
  PARTIAL: "info",
  PAID: "success",
  REFUND_DUE: "warning",
  REFUNDED: "info",
  PENDING: "warning",
  PREPARING: "info",
  SHIPPED: "primary",
  DELIVERED: "success",
};

export function SaleStatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge variant={statusAppearance[status]}>{label ? `${label}: ` : ""}{saleLabel(status)}</Badge>;
}
