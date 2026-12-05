// AppShell 面包屑 — 段名映射（公共源 = nav 菜单定义推导）
// 镜像 nextjs tests/integration/breadcrumb.test.tsx（真链路化挂载：MemoryRouter
// 控 pathname，AppShell 真 whoami/TenantSwitcher/AppSwitcher 走 :5101）。
// 2026-11-04 人工测试反馈：面包屑裸段名（members/应用）→ 一律用菜单级公共标签
// （首页 / 二级菜单标签），映射做成公共（nav-items PATH_SEGMENT_LABELS 导出）；
// 第二批：面包屑不含租户名——直接 首页 > 一级菜单 > 二级菜单。
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TenantProvider, SelectionProvider } from "../state-helpers";
import { AppShell } from "../../src/components/app/app-shell";
import { installRealChain } from "../helpers/real-chain";

beforeEach(() => {
  localStorage.clear();
  installRealChain();
});

function renderShell(pathname: string) {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <TenantProvider>
        <SelectionProvider>
          <MemoryRouter initialEntries={[pathname]}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="*" element={<div />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </SelectionProvider>
      </TenantProvider>
    </QueryClientProvider>,
  );
}

describe("AppShell 面包屑", () => {
  // 2026-11-04 人工测试反馈（第二批）：面包屑不含租户名——直接 首页 > 一级菜单 > 二级菜单
  it("members 页显示 首页 > 租户成员，不出租户名与裸段名", async () => {
    renderShell("/tenants/00000000-0000-0000-0000-000000000001/members");
    const nav = await screen.findByLabelText("breadcrumb");
    await screen.findByTestId("user-menu-trigger");
    expect(nav.textContent).toContain("首页");
    expect(nav.textContent).toContain("租户成员");
    expect(nav.textContent).not.toMatch(/members/);
    expect(nav.textContent).not.toContain("ACME Corp");
  });

  // 2026-11-04 人工测试反馈：应用 → 租户应用；标签与侧边栏二级菜单同源（公共映射）
  it("applications 页显示 首页 > 租户应用（与侧边栏菜单同源）", async () => {
    renderShell("/tenants/00000000-0000-0000-0000-000000000001/applications");
    const nav = await screen.findByLabelText("breadcrumb");
    await screen.findByTestId("user-menu-trigger");
    expect(nav.textContent).toContain("首页");
    expect(nav.textContent!.trim().endsWith("租户应用")).toBe(true);
    expect(nav.textContent).not.toContain("ACME Corp");
  });

  // 2026-11-04 人工测试反馈（批 14）：角色下钻页只要 首页 > 租户角色
  // （roleId 参数段与菜单管理都不出现）
  it("角色下钻页只要 首页 > 租户角色，不出 roleId 与 菜单管理", async () => {
    renderShell("/tenants/00000000-0000-0000-0000-000000000001/roles/abc123/menus");
    const nav = await screen.findByLabelText("breadcrumb");
    await screen.findByTestId("user-menu-trigger");
    expect(nav.textContent).toContain("首页");
    expect(nav.textContent).toContain("租户角色");
    expect(nav.textContent).not.toContain("abc123");
    expect(nav.textContent).not.toContain("菜单管理");
  });
});
