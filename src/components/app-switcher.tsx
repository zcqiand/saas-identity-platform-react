// AppSwitcher — 顶部栏应用下拉（2026-11-04 人工测试反馈：租户切换器右侧加应用下拉框）。
// 镜像 nextjs src/components/app-switcher.tsx（逐字，去 "use client"）。
// 数据源 = adminClientsListClients（平台应用列表，与租户应用/应用维护页同源）；
// 选中态落 SelectionContext.selectedApp（localStorage `saas.selected.app` 持久化）。
// 纯前端选择：不切会话/token，只改「当前关注应用」上下文。

import { Boxes, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSelection } from "@/state/selection-context";
// 批 24 simplify：真源 tag 模块（ADR-0012 同款——barrel 同名 legacy 死桩
// shadow 真导出的事故纪律，且 barrel 不再跟进新增 tag 如 admin-users）
import { useAdminClientsListClients } from "@/api/endpoints/admin-clients/admin-clients";

interface AppRow {
  id?: string;
  clientId?: string;
  clientName?: string;
}

export function AppSwitcher() {
  const { selectedApp, setSelectedApp } = useSelection();
  const clientsQ = useAdminClientsListClients();
  const apps = (clientsQ.data?.data?.items ?? []) as AppRow[];

  const current = apps.find((a) => a.clientId === selectedApp.id);
  const currentName = current?.clientName ?? selectedApp.name ?? "选择应用";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2" data-testid="app-switcher">
          <Boxes className="h-4 w-4 text-slate-500" />
          <span className="font-medium">{currentName}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>切换应用</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {apps.map((a) => (
          <DropdownMenuItem
            key={a.id ?? a.clientId}
            data-testid="app-option"
            onSelect={() =>
              setSelectedApp({ id: a.clientId ?? a.id ?? "", name: a.clientName ?? "" })
            }
            className="cursor-pointer"
          >
            <Boxes className="h-4 w-4 mr-2 text-slate-500" />
            {/* 2026-11-04 人工测试反馈：下拉项只显示名称，不显示代码 */}
            <span className="font-medium" data-testid="app-option-name">
              {a.clientName ?? "—"}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
