// M00.F01 — 租户列表（平台）
// 选中行高亮 + 默认选中 acme + 选中后 localStorage 同时存 id+name + reload 还原
// Phase 2 真化：直连真 nextjs :5101，断言锚 saas-shared seeds/tenant.json。
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios from "axios";
import { TenantProvider, SelectionProvider } from "../state-helpers";
import { TenantListPage } from "../../src/pages/TenantListPage";
import { installRealChain, SEED, testToken } from "../helpers/real-chain";

function renderWithProviders() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <TenantProvider>
        <SelectionProvider>
          <MemoryRouter initialEntries={["/tenants"]}>
            <Routes>
              <Route path="/tenants" element={<TenantListPage />} />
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
});

describe("M00.F01 租户列表（平台）", () => {
  it("渲染 3 行租户（来自种子数据），新建按钮挂 data-fn=M00.F01.I02", async () => {
    renderWithProviders();
    const rows = await screen.findAllByTestId("tenant-row");
    expect(rows.length).toBe(SEED.tenants.length);
    const btn = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("data-fn") === "M00.F01.I02");
    expect(btn).toBeTruthy();
  });

  it("默认选中 acme（data-selected=true + ✓ 标记）", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    const rows = screen.getAllByTestId("tenant-row");
    const acmeRow = rows.find((r) => r.textContent?.includes(SEED.tenants[0].tenantKey));
    expect(acmeRow?.getAttribute("data-selected")).toBe("true");
    expect(screen.getAllByTestId("tenant-selected-mark").length).toBe(1);
  });

  it("点击另一行切换选中", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    const rows = screen.getAllByTestId("tenant-row");
    const globexRow = rows.find((r) => r.textContent?.includes(SEED.tenants[1].tenantKey))!;
    fireEvent.click(globexRow);
    expect(globexRow.getAttribute("data-selected")).toBe("true");
    expect(screen.getAllByTestId("tenant-selected-mark").length).toBe(1);
  });

  it("选中后 localStorage 存 id+name", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    const rows = screen.getAllByTestId("tenant-row");
    const globexRow = rows.find((r) => r.textContent?.includes(SEED.tenants[1].tenantKey))!;
    fireEvent.click(globexRow);
    const raw = localStorage.getItem("saas.selected.tenant");
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.id).toBe(SEED.tenants[1].id);
    expect(parsed.name).toBe(SEED.tenants[1].name);
  });

  it("reload 后从 localStorage 还原选中", async () => {
    localStorage.setItem(
      "saas.selected.tenant",
      JSON.stringify({ id: SEED.tenants[1].id, name: SEED.tenants[1].name }),
    );
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    const rows = screen.getAllByTestId("tenant-row");
    const globexRow = rows.find((r) => r.textContent?.includes(SEED.tenants[1].tenantKey))!;
    expect(globexRow.getAttribute("data-selected")).toBe("true");
  });

  // —— 以下镜像 nextjs tests/integration/tenant-list.test.tsx（批24/第二批/第三批文案）——

  // 批 24 simplify：StatusBadge 默认文案已收敛 启用/停用。
  // 计数锚 live API 真值（不用 SEED 硬钉——nextjs admin/tenants 的 statusFromSmallint
  // 映射 2→suspended 与 seed 的 3=suspended 错位，initech 被 API 报成 active，
  // nextjs 侧疑点已报人裁；徽章文案收敛与计数解耦）。
  it("租户列表状态徽章显示 启用/停用，不再显示 活跃/暂停/已暂停", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    const res = await axios.get<{ items: Array<{ status: string }> }>("/api/v1/admin/tenants", {
      headers: { Authorization: `Bearer ${testToken()}` },
    });
    const activeCount = res.data.items.filter((t) => t.status === "active").length;
    expect(screen.getAllByText("启用")).toHaveLength(activeCount);
    expect(screen.queryByText("活跃")).toBeNull();
    expect(screen.queryByText("暂停")).toBeNull();
    expect(screen.queryByText("已暂停")).toBeNull();
  });

  // 2026-11-04 人工测试反馈②：编辑租户 Code 不可编辑（tenantKey 是身份字段）
  it("编辑租户弹窗 Code 输入禁用、名称可编辑", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    const editBtn = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("data-fn") === "M00.F01.I04");
    expect(editBtn).toBeTruthy();
    fireEvent.click(editBtn!);
    const code = await screen.findByTestId("crud-field-tenantKey");
    expect(code).toBeDisabled();
    const name = screen.getByTestId("crud-field-name");
    expect(name).not.toBeDisabled();
  });

  // 2026-12-06 人裁（页面单标题收口第二批扩展）：页头说明副标题与卡片级
  // 「租户列表 (N)」复述标题退役——页头 h1 已是「租户维护」
  it("无复述副标题与卡片级标题：页面不出现「租户列表」与职责说明文案", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    expect(screen.queryByText(/租户列表/), "卡片级复述标题应退役").toBeNull();
    expect(screen.queryByText("管理 SaaS 平台上的所有租户账号")).toBeNull();
  });

  // 2026-12-06 人裁：页面单标题收口——已选中复述副标题退役，租户切换器已承载
  it("点行选中后页面不再出现「已选中 … (acme)」复述", async () => {
    renderWithProviders();
    const rows = await screen.findAllByTestId("tenant-row");
    // API 列表顺序无契约保证——按 tenantKey 寻址 acme 行，不钉 rows[0]
    const acmeRow = rows.find((r) => r.textContent?.includes("acme"))!;
    expect(acmeRow).toBeTruthy();
    fireEvent.click(acmeRow);
    await screen.findAllByTestId("tenant-row");
    expect(screen.queryByText("(acme)")).toBeNull();
    expect(screen.queryByText(/\(00000000\)/)).toBeNull();
  });

  // 2026-11-04 人工测试反馈：表头 Code→代码；代码/状态定宽，名称吃剩余
  it("表头为 代码/名称/状态/操作，代码与状态定宽、名称不定宽", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    const headers = screen.getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(["", "代码", "名称", "状态", "操作"]);
    const [, codeTh, nameTh, statusTh] = headers;
    expect(codeTh!.className).toMatch(/w-\d+/);
    expect(statusTh!.className).toMatch(/w-\d+/);
    expect(nameTh!.className).not.toMatch(/w-\d+/); // 名称不定宽，吃剩余
  });

  // 2026-11-04 人工测试反馈（第二批）：页标题与侧边栏菜单同源——租户维护
  it("页标题显示 租户维护，不再叫 租户管理", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    expect(screen.getByText("租户维护")).toBeTruthy();
    expect(screen.queryByText("租户管理")).toBeNull();
  });

  // 2026-11-04 第三批：界面去英文——字段标签 Code → 代码
  it("新建租户弹窗字段标签显示 代码，不显示 Code", async () => {
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    fireEvent.click(screen.getByText("新建租户"));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).toContain("代码");
    expect(dlg.textContent).not.toContain("Code");
  });

  // 2026-12-06 人裁：已选中复述副标题退役（localStorage 还原路径同样不出现）
  it("localStorage 还原选中后页面不再出现「已选中 … (acme)」复述", async () => {
    localStorage.setItem(
      "saas.selected.tenant",
      JSON.stringify({ id: SEED.tenants[0].id, name: SEED.tenants[0].name }),
    );
    renderWithProviders();
    await screen.findAllByTestId("tenant-row");
    expect(screen.queryByText("(acme)")).toBeNull();
    expect(screen.queryByText(/\(00000000\)/)).toBeNull();
  });
});
