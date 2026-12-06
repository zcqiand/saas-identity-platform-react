// M02.F01 — tenant-scoped 角色列表
// Phase 2 真化：直连真 nextjs :5101（JWT tenant_id 与路径 :tenantId 一致才放行），
// 断言锚 saas-shared seeds/sys_role.json（acme: admin/member）。
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RoleListPage } from "../../src/pages/RoleListPage";
import { installRealChain, SEED, acmeRoleIdByCode } from "../helpers/real-chain";

beforeEach(() => {
  localStorage.clear();
  installRealChain();
});

describe("M02.F01 角色权限（tenant-scoped）", () => {
  it("渲染角色列表，新建角色按钮挂 data-fn=M00.F03.I02", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/tenants/${SEED.tenants[0].id}/roles`]}>
          <Routes>
            <Route path="/tenants/:tenantId/roles" element={<RoleListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    // 种子：acme 有 admin / member 两个角色，行渲染 roleCode
    await screen.findAllByTestId("role-row");
    const btn = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("data-fn") === "M00.F03.I02");
    expect(btn).toBeTruthy();
  });

  it("渲染种子角色 admin / member 行（真数据锚）", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/tenants/${SEED.tenants[0].id}/roles`]}>
          <Routes>
            <Route path="/tenants/:tenantId/roles" element={<RoleListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const rows = await screen.findAllByTestId("role-row");
    expect(rows.length).toBe(2);
    // 行 id 与种子对齐（菜单授权链接按种子 roleId 寻址）
    const rowText = rows.map((r) => r.textContent).join("|");
    expect(rowText).toContain("admin");
    expect(rowText).toContain("member");
    const grantLink = rows
      .find((r) => r.textContent?.includes("admin"))!
      .querySelector('a[href*="' + acmeRoleIdByCode("admin") + '"]');
    expect(grantLink).toBeTruthy();
  });

  // 镜像 nextjs 批（2026-11-04 人工测试反馈第二批）：页标题与侧边栏菜单同源
  it("页标题显示 租户角色，不再叫 角色权限", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/tenants/${SEED.tenants[0].id}/roles`]}>
          <Routes>
            <Route path="/tenants/:tenantId/roles" element={<RoleListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("租户角色")).toBeTruthy();
    expect(screen.queryByText("角色权限")).toBeNull();
  });

  // 镜像 nextjs e4ff544（2026-12-06 人裁）：页面单标题——租户上下文复述副标题退役
  it("页面单标题：不渲染「X 的角色矩阵」副标题", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/tenants/${SEED.tenants[0].id}/roles`]}>
          <Routes>
            <Route path="/tenants/:tenantId/roles" element={<RoleListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByText("租户角色");
    expect(screen.queryByText(/的角色矩阵/)).toBeNull();
  });

  // 2026-12-06 人裁（页面单标题收口第二批）：卡片级「角色列表 (N)」复述标题退役
  it("无卡片级复述标题：页面不出现「角色列表」文案", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/tenants/${SEED.tenants[0].id}/roles`]}>
          <Routes>
            <Route path="/tenants/:tenantId/roles" element={<RoleListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByText("租户角色");
    await screen.findAllByTestId("role-row");
    expect(screen.queryByText(/角色列表/), "卡片级复述标题应退役").toBeNull();
  });

  // 镜像 nextjs 批（2026-11-04 第三批）：界面去英文——表头 Code → 代码
  it("角色表表头显示 代码，不显示 Code", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/tenants/${SEED.tenants[0].id}/roles`]}>
          <Routes>
            <Route path="/tenants/:tenantId/roles" element={<RoleListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByText("租户角色");
    // 页头先出、表格后到（TenantProvider 异步取数）——先等行渲染再查表头
    await screen.findAllByTestId("role-row");
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toContain("代码");
    expect(screen.queryByText("Code")).toBeNull();
  });
});
