// AppSwitcher — 顶部栏应用下拉（2026-11-04 人工测试反馈：租户切换器右侧加应用下拉框）
// 镜像 nextjs tests/integration/app-switch.test.tsx（真链路化：数据源真
// /api/v1/admin/clients——SEED.apps 种子 4 应用，与 nextjs mock 的 4 项同数同源）。
// 选中态落 SelectionContext.selectedApp（localStorage saas.selected.app 持久化）。
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TenantProvider, SelectionProvider } from "../state-helpers";
import { AppShell } from "../../src/components/app/app-shell";
import { installRealChain, SEED } from "../helpers/real-chain";

beforeEach(() => {
  localStorage.clear();
  installRealChain();
});

function renderShell() {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <TenantProvider>
        <SelectionProvider>
          <MemoryRouter initialEntries={["/tenants"]}>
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

describe("AppSwitcher 顶部栏应用下拉", () => {
  it("头部渲染应用切换器，位于租户切换器之后", async () => {
    renderShell();
    await waitFor(
      () => {
        expect(screen.getByTestId("tenant-switcher")).toBeTruthy();
        expect(screen.getByTestId("app-switcher")).toBeTruthy();
      },
      { timeout: 30_000 },
    );
    const tenant = screen.getByTestId("tenant-switcher");
    const app = screen.getByTestId("app-switcher");
    // 兄弟顺序：租户在前，应用在后（compareDocumentPosition：app 在 tenant 之后）
    expect(tenant.compareDocumentPosition(app) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("点开列出平台应用（种子 4 个），点选后触发文案切到该应用名", async () => {
    renderShell();
    const trigger = await screen.findByTestId("app-switcher", {}, { timeout: 30_000 });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
    const options = await screen.findAllByTestId("app-option");
    expect(options.length).toBe(SEED.apps.length);
    const firstName = options[0]!.querySelector('[data-testid="app-option-name"]')!.textContent!;
    fireEvent.click(options[0]!);
    await waitFor(() => {
      expect(trigger.textContent).toContain(firstName);
    });
  });

  // 2026-11-04 人工测试反馈（第三批）：下拉项只显示名称，不显示代码
  it("应用下拉项只显示名称，不显示 clientId 代码", async () => {
    renderShell();
    const trigger = await screen.findByTestId("app-switcher", {}, { timeout: 30_000 });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
    const options = await screen.findAllByTestId("app-option");
    for (const opt of options) {
      const name = opt.querySelector('[data-testid="app-option-name"]')!.textContent!;
      expect(opt.textContent!.trim()).toBe(name);
    }
  });

  it("点选后 selectedApp 落 localStorage（saas.selected.app）", async () => {
    renderShell();
    const trigger = await screen.findByTestId("app-switcher", {}, { timeout: 30_000 });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
    const options = await screen.findAllByTestId("app-option");
    fireEvent.click(options[1]!);
    await waitFor(() => {
      const raw = localStorage.getItem("saas.selected.app");
      expect(raw).toBeTruthy();
      const sel = JSON.parse(raw!) as { id: string; name: string };
      expect(sel.id.length).toBeGreaterThan(0);
    });
  });
});
