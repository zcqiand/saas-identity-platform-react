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
import { buildNavItems, PATH_SEGMENT_LABELS } from "./nav-items";
import { TenantSwitcher } from "@/components/tenant-switcher";
import { AppSwitcher } from "@/components/app-switcher";
import { UserMenu } from "@/components/user-menu";
import { BackendBadge } from "./backend-badge";
import { Separator } from "@/components/ui/separator";
import { Toaster } from "@/components/ui/sonner";
import { PageLoading } from "./page-loading";
import { useTenant } from "@/state/tenant-context";
import { useSelection } from "@/state/selection-context";

interface Crumb {
  label: string;
  to: string;
  icon?: ReactNode;
  hint?: string;
}

// 面包屑段名 = nav 菜单公共映射 PATH_SEGMENT_LABELS（nav-items 导出，2026-11-04
// 人工测试反馈：标签与侧边栏二级菜单同源，不再页内散落 SUB_PATH_LABEL，也不含
// 租户名——直接 首页 > 一级菜单 > 二级菜单；镜像 nextjs 同款跳段规则）。
function useBreadcrumbs(pathname: string): Crumb[] {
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
    const prev = i > 0 ? segments[i - 1] : null;
    path += "/" + seg;
    if (seg === "tenants" || prev === "tenants" || prev === "clients") continue;
    // 批 14（2026-11-04 人工测试反馈）：角色下钻页只要 首页 > 租户角色——
    // roles 后的 roleId 参数段与 menus 段都不出现
    if (prev === "roles" || (seg === "menus" && segments[i - 2] === "roles")) continue;
    crumbs.push({ label: PATH_SEGMENT_LABELS[seg] ?? seg, to: path });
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
  const crumbs = useBreadcrumbs(location.pathname);

  // Sidebar links: substitute `:tenantId` placeholder with selectedTenantId.
  const navItems = useMemo(() => [...buildNavItems(tenantForNav)], [tenantForNav]);

  async function onLogout() {
    await logout();
    navigate("/login");
  }

  // 2026-11-04 人工测试反馈（2026-12-05 批落地）：独立登出按钮退役，登出收进
  // UserMenu 下拉（镜像 nextjs 批20-23 同款顶栏）。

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
                      className="flex items-center gap-1.5 text-slate-500 hover:text-slate-900 transition-colors"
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
            {/* 2026-12-06 人裁：顶栏 whoami 邮箱徽标退役（与 UserMenu 身份展示
                重复），邮箱身份只由 UserMenu 承载 */}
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
