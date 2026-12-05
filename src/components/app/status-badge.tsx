// StatusBadge — semantic color for tenant/user/api-key/audit status.
import { Badge } from "@/components/ui/badge";

type Status = "active" | "suspended" | "archived" | "invited" | "disabled" | "revoked" | "expired";

const VARIANT: Record<Status, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  invited: "outline",
  suspended: "secondary",
  disabled: "secondary",
  archived: "secondary",
  revoked: "destructive",
  expired: "destructive",
};

const LABEL_ZH: Record<Status, string> = {
  active: "启用",
  invited: "已邀请",
  suspended: "停用",
  disabled: "已禁用",
  archived: "已归档",
  revoked: "已吊销",
  expired: "已过期",
};

interface StatusBadgeProps {
  status: Status;
  /** 覆盖默认中文文案（如成员域两态折叠 disabled→停用） */
  labels?: Partial<Record<Status, string>>;
}

export function StatusBadge({ status, labels }: StatusBadgeProps) {
  return (
    <Badge variant={VARIANT[status]} className="font-normal">
      {labels?.[status] ?? LABEL_ZH[status]}
    </Badge>
  );
}
