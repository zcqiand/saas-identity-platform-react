// M01.F05 — 平台级用户管理（REQ-2026-038 §4，2026-11-07 人裁）
// 镜像 nextjs src/app/admin/users/page.tsx（逐字 + 三处适配：named export /
// PageLoading 代 LoadingState / 无 "use client"）。
// 数据源 GET /api/v1/admin/users（listSysUsers）：全平台 sys_user 模糊搜索。
// 只读列表——写操作（创建/状态）在租户成员域（M00.F02），本页不重复。

import { useState } from "react";
import { Search } from "lucide-react";
import { useAdminUsersListSysUsers } from "@/api/endpoints/admin-users/admin-users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { PageLoading } from "@/components/app/page-loading";

/** 展示行：契约 SysUser（status 为字符串三态 active/invited/disabled——后端
 * sysUserStatusFromSmallint 小 int 映射 2=invited/0=disabled/其余=active；
 * 真链路种子 eve=suspended(3) 亦归 active，见 admin-users-page.test 注记）。
 * 批 24 simplify 镜像：StatusBadge 默认文案与本页一致，labels 不再传。 */
interface UserRow {
  id: string;
  username: string;
  email?: string;
  status: "active" | "invited" | "disabled";
}

export function AdminUsersListPage() {
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");

  const list = useAdminUsersListSysUsers({ query: query || undefined, page: 0, pageSize: 20 });
  const users = (list.data?.data?.items ?? []) as unknown as UserRow[];

  function onSearch() {
    setQuery(searchInput.trim());
  }

  return (
    <div className="space-y-6" data-fn="M01.F05.I01">
      <PageHeader
        title="用户管理"
        description="全平台用户（sys_user）只读视图：按用户名或邮箱模糊搜索。用户在各租户内的成员关系与角色在租户成员域维护。"
      />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            {/* 2026-12-08 人裁（计数卡第三批）：卡片级「用户列表 (N)」复述标题
                退役——页头 h1 已是「用户管理」，计数与列表本体冗余 */}
            <span>用户列表</span>
            <span className="flex items-center gap-2 font-normal">
              <Input
                data-testid="admin-users-search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onSearch();
                }}
                placeholder="输入用户名或邮箱搜索"
                className="h-8 w-64"
              />
              <Button
                variant="outline"
                size="sm"
                data-testid="admin-users-search-btn"
                onClick={onSearch}
              >
                <Search className="h-4 w-4" />
                搜索
              </Button>
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {list.isPending ? (
            <PageLoading />
          ) : users.length === 0 ? (
            <EmptyState title="没有匹配的用户" description="换个用户名或邮箱关键词试试" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>用户名</TableHead>
                  <TableHead>邮箱</TableHead>
                  <TableHead>状态</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id} data-testid="admin-user-row">
                    <TableCell className="font-medium">{u.username}</TableCell>
                    <TableCell>{u.email ?? "—"}</TableCell>
                    <TableCell>
                      <StatusBadge status={u.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
