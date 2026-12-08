// M08 — 应用下树形菜单 CRUD（v0.5.0：换 src/components/app/tree-table.tsx）
// 应用切换器（lab/erp/crm）+ 默认必选中（lab-management）+ localStorage 记住
// 注意：n.children 不存在于 Menu 类型（后端契约只有 parentId）——buildTree 按 parentId 真正构树。

import { useMemo, useState } from "react";
import { FolderTree } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAdminClientsListClients } from "@/api/endpoints/admin-clients/admin-clients";
import {
  clientMenusCreateSysMenu,
  clientMenusDeleteSysMenu,
  clientMenusListSysMenus,
  clientMenusMoveSysMenu,
  clientMenusUpdateSysMenu,
} from "@/api/endpoints/client-menus/client-menus";
// 2026-09-11 契约对齐 + B 扫尾：函数层已接真源 client-menus（死桩层已删除）。
import type {
  CreateSysMenuRequest as CreateMenuRequest,
  OAuthClient,
  SysMenu as Menu,
} from "@/api/endpoints/model";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/app/empty-state";
import { PageLoading } from "@/components/app/page-loading";
import { PageHeader } from "@/components/app/page-header";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { CrudDialog, type FieldDef } from "@/components/app/crud-dialog";
import {
  TreeTable,
  TreeToggleIcon,
  buildTree,
  parentMenuOptions,
} from "@/components/app/tree-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSelection } from "@/state/selection-context";
import { useTenant } from "@/state/tenant-context";
import { toApiError } from "@/api/http-client";
import { toast } from "sonner";

const FIELDS: FieldDef[] = [
  // 2026-09-11 契约对齐：SysMenu{title,type(directory|menu|button),status:number}
  { name: "title", label: "标题", required: true, placeholder: "接样管理" },
  { name: "path", label: "路径", placeholder: "receipts" },
  {
    name: "type",
    label: "类型",
    type: "select",
    required: true,
    defaultValue: "menu",
    options: [
      { value: "directory", label: "分组（容器）" },
      { value: "menu", label: "页面（叶子）" },
      { value: "button", label: "操作（按钮）" },
    ],
  },
  // 批 24 simplify：parentId 字段不再进 FIELDS——新建弹窗此前 [FIELDS, {parentId}] 出现
  // 两个同名 select（残影 + React 重复 key）；现在三处弹窗统一显式追加这一份。
  { name: "sortOrder", label: "排序", type: "number", defaultValue: 0 },
  {
    name: "status",
    label: "状态",
    type: "select",
    required: true,
    defaultValue: "1",
    options: [
      { value: "1", label: "启用" },
      { value: "0", label: "停用" },
    ],
  },
];

/** 父菜单 FieldDef 工厂（批 24 simplify：options 统一走 tree-table.parentMenuOptions，
 * excludeId 排除自身，防把自己挂成自己的父级） */
function makeParentMenuField(
  rows: Array<{ id: string; depth: number; title?: string; path?: string }>,
  excludeId?: string,
): FieldDef {
  return {
    name: "parentId",
    label: "父菜单",
    type: "select",
    defaultValue: "",
    options: parentMenuOptions(rows, excludeId),
  };
}

const EDIT_FIELDS = FIELDS.filter((f) => f.name !== "title");

type MenuNode = Menu & { children: MenuNode[] };

function buildMenuTree(flat: Menu[]): MenuNode[] {
  return buildTree(flat) as unknown as MenuNode[];
}

/** 父菜单下拉用：展开所有节点的扁平视图（无视 expand/collapse 状态） */
function flattenVisibleForSelect(
  nodes: MenuNode[],
  depth = 0,
): Array<MenuNode & { depth: number }> {
  const out: Array<MenuNode & { depth: number }> = [];
  for (const n of nodes) {
    out.push({ ...n, depth });
    if (n.children?.length) out.push(...flattenVisibleForSelect(n.children, depth + 1));
  }
  return out;
}

export function MenuTreePage() {
  const { selectedApp, setSelectedApp } = useSelection();
  const { currentTenantId } = useTenant();
  const qc = useQueryClient();

  // 应用列表（平台 admin 视角 → 用 useAdminClientsListClients，跨 msw/后端模式同源）
  const appsQ = useAdminClientsListClients();
  // 2026-09-12 形状收敛：fixture/后端统一契约 OAuthClient，直读 clientId/clientName
  const appCode = (a: OAuthClient) => a.clientId;
  const appName = (a: OAuthClient) => a.clientName;
  const allApps = appsQ.data?.data?.items ?? [];
  // selection-context 按 code 持久化（路由 :clientId + DEFAULT_APP_ID="lab-management"），
  // fixture 中 id 是 UUID、code 是 "lab-management"/"erp"/"crm"。同时匹配 id/code 两路：
  // 真实场景 localStorage 存 code，UUID 路径留给极少数外部直接 set id 的迁移历史。
  const currentApp = useMemo(
    () =>
      allApps.find((a) => appCode(a) === selectedApp.id || a.id === selectedApp.id) ?? allApps[0],
    [selectedApp, allApps],
  );

  // app 寻址统一 code 形（clientId）：真后端按 client_id 列查，行 UUID 会 404。
  // queryKey 与 invalidateQueries 必须同源（appCode），否则失效不命中。
  const menusQ = useQuery({
    queryKey: ["clientMenusListSysMenus", currentApp ? appCode(currentApp) : undefined],
    queryFn: async () => (await clientMenusListSysMenus(appCode(currentApp!))).data,
    enabled: !!currentApp,
  });

  const createMut = useMutation({
    mutationFn: (data: CreateMenuRequest) => clientMenusCreateSysMenu(appCode(currentApp!), data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clientMenusListSysMenus", appCode(currentApp!)] });
      toast.success("菜单已创建");
    },
    onError: (err) => toast.error(`创建失败：${toApiError(err).message}`),
  });

  const updateMut = useMutation({
    mutationFn: ({ menuId, data }: { menuId: string; data: Partial<CreateMenuRequest> }) =>
      clientMenusUpdateSysMenu(appCode(currentApp!), menuId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clientMenusListSysMenus", appCode(currentApp!)] });
      toast.success("菜单已更新");
    },
    onError: (err) => toast.error(`更新失败：${toApiError(err).message}`),
  });

  const deleteMut = useMutation({
    mutationFn: (menuId: string) => clientMenusDeleteSysMenu(appCode(currentApp!), menuId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clientMenusListSysMenus", appCode(currentApp!)] });
      toast.success("菜单已删除");
    },
    onError: (err) => toast.error(`删除失败：${toApiError(err).message}`),
  });

  const moveMut = useMutation({
    mutationFn: ({ menuId, parentId }: { menuId: string; parentId?: string }) =>
      clientMenusMoveSysMenu(appCode(currentApp!), menuId, { parentId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clientMenusListSysMenus", appCode(currentApp!)] });
      toast.success("父级已切换");
    },
    onError: (err) => toast.error(`移动失败：${toApiError(err).message}`),
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Menu | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Menu | null>(null);
  const [moveTarget, setMoveTarget] = useState<Menu | null>(null);

  const allMenus = (menusQ.data ?? []) as Menu[];
  const menuTree = useMemo(() => buildMenuTree(allMenus), [allMenus]);
  // 父菜单下拉用：展开所有节点的扁平视图（无视 expand/collapse 状态）
  const rowsForSelect = useMemo(() => flattenVisibleForSelect(menuTree), [menuTree]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="菜单管理"
        description={
          <span>
            当前应用{" "}
            <span className="font-semibold text-slate-700">
              {currentApp ? appName(currentApp) : "—"}
            </span>{" "}
            <span className="font-mono text-xs text-slate-500">
              ({currentApp ? appCode(currentApp) : ""})
            </span>
          </span>
        }
        actions={
          <div className="flex gap-2">
            <Select
              value={currentApp?.clientId}
              onValueChange={(clientId) => {
                const a = allApps.find((x) => x.clientId === clientId);
                if (a) setSelectedApp({ id: appCode(a), name: appName(a) });
              }}
            >
              <SelectTrigger className="w-64" data-testid="app-selector-trigger">
                <SelectValue placeholder="选择应用" />
              </SelectTrigger>
              <SelectContent>
                {allApps.map((a) => (
                  <SelectItem key={a.id} value={a.clientId} data-testid={`app-option-${a.id}`}>
                    {appName(a)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => setCreateOpen(true)} data-fn="M04.F04.I02">
              新建菜单
            </Button>
          </div>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-slate-500" />
            {/* 2026-12-08 人裁（计数卡第三批）：卡片级「菜单树 (N 项)」复述标题
              退役——页头 h1 已承载单标题 */}
            菜单树
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {menusQ.isPending ? (
            <PageLoading />
          ) : rowsForSelect.length === 0 ? (
            <EmptyState
              title="暂无菜单"
              description="点击右上“新建菜单”开始"
              action={
                <Button data-fn="M04.F04.I02" onClick={() => setCreateOpen(true)}>
                  新建菜单
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>类型</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead className="w-0 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TreeTable
                  nodes={menuTree}
                  getRowId={(m) => m.id}
                  renderRow={(r, { depth, hasChildren, expanded, onToggle }) => (
                    <TableRow
                      key={r.id}
                      data-testid="menu-row"
                      data-depth={depth}
                      data-menu-id={r.id}
                    >
                      <TableCell>
                        <div
                          className="inline-flex items-center gap-1"
                          style={{ paddingLeft: `${depth * 16}px` }}
                        >
                          {hasChildren ? (
                            <button
                              type="button"
                              onClick={onToggle}
                              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={expanded ? "折叠" : "展开"}
                              data-testid={`menu-toggle-${r.id}`}
                            >
                              <TreeToggleIcon expanded={expanded} />
                            </button>
                          ) : (
                            <span className="inline-block h-5 w-5 shrink-0" aria-hidden />
                          )}
                          <span className="font-medium">{r.title}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                          {/* 批 22（2026-11-07 人工测试反馈）：契约 directory/menu/button → 分组/页面/操作 */}
                          {r.type === "directory" ? "分组" : r.type === "button" ? "操作" : "页面"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                          {r.status === 0 ? "停用" : "启用"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right space-x-1 whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          data-fn="M04.F04.I07"
                          onClick={() => setMoveTarget(r)}
                        >
                          移动
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          data-fn="M04.F04.I04"
                          onClick={() => setEditTarget(r)}
                        >
                          编辑
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          data-fn="M04.F04.I05"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => setDeleteTarget(r)}
                        >
                          删除
                        </Button>
                      </TableCell>
                    </TableRow>
                  )}
                />
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CrudDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="新建菜单"
        fields={[...FIELDS, makeParentMenuField(rowsForSelect)]}
        submitText="创建"
        loading={createMut.isPending}
        onSubmit={async (values) => {
          const parentId =
            values.parentId && values.parentId !== "" ? String(values.parentId) : undefined;
          await createMut.mutateAsync({
            title: String(values.title ?? "").trim(),
            path: (values.path as string) || undefined,
            type: values.type as "directory" | "menu" | "button",
            parentId,
            sortOrder: Number(values.sortOrder ?? 0),
          });
          setCreateOpen(false);
        }}
      />

      <CrudDialog
        open={Boolean(editTarget)}
        onOpenChange={(o) => !o && setEditTarget(null)}
        title="编辑菜单"
        fields={[...EDIT_FIELDS, makeParentMenuField(rowsForSelect, editTarget?.id)]}
        initialValues={
          editTarget
            ? {
                title: editTarget.title,
                path: editTarget.path,
                type: editTarget.type,
                parentId: editTarget.parentId ?? "",
                sortOrder: editTarget.sortOrder,
                status: String(editTarget.status ?? 1),
              }
            : undefined
        }
        loading={updateMut.isPending}
        onSubmit={async (values) => {
          if (!editTarget) return;
          await updateMut.mutateAsync({
            menuId: editTarget.id,
            data: {
              title: values.title as string,
              path: (values.path as string) || undefined,
              type: values.type as "directory" | "menu" | "button",
              sortOrder: Number(values.sortOrder ?? 0),
              status: Number(values.status ?? 1),
            } as never,
          });
          setEditTarget(null);
        }}
      />

      <CrudDialog
        open={Boolean(moveTarget)}
        onOpenChange={(o) => !o && setMoveTarget(null)}
        title={`移动菜单：${moveTarget?.title ?? ""}`}
        description="选择新的父级菜单。无父级 = 顶级。"
        fields={[makeParentMenuField(rowsForSelect, moveTarget?.id)]}
        submitText="移动"
        loading={moveMut.isPending}
        initialValues={moveTarget ? { parentId: moveTarget.parentId ?? "" } : undefined}
        onSubmit={async (values) => {
          if (!moveTarget) return;
          const parentId =
            values.parentId && values.parentId !== "" ? String(values.parentId) : undefined;
          await moveMut.mutateAsync({ menuId: moveTarget.id, parentId });
          setMoveTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`删除菜单「${deleteTarget?.title ?? ""}」？`}
        description="删除菜单会同时移除其下所有子菜单。不可撤销。"
        confirmText="删除"
        destructive
        loading={deleteMut.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteMut.mutateAsync(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
