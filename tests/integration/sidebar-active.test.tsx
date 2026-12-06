// 回归测试：sidebar 高亮必须唯一。
// 处置矩阵「保留 spy 模式」：纯 UI 逻辑测试，axios.get 本地打桩（非 msw），
// 桩数据源 = saas-shared seeds（原 setup.ts mock 墙的 fixtures 替换）。
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios from "axios";
import { TenantProvider, SelectionProvider } from "../state-helpers";
import { AppShell } from "../../src/components/app/app-shell";
import { MenuTreePage } from "../../src/pages/MenuTreePage";
import { installRealChain, SEED, menusByAppCode } from "../helpers/real-chain";

// 真链路用（顶栏 whoami 徽标用例）：模块加载期捕获未打桩的 axios.get——
// 本文件 beforeEach 会逐用例 vi.spyOn 且不恢复，vitest 对已 spy 的方法再 spy
// 是叠层不是复用，事后单次 mockRestore 只剥一层（实测 2.1.9），restore 不净
// 会让真链路用例仍在吃抛错桩。这里直接把真函数交给 mockImplementation 委托。
const realAxiosGet = axios.get.bind(axios);

// 页面/壳需要的只读端点全部本地打桩，数据来自 shared seeds：
//   GET /api/v1/admin/tenants        → Page<Tenant>（面包屑 + 租户切换器字典）
//   GET /api/v1/me/tenants           → TenantMember[]（租户切换器成员关系）
//   GET /api/v1/admin/clients        → Page<OAuthClient>（菜单树应用列表）
//   GET /api/v1/clients/{code}/menus → SysMenu[]（菜单树）
function stubAxiosGetWithSeeds(): void {
  vi.spyOn(axios, "get").mockImplementation(async (url: string) => {
    const u = String(url);
    if (u.includes("/api/v1/admin/tenants")) {
      return {
        data: {
          items: SEED.tenants,
          page: 1,
          pageSize: SEED.tenants.length,
          total: SEED.tenants.length,
        },
      };
    }
    if (u.includes("/api/v1/me/tenants")) {
      return { data: [] };
    }
    if (u.includes("/api/v1/admin/clients")) {
      return {
        data: { items: SEED.apps, page: 1, pageSize: SEED.apps.length, total: SEED.apps.length },
      };
    }
    const menusMatch = u.match(/\/api\/v1\/clients\/([^/]+)\/menus/);
    if (menusMatch) {
      return { data: menusByAppCode(decodeURIComponent(menusMatch[1])) };
    }
    throw new Error(`sidebar-active spy: 未声明的 GET ${u}`);
  });
}

function renderApp(path: string) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <TenantProvider>
        <SelectionProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/admin/clients/:clientId/menus" element={<MenuTreePage />} />
                {/* 面包屑断言用的最小桩页：只验证壳层 label map，不进页面逻辑 */}
                <Route
                  path="/tenants/:tenantId/members"
                  element={<div data-testid="members-page-stub" />}
                />
                <Route
                  path="/tenants/:tenantId/applications"
                  element={<div data-testid="applications-page-stub" />}
                />
              </Route>
            </Routes>
          </MemoryRouter>
        </SelectionProvider>
      </TenantProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  installRealChain();
  stubAxiosGetWithSeeds();
});

describe("sidebar 选中态唯一性回归", () => {
  it("在 /admin/clients/{clientId}/menus 高亮「菜单管理」，「应用管理」不高亮", () => {
    renderApp("/admin/clients/lab-management/menus");

    const menuLink = screen.getByTestId("sidebar-nav-item-M04.F04.I01");
    const appLink = screen.getByTestId("sidebar-nav-item-M04.F01.I01");

    expect(menuLink.className).toMatch(/bg-slate-700/);
    expect(appLink.className).not.toMatch(/bg-slate-700/);
  });

  it("整页只有一条 sidebar item 高亮 active 态", () => {
    renderApp("/admin/clients/lab-management/menus");
    const items = document.querySelectorAll('[data-testid^="sidebar-nav-item-"]');
    const active = Array.from(items).filter((el) => el.className.includes("bg-slate-700"));
    expect(active.length).toBe(1);
    expect((active[0] as HTMLElement).getAttribute("data-fn")).toBe("M04.F04.I01");
  });
});

// 面包屑 label map 防回潮（2026-09-21 终审 I-1/M-a；2026-12-05 批改齐 nextjs 批14
// 第二批语义：标签与侧边栏菜单同源 PATH_SEGMENT_LABELS、不含租户名、裸段不渲染）。
// 断言锁住「段 → 中文 label」映射，键名漂移就会把裸段字面直接渲染进面包屑。
describe("面包屑 label map 防回潮", () => {
  it("/tenants/{tenantId}/members 面包屑含「租户成员」，不含裸 members 段", () => {
    renderApp(`/tenants/${SEED.tenants[0].id}/members`);
    const nav = screen.getByRole("navigation", { name: "breadcrumb" });
    expect(nav.textContent).toContain("租户成员");
    expect(nav.textContent).not.toContain("members");
  });

  it("/tenants/{tenantId}/applications 面包屑含「租户应用」，不含裸 applications 段", () => {
    renderApp(`/tenants/${SEED.tenants[0].id}/applications`);
    const nav = screen.getByRole("navigation", { name: "breadcrumb" });
    expect(nav.textContent).toContain("租户应用");
    expect(nav.textContent).not.toContain("applications");
  });

  it("/admin/clients/{clientId}/menus 含「菜单管理」，clientId 参数段不渲染", () => {
    renderApp("/admin/clients/lab-management/menus");
    const nav = screen.getByRole("navigation", { name: "breadcrumb" });
    expect(nav.textContent).toContain("菜单管理");
    expect(nav.textContent).not.toContain("lab-management");
  });
});

// 顶栏 whoami 徽标退役（2026-12-06 人裁：邮箱徽标与登出侧 UserMenu 身份展示
// 重复）。徽标摘除后邮箱身份只由 UserMenu 承载。
describe("顶栏 whoami 徽标退役", () => {
  it("顶栏不再渲染 whoami 邮箱徽标（/me 已解析并提交后仍不出现）", async () => {
    // /me 本地桩（同步 resolved）——徽标若还接在 whoami 上，query 解析提交后
    // 必然渲染；先等请求真发生并 settle，再断言徽标不存在。直接真链路会踩
    // 「断言跑在解析前」的假绿（query 还在飞，徽标未挂，absence 恒真）。
    const mePayload = {
      data: { id: "u-alice", email: "alice@acme.io", displayName: "alice" },
    };
    vi.mocked(axios.get).mockImplementation(((url: string, config?: unknown) => {
      // 精确匹配 /me 本体——/me/tenants（TenantSwitcher memberships）必须放行真链路
      if (/\/api\/v1\/me(\?|$)/.test(String(url))) {
        return Promise.resolve(mePayload);
      }
      return realAxiosGet(url, config as never) as never;
    }) as unknown as typeof axios.get);
    renderApp("/admin/clients/lab-management/menus");

    await screen.findByRole("navigation", { name: "breadcrumb" });
    // 冲刷微任务队列——红世界（徽标还接 whoami）里桩已同步 resolve，冲刷后徽标
    // 必然提交渲染、断言必红；绿世界（已退役）无 /me 调用，徽标永不出现。
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByTestId("whoami-badge")).toBeNull();
    const topbar = document.querySelector("header");
    expect(
      topbar?.textContent ?? document.body.textContent,
      "顶栏不得出现裸邮箱徽标",
    ).not.toContain("@acme.io");
  });
});
