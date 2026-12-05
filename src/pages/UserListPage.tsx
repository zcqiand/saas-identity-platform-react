// M01.F01 — tenant-scoped 成员管理（列表 / 搜索选人直建 / 详情 / 编辑 / 启停 / 角色 / 移除）
// 走 tenantMembersListTenantUsers / createTenantUser / updateTenantUser /
// getTenantUser / changeTenantUserStatus / deleteTenantUser /
// assignTenantMemberRoles（orval 1:1 端点，类型只用生成物）
// @entry M00.F02.I01 — 成员列表（本页表格，tenantMembersListTenantUsers，支持分页与状态过滤）
// @entry M00.F02.I02 — 添加成员（「添加成员」搜索选人弹窗，createTenantUser；
//   批 18（2026-11-05 人裁，REQ-2026-038）镜像 nextjs：添加成员 = 搜索选人不建用户
//   ——原创建表单（用户名+初始密码+邮箱+角色二步绑定）退役，本页不再创建 sys_user）
// @entry M00.F02.I03 — 成员详情（行内「详情」弹层，tenantMembersGetTenantUser）
// @entry M00.F02.I04 — 编辑成员（email/mobile 全字段，updateTenantUser）
// @entry M00.F02.I08 — 独立启停（行内「停用/启用」+ ConfirmDialog，changeTenantUserStatus）
// 退役注记：M00.F02.I06 邀请成员 UI 已随 nextjs 邀请链退役同批回放（2026-11-04 人裁：
// nextjs 退役邀请链改「搜索选人直建」，shared tsp invitations op 退役挂账另批走人批
// 正门 ADR-0029）——本页摘除邀请按钮/弹窗/mutation；树行 I06 归 shared SSOT 不动，
// trace 缺引用落软告警（nextjs 先例）。

import { useDeferredValue, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAdminTenantsGetTenant } from "@/api/endpoints/admin-tenants/admin-tenants";
import { useAdminUsersListSysUsers } from "@/api/endpoints/admin-users/admin-users";
import {
  tenantMembersAssignTenantMemberRoles,
  tenantMembersChangeTenantUserStatus,
  tenantMembersCreateTenantUser,
  tenantMembersDeleteTenantUser,
  tenantMembersGetTenantUser,
  tenantMembersListTenantUsers,
  tenantMembersUpdateTenantUser,
} from "@/api/endpoints/tenant-members/tenant-members";
import { tenantRolesListSysRoles } from "@/api/endpoints/tenant-roles/tenant-roles";
import type {
  CreateSysUserRequest,
  SysRole,
  TenantMemberStatus,
  UpdateSysUserRequest,
} from "@/api/endpoints/model";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/app/page-header";
import { PageLoading } from "@/components/app/page-loading";
import { StatusBadge } from "@/components/app/status-badge";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { CrudDialog, type FieldDef } from "@/components/app/crud-dialog";
import { toApiError } from "@/api/http-client";
import { toast } from "sonner";

// 含 2：分页行为断言需要「每页 2 条」档（tenant1 种子 3 人 → 首页 2 行 + 第 2 页 1 行）
const PAGE_SIZES = [2, 5, 10, 20];

// ADR-0029 双形态兼容：嵌套 TenantMemberView（aspnetcore）/扁平 TenantMemberUserView
// （msw/nextjs）统一归一化。状态取生成 TenantMemberStatus（active|invited|suspended|disabled）。
interface MemberUserRow {
  id: string;
  username: string;
  email: string;
  mobile?: string;
  status: TenantMemberStatus;
  roleIds?: string[];
}
function normalizeMemberRow(raw: unknown): MemberUserRow {
  const r = raw as Record<string, unknown>;
  if (r.member && r.user) {
    const member = r.member as { id: string; status?: TenantMemberStatus };
    const user = r.user as {
      id: string;
      username: string;
      email: string;
      mobile?: string;
      status?: TenantMemberStatus;
    };
    const status = (member.status ?? user.status ?? "active") as TenantMemberStatus;
    return {
      id: user.id ?? member.id,
      username: user.username,
      email: user.email,
      mobile: user.mobile,
      status,
      roleIds: (r.roles as string[] | undefined) ?? [],
    };
  }
  return r as unknown as MemberUserRow;
}

// 批 18（2026-11-05 人裁，REQ-2026-038 镜像 nextjs）：添加成员 = 搜索选人不建用户
// ——原 CREATE_FIELDS 表单（用户名/初始密码/邮箱 + 角色二步绑定）退役，本页不再
// 创建 sys_user。编辑态表单保留 react 独有 mobile 字段（nextjs 编辑仅 email；
// nextjs 的 status 字段本仓不镜像——独立启停走行内按钮 I08）。
const EDIT_FIELDS: FieldDef[] = [
  { name: "email", label: "邮箱", required: true, placeholder: "alice@acme.io" },
  { name: "mobile", label: "手机号", placeholder: "13800000000" },
];

// listSysUsers 候选行（契约 SysUser 无 password 字段）
interface CandidateUser {
  id: string;
  username: string;
  email?: string | null;
  status: string;
}

export function UserListPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const qc = useQueryClient();
  // orval 生成的 react-query hook：拉取当前 tenant 的元数据。tenantId 缺失时
  // 不发请求，加载中/失败显示 fallback。
  const tenantQ = useAdminTenantsGetTenant(tenantId!, { query: { enabled: !!tenantId } });
  const tenant = tenantQ.data?.data ?? null;
  const tenantLabel = tenant ? `租户 ${tenant.name}（${tenant.tenantKey}）` : "租户未知";

  const [statusFilter, setStatusFilter] = useState<TenantMemberStatus | "">("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  const usersQ = useQuery({
    queryKey: ["tenantMembersListTenantUsers", tenantId, page, pageSize, statusFilter],
    queryFn: async () => {
      const res = await tenantMembersListTenantUsers(tenantId!, {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      return {
        rows: (res.data.items as unknown as unknown[]).map(normalizeMemberRow),
        total: res.data.total,
      };
    },
    enabled: !!tenantId,
  });

  const rolesQ = useQuery<SysRole[]>({
    queryKey: ["tenantRolesListSysRoles", tenantId],
    queryFn: async () => (await tenantRolesListSysRoles(tenantId!, { clientId: "" })).data.items,
    enabled: !!tenantId,
  });

  // 批 18：添加成员 = 搜索选人直建——只传 {username, email}（重建即复用语义，
  // 镜像 nextjs 批 16：POST members 命中既有 sys_user 复用同 id，重复在册 409）。
  // 409 经 toApiError 兜可读 toast（竞态防线：搜索到确认之间他人加入）。
  const createMut = useMutation({
    mutationFn: (data: CreateSysUserRequest) => tenantMembersCreateTenantUser(tenantId!, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tenantMembersListTenantUsers", tenantId] });
      toast.success("成员已添加");
    },
    onError: (err) => toast.error(`添加失败：${toApiError(err).message}`),
  });

  const updateMut = useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: UpdateSysUserRequest }) =>
      tenantMembersUpdateTenantUser(tenantId!, userId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tenantMembersListTenantUsers", tenantId] });
      toast.success("用户已更新");
    },
    onError: (err) => toast.error(`更新失败：${toApiError(err).message}`),
  });

  // 状态走专用端点（TenantMembersChangeTenantUserStatusBody.status = TenantMemberStatus）
  const statusMut = useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: TenantMemberStatus }) =>
      tenantMembersChangeTenantUserStatus(tenantId!, userId, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tenantMembersListTenantUsers", tenantId] });
    },
    onError: (err) => toast.error(`状态变更失败：${toApiError(err).message}`),
  });

  const deleteMut = useMutation({
    mutationFn: (userId: string) => tenantMembersDeleteTenantUser(tenantId!, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tenantMembersListTenantUsers", tenantId] });
      toast.success("成员已移除");
    },
    onError: (err) => toast.error(`移除失败：${toApiError(err).message}`),
  });

  const roleAssignMut = useMutation({
    mutationFn: ({ userId, roleIds }: { userId: string; roleIds: string[] }) =>
      tenantMembersAssignTenantMemberRoles(tenantId!, userId, { roleIds }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tenantMembersListTenantUsers", tenantId] });
      toast.success("角色已分配");
    },
    onError: (err) => toast.error(`角色分配失败：${toApiError(err).message}`),
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [picked, setPicked] = useState<CandidateUser | null>(null);
  const [editTarget, setEditTarget] = useState<MemberUserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemberUserRow | null>(null);
  const [roleTarget, setRoleTarget] = useState<MemberUserRow | null>(null);
  const [detailTarget, setDetailTarget] = useState<MemberUserRow | null>(null);
  const [statusTarget, setStatusTarget] = useState<MemberUserRow | null>(null);

  // I03 详情：GetTenantUser 完整信息（TenantMemberUserView），只读展示
  const detailQ = useQuery({
    queryKey: ["tenantMembersGetTenantUser", tenantId, detailTarget?.id],
    queryFn: async () => (await tenantMembersGetTenantUser(tenantId!, detailTarget!.id)).data,
    enabled: Boolean(tenantId && detailTarget),
  });

  const users = usersQ.data?.rows ?? [];
  const total = usersQ.data?.total ?? 0;
  const roles = rolesQ.data ?? [];

  // 批 18：候选 = 平台级用户模糊搜索（listSysUsers，username/email contains 大小写不敏感）
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const candidatesQ = useAdminUsersListSysUsers(
    { query: deferredSearchQuery || undefined, page: 0, pageSize: 20 },
    { query: { enabled: createOpen } },
  );
  const candidates = (candidatesQ.data?.data?.items ?? []) as unknown as CandidateUser[];
  // 已在租户判定（username/email 任一命中，大小写不敏感）——列表页 ≤20 行直接重算
  const memberKeys = new Set(
    users.flatMap((u) => [u.username.toLowerCase(), u.email?.toLowerCase()]),
  );
  const isMember = (c: CandidateUser) =>
    memberKeys.has(c.username.toLowerCase()) ||
    (!!c.email && memberKeys.has(c.email.toLowerCase()));

  // 批 18：选中候选 → POST /members 挂关系（只传 username/email，不创建 sys_user）
  async function onPickConfirm() {
    if (!picked) return;
    try {
      await createMut.mutateAsync({
        username: picked.username,
        email: picked.email ?? undefined,
      } as unknown as CreateSysUserRequest);
      closeCreateDialog();
    } catch {
      // toast 已由 createMut.onError 兜（409 ALREADY_MEMBER 等）
    }
  }

  function closeCreateDialog() {
    setCreateOpen(false);
    setSearchQuery("");
    setPicked(null);
  }

  const detail = detailQ.data;
  const detailRoleText = detail
    ? (
        detail.roleIds
          .map((id) => roles.find((r) => r.id === id)?.roleCode)
          .filter(Boolean) as string[]
      ).join("、") || "—"
    : "加载中…";

  return (
    <div className="space-y-6">
      <PageHeader
        title="租户成员"
        description={`${tenantLabel} 的所有成员`}
        actions={
          <Button onClick={() => setCreateOpen(true)} data-fn="M01.F04.I03">
            添加成员
          </Button>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle data-testid="user-total">租户成员列表 (共 {total} 人)</CardTitle>
          <div className="flex items-center gap-2">
            <select
              aria-label="状态过滤"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as TenantMemberStatus | "");
                setPage(0);
              }}
              className="border rounded px-2 py-1 text-sm"
            >
              <option value="">全部状态</option>
              <option value="active">启用</option>
              <option value="invited">已邀请</option>
              <option value="suspended">暂停</option>
              <option value="disabled">停用</option>
            </select>
            <select
              aria-label="每页"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
              className="border rounded px-2 py-1 text-sm"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n} 条/页
                </option>
              ))}
            </select>
          </div>
        </CardHeader>
        <CardContent className="px-0">
          {usersQ.isPending ? (
            <PageLoading />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>用户名</TableHead>
                  <TableHead>邮箱</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>角色</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id} data-testid="user-row">
                    <TableCell className="font-medium">{u.username}</TableCell>
                    <TableCell className="text-slate-500">{u.email}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={u.status === "active" ? "active" : "disabled"}
                        labels={{ disabled: "停用" }}
                      />
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-slate-500">{(u.roleIds ?? []).length} 项</span>
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        data-fn="M00.F02.I03"
                        onClick={() => setDetailTarget(u)}
                      >
                        详情
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        data-fn="M01.F02.I01"
                        onClick={() => setRoleTarget(u)}
                      >
                        分配角色
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        data-fn="M00.F02.I04"
                        onClick={() => setEditTarget(u)}
                      >
                        编辑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        data-fn="M00.F02.I08"
                        onClick={() => setStatusTarget(u)}
                      >
                        {u.status === "active" ? "停用" : "启用"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        data-fn="M00.F02.I05"
                        className="text-red-600 hover:text-red-700"
                        onClick={() => setDeleteTarget(u)}
                      >
                        移除成员
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        <div className="flex items-center justify-between px-6 py-3 text-sm">
          <span data-testid="user-page-indicator">第 {page + 1} 页</span>
          <div className="space-x-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={(page + 1) * pageSize >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              下一页
            </Button>
          </div>
        </div>
      </Card>

      {/* 批 18（2026-11-05 人裁，REQ-2026-038 镜像 nextjs）：添加成员 = 搜索选人，
          不创建用户——搜索框（username/email contains）+ 候选列表（已在租户置灰）+ 确认挂关系 */}
      <Dialog
        open={createOpen}
        onOpenChange={(o) => {
          if (o) setCreateOpen(true);
          else closeCreateDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>添加成员</DialogTitle>
            <DialogDescription>从平台已有用户中选择（不创建新用户）。</DialogDescription>
          </DialogHeader>
          <Input
            data-testid="member-search-input"
            placeholder="输入用户名或邮箱搜索"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPicked(null);
            }}
          />
          <div className="max-h-64 overflow-y-auto rounded border" data-testid="member-search-list">
            {candidatesQ.isPending ? (
              <p className="p-3 text-sm text-slate-500">搜索中…</p>
            ) : candidates.length === 0 ? (
              <p className="p-3 text-sm text-slate-500">
                未找到匹配用户（本页面只添加已有用户，不创建新用户）
              </p>
            ) : (
              candidates.map((c) => {
                const inTenant = isMember(c);
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`member-search-option[${c.id}]`}
                    disabled={inTenant}
                    onClick={() => setPicked(c)}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${
                      picked?.id === c.id ? "bg-primary/10" : "hover:bg-muted"
                    } ${inTenant ? "cursor-not-allowed opacity-50" : ""}`}
                  >
                    <span>
                      <span className="font-medium">{c.username}</span>
                      <span className="ml-2 text-xs text-slate-500">{c.email}</span>
                    </span>
                    {inTenant && <span className="text-xs text-amber-600">已在租户中</span>}
                  </button>
                );
              })
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeCreateDialog}>
              取消
            </Button>
            <Button
              data-fn="M01.F04.I03"
              data-testid="member-pick-confirm"
              disabled={!picked || createMut.isPending}
              onClick={() => void onPickConfirm()}
            >
              {createMut.isPending ? "添加中…" : "添加"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CrudDialog
        open={Boolean(editTarget)}
        onOpenChange={(o) => !o && setEditTarget(null)}
        title="编辑用户"
        fields={EDIT_FIELDS}
        initialValues={
          editTarget ? { email: editTarget.email, mobile: editTarget.mobile ?? "" } : undefined
        }
        loading={updateMut.isPending}
        onSubmit={async (values) => {
          if (!editTarget) return;
          await updateMut.mutateAsync({
            userId: editTarget.id,
            data: {
              email: values.email as string,
              mobile: (values.mobile as string) || undefined,
            },
          });
          setEditTarget(null);
        }}
      />

      <CrudDialog
        open={Boolean(roleTarget)}
        onOpenChange={(o) => !o && setRoleTarget(null)}
        title={`分配角色：${roleTarget?.username ?? ""}`}
        fields={[
          {
            name: "roleIds",
            label: "角色（多选）",
            type: "select",
            // 2026-11-04 人工测试反馈（批 11）：选项只显示角色名称，不显示角色代码
            options: roles.map((r) => ({ value: r.id, label: r.roleName })),
          },
        ]}
        submitText="保存角色"
        loading={roleAssignMut.isPending}
        initialValues={roleTarget ? { roleIds: (roleTarget.roleIds ?? []).join(",") } : undefined}
        renderField={(_field, _value, onChange) => (
          <div className="space-y-1 max-h-48 overflow-y-auto border rounded p-2">
            {roles.length === 0 && <div className="text-xs text-slate-400">暂无角色</div>}
            {roles.map((r) => {
              const checked = (roleTarget?.roleIds ?? []).includes(r.id);
              return (
                <label key={r.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = new Set(roleTarget?.roleIds ?? []);
                      if (e.target.checked) next.add(r.id);
                      else next.delete(r.id);
                      onChange(Array.from(next));
                    }}
                  />
                  {/* 批 11：只显角色名称（roleCode 不再拼接显示） */}
                  <span>{r.roleName}</span>
                </label>
              );
            })}
          </div>
        )}
        onSubmit={async (values) => {
          if (!roleTarget) return;
          const roleIds = Array.isArray(values.roleIds) ? (values.roleIds as string[]) : [];
          await roleAssignMut.mutateAsync({ userId: roleTarget.id, roleIds });
          setRoleTarget(null);
        }}
      />

      <Dialog open={Boolean(detailTarget)} onOpenChange={(o) => !o && setDetailTarget(null)}>
        <DialogContent data-testid="member-detail-dialog">
          <DialogHeader>
            <DialogTitle>成员详情：{detail?.username ?? detailTarget?.username ?? ""}</DialogTitle>
            <DialogDescription>契约 TenantMemberUserView 完整信息（只读）。</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">用户名</span>
              <span>{detail?.username ?? detailTarget?.username ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">邮箱</span>
              <span>{detail?.email ?? detailTarget?.email ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">手机号</span>
              <span>{detailTarget?.mobile ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">状态</span>
              <StatusBadge status={(detail?.status ?? detailTarget?.status)!} />
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">所属租户</span>
              <span className="font-mono text-xs">{detail?.tenantId ?? tenantId}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">角色</span>
              <span>{detailRoleText}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">创建时间</span>
              <span>{detail?.createdAt ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">更新时间</span>
              <span>{detail?.updatedAt ?? "—"}</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`移除成员「${deleteTarget?.username ?? ""}」？`}
        description="成员移除后不可恢复，已分配的关联角色也会一并解除。"
        confirmText="移除"
        destructive
        loading={deleteMut.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteMut.mutateAsync(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => !o && setStatusTarget(null)}
        title={`确认${statusTarget?.status === "active" ? "停用" : "启用"}「${statusTarget?.username ?? ""}」？`}
        description={
          statusTarget?.status === "active"
            ? "停用后该成员将无法登录本租户。"
            : "启用后该成员恢复登录本租户。"
        }
        confirmText="确认"
        loading={statusMut.isPending}
        onConfirm={async () => {
          if (!statusTarget) return;
          // 批 13 两态收敛（镜像 nextjs）：停用落 disabled，不再落 suspended
          await statusMut.mutateAsync({
            userId: statusTarget.id,
            status: statusTarget.status === "active" ? "disabled" : "active",
          });
          setStatusTarget(null);
        }}
      />
    </div>
  );
}
