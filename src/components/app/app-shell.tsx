// AppShell — top bar with breadcrumbs + left sidebar + main content.
//
// Sidebar links with `:tenantId` placeholder are dynamically substituted with
// `selectedTenantId` (from SelectionContext). This way clicking "租户成员" while
// tenant = globex goes to `/tenants/globex/members`, not literal `/tenants/:tenantId/members`.

import { useLocation, Outlet, Link, useNavigate } from "react-router-dom";
import { Suspense, useMemo } from "react";
import { ChevronRight, Home } from "lucide-react";
import type { ReactNode } from "react";
import { SidebarNav } from "./sidebar-nav";
import { buildNavItems } from "./nav-items";
import { TenantSwitcher } from "@/components/tenant-switcher";
import { AppSwitcher } from "@/components/app-switcher";
import { UserMenu } from "@/components/user-menu";
import { BackendBadge } from "./backend-badge";
import { Separator } from "@/components/ui/separator";
import { Toaster } from "@/components/ui/sonner";
import { PageLoading } from "./page-loading";
import { useQuery } from "@tanstack/react-query";
import { adminTenantsListTenants } from "@/api/endpoints/admin-tenants/admin-tenants";
import { useMeWhoami } from "@/api/endpoints/me/me";
import { useTenant } from "@/state/tenant-context";
import { useSelection } from "@/state/selection-context";

interface Crumb {
  label: string;
  to: string;
  icon?: ReactNode;
  hint?: string;
}

const SUB_PATH_LABEL: Record<string, string> = {
  members: "用户",
  roles: "角色",
  clients: "应用",
  applications: "应用",
  menus: "菜单",
  admin: "平台管理",
};

// 面包屑租户名：getTenant（msw 包内嵌 fixtures）的 HTTP 替代（ADR-0012 运行时
// import 清零）。拉一次租户列表建 id->tenant 字典；加载中/未命中显示「未知租户」。
function useTenantMap(): Map<string, { id: string; name: string; tenantKey?: string }> {
  const q = useQuery({
    queryKey: ["adminTenantsListTenants", "breadcrumb"],
    queryFn: async () => (await adminTenantsListTenants()).data.items,
    staleTime: Infinity,
  });
  // 双键索引：URL 段既可能是 UUID 也可能是 tenantKey
  const m = new Map<string, { id: string; name: string; tenantKey?: string }>();
  for (const t of q.data ?? []) {
    m.set(t.id, t);
    if (t.tenantKey) m.set(t.tenantKey, t);
  }
  return m;
}

function useBreadcrumbs(pathname: string, fallbackTenantId: string): Crumb[] {
  const tenantById = useTenantMap();
  if (pathname === "/tenants" || pathname === "/") {
    return [{ label: "首页", to: "/tenants", icon: <Home className="h-3.5 w-3.5" /> }];
  }
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: Crumb[] = [
    { label: "首页", to: "/tenants", icon: <Home className="h-3.5 w-3.5" /> },
  ];
  let path = "";
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    path += "/" + seg;
    const prev = i > 0 ? segments[i - 1] : null;
    if (seg === "tenants" && i + 1 < segments.length) continue;
    if (prev === "tenants") {
      // 优先用 URL 段；找不到再回退 selectedTenantId（应对 sidebar 残留的 :tenantId 字面量）
      // 用户裁定 2026-09-11：面包屑显示租户名称，不再展示括号中的 ID
      const tenant = tenantById.get(seg) ?? tenantById.get(fallbackTenantId);
      crumbs.push({ label: tenant ? tenant.name : "未知租户", to: path });
      continue;
    }
    crumbs.push({ label: SUB_PATH_LABEL[seg] ?? seg, to: path });
  }
  return crumbs;
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentTenantId, logout } = useTenant();
  const { selectedTenant } = useSelection();
  const tenantForNav =
    selectedTenant.id ?? currentTenantId ?? "00000000-0000-0000-0000-000000000001";
  const crumbs = useBreadcrumbs(location.pathname, tenantForNav);

  // 顶栏 whoami 徽标（M01 用户管理接线）：失败静默降级（retry:false + 条件渲染，
  // 不阻塞导航）；email 缺省降级 id，title 恒为 id。
  const whoamiQ = useMeWhoami({ query: { retry: false } });
  const whoami = whoamiQ.data?.data;

  // Sidebar links: substitute `:tenantId` placeholder with selectedTenantId.
  const navItems = useMemo(() => [...buildNavItems(tenantForNav)], [tenantForNav]);

  async function onLogout() {
    await logout();
    navigate("/login");
  }

  // 2026-11-04 人工测试反馈（2026-12-05 批落地）：独立登出按钮退役，登出收进
  // UserMenu 下拉（镜像 nextjs 批20-23 同款顶栏）；whoami 徽标为 react 仓本地
  // 保留件（nextjs 无此件，sidebar-active.test 真链路钉面 + M01.F01.I01 接线，裁定在册）。

  const footerExtras = <BackendBadge />;

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <Toaster />
      <SidebarNav items={navItems} footerExtras={footerExtras} />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white/80 backdrop-blur border-b border-slate-200 flex items-center justify-between px-6 shrink-0">
          <nav className="flex items-center gap-1 text-sm" aria-label="breadcrumb">
            {crumbs.map((c, i) => {
              const isLast = i === crumbs.length - 1;
              return (
                <div key={c.to} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
                  {isLast ? (
                    <span className="flex items-center gap-1.5 text-slate-900 font-medium">
                      {c.icon}
                      {c.label}
                      {c.hint && (
                        <span className="text-slate-400 font-mono text-xs">({c.hint})</span>
                      )}
                    </span>
                  ) : (
                    <Link
                      to={c.to}
                      className="flex items-center gap-1.5 text-slate-500 hover:s late-900 transition-colors"
                    >
                      {c.icon}
                      {c.label}
                      {c.hint && (
                        <span className="text-slate-400 font-mono text-xs">({c.hint})</span>
                      )}
                    </Link>
                  )}
                </div>
              );
            })}
          </nav>
          <div className="flex items-center gap-3">
            {whoami && (
              <span data-testid="whoami-badge" className="text-sm text-slate-600" title={whoami.id}>
                {whoami.email ?? whoami.id}
              </span>
            )}
            {currentTenantId && (
              <>
                <TenantSwitcher />
                <AppSwitcher />
              </>
            )}
            <UserMenu onLogout={onLogout} />
          </div>
        </header>
        <Separator />
        <main className="flex-1 overflow-auto">
          <div className="max-w-6xl mx-auto p-6">
            <Suspense fallback={<PageLoading />}>{<Outlet />}</Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
