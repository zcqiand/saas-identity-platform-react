// UserMenu — 顶部栏右侧用户菜单（2026-11-04 人工测试反馈：登出位置改为 图标+用户名，
// 点击显示下拉菜单，登出功能收进下拉）。镜像 nextjs src/components/user-menu.tsx
// （逐字，去 "use client"；lab app-shell 同批）。
// 用户名源 = 登录会话（useTenant user.username，登录响应权威携带）；登出回调由
// AppShell 传入（清会话 → 跳登录页），data-fn M01.F04.I06 随登出功能迁移到菜单项上。

import { UserCircle2, ChevronsUpDown, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTenant } from "@/state/tenant-context";

export function UserMenu({ onLogout }: { onLogout: () => void | Promise<void> }) {
  // 用户名读登录会话（login 响应权威携带 user.username）。
  // 2026-11-04 人工测试反馈「明明登录的显示未登录」：曾读 useMeWhoami().data.username，
  // 但 CurrentUser 契约无 username 字段（只有 id/email/memberships）——映射漂移，永远
  // 回退「未登录」。会话态与登录页同源，无需额外请求。
  const { user } = useTenant();
  const username = user?.username ?? "未登录";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* chip 化：outline 与租户 chip 同款（背景+边框+边距）——裸 ghost 文本
            与租户 chip 并排观感突兀（2026-11-18 用户截图裁定；lab app-shell 同批） */}
        <Button variant="outline" size="sm" className="gap-2" data-testid="user-menu-trigger">
          <UserCircle2 className="h-4 w-4 text-slate-500" />
          <span className="font-medium">{username}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>{username}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          data-testid="user-menu-logout"
          data-fn="M01.F04.I06"
          onSelect={() => void onLogout()}
          className="cursor-pointer"
        >
          <LogOut className="h-4 w-4 mr-2 text-slate-500" />
          登出
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
