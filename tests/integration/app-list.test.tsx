// M04.F01 — 应用列表（平台级；apps 同时承载菜单 + OAuth client）
// Phase 2 真化：直连真 nextjs :5101，断言锚 saas-shared seeds/oauth_client.json
// （lab-management / erp / crm / saas-console 四应用）。
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppListPage } from "../../src/pages/AppListPage";
import { installRealChain, SEED } from "../helpers/real-chain";

beforeEach(() => {
  localStorage.clear();
  installRealChain();
});

function renderApp() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/admin/clients"]}>
        <Routes>
          <Route path="/admin/clients" element={<AppListPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("M04.F01 应用列表（平台级）", () => {
  // 2026-12-06 人裁（页面单标题收口第二批扩展）：卡片级「应用列表 (N)」复述
  // 标题退役——页头 h1 已是「应用维护」
  it("无卡片级复述标题：页面不出现「应用列表」文案", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    expect(screen.queryByText(/应用列表/), "卡片级复述标题应退役").toBeNull();
  });

  it("渲染 4 个应用行，新建按钮挂 data-fn=M04.F01.I02", async () => {
    renderApp();
    const rows = await screen.findAllByTestId("app-row");
    expect(rows.length).toBe(SEED.apps.length);
    const btn = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("data-fn") === "M04.F01.I02");
    expect(btn).toBeTruthy();
  });

  it("应用行挂 data-fn=M04.F02.I01 启用/停用按钮", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    const btns = screen
      .getAllByRole("button")
      .filter((b) => b.getAttribute("data-fn") === "M04.F02.I01");
    expect(btns.length).toBeGreaterThanOrEqual(1);
  });

  it("应用行挂 data-fn=M04.F01.I05 删除按钮（每个应用 1 个）", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    const btns = screen
      .getAllByRole("button")
      .filter((b) => b.getAttribute("data-fn") === "M04.F01.I05");
    expect(btns.length).toBe(SEED.apps.length);
  });

  it("应用行展示 clientId（2026-09-12 用户裁定：列表精简为 Code/ClientID、名称、状态、操作）", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    for (const app of SEED.apps) {
      expect(screen.getAllByText(new RegExp(`clientId: ${app.clientId}`)).length).toBe(1);
    }
  });

  it("展示种子四应用：lab-management / erp / crm / saas-console", async () => {
    renderApp();
    for (const app of SEED.apps) {
      expect(await screen.findByText(app.clientName)).toBeTruthy();
    }
  });

  // —— 以下镜像 nextjs tests/integration/client-list.test.tsx（批21/24 + 第三批）——

  // 2026-11-04 人工测试反馈（第二批）：页标题与侧边栏菜单同源——应用维护
  it("页标题显示 应用维护，不再叫 应用管理", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    expect(screen.getByText("应用维护")).toBeTruthy();
    expect(screen.queryByText("应用管理")).toBeNull();
  });

  // 2026-11-04 第三批：界面去英文——弹窗标签 客户端 ID/授权范围，不显示 Client ID/Scopes
  it("新建应用弹窗标签显示 客户端 ID/授权范围，不显示 Client ID/Scopes", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    fireEvent.click(screen.getByText("新建应用"));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).toContain("客户端 ID");
    expect(dlg.textContent).toContain("授权范围");
    expect(dlg.textContent).not.toContain("Client ID");
    expect(dlg.textContent).not.toContain("Scopes");
  });

  // 批 24 simplify：默认文案收敛后徽章两态 启用/停用。种子四应用全 active → 启用×4
  it("应用列表状态徽章显示 启用，不显示 活跃/已暂停", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    expect(screen.getAllByText("启用")).toHaveLength(SEED.apps.length);
    expect(screen.queryByText("活跃")).toBeNull();
    expect(screen.queryByText("已暂停")).toBeNull();
  });

  // 批 21：契约删字段（一方应用/图标/排序 幻影字段清理）
  it("新建应用弹窗无幻影字段：一方应用/图标/排序 不出现", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    fireEvent.click(screen.getByText("新建应用"));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).not.toContain("一方应用");
    expect(dlg.textContent).not.toContain("图标");
    expect(dlg.textContent).not.toContain("排序");
    expect(dlg.textContent).toContain("客户端 ID");
    expect(dlg.textContent).toContain("状态");
  });

  it("编辑应用弹窗无幻影字段：一方应用/图标/排序 不出现", async () => {
    renderApp();
    await screen.findAllByTestId("app-row");
    const editBtn = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("data-fn") === "M04.F01.I04");
    expect(editBtn).toBeTruthy();
    fireEvent.click(editBtn!);
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).not.toContain("一方应用");
    expect(dlg.textContent).not.toContain("图标");
    expect(dlg.textContent).not.toContain("排序");
  });
});
