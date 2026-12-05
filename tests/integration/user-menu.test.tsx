// UserMenu — 顶部栏用户菜单（2026-11-04 人工测试反馈：图标+用户名，登出收进下拉菜单）
// 镜像 nextjs tests/integration/user-menu.test.tsx（真链路化：无 API mock——会话态
// 直写 localStorage 契约 key，AppShell 挂真 whoami/TenantSwitcher/AppSwitcher 走 :5101）。
// 用户名源 = 登录会话（TenantProvider user.username，登录响应权威携带）。
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TenantProvider, SelectionProvider } from "../state-helpers";
import { AppShell } from "../../src/components/app/app-shell";
import { installRealChain } from "../helpers/real-chain";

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

describe("UserMenu 顶部栏用户菜单", () => {
  it("头部渲染用户菜单触发器（图标+会话用户名），不再有独立登出按钮", async () => {
    renderShell();
    const trigger = await screen.findByTestId("user-menu-trigger");
    expect(trigger.textContent).toContain("alice");
    expect(trigger.textContent).not.toContain("未登录");
    expect(screen.queryByTestId("logout-btn")).toBeNull();
  });

  // Radix DropdownMenu：pointerDown 手势开菜单（tenant-switch.test 同款），内容挂 portal
  it("点开下拉含登出项（登出功能收进菜单，data-fn=M01.F04.I06 随迁）", async () => {
    renderShell();
    const trigger = await screen.findByTestId("user-menu-trigger");
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
    const logout = await screen.findByTestId("user-menu-logout");
    expect(logout).toHaveAttribute("data-fn", "M01.F04.I06");
  });

  // 样式面：触发器 chip 化——与租户 chip 同款 outline（2026-11-18 用户截图裁定，
  // lab nextjs app-shell 同批同改）。
  it("用户菜单触发器 chip 化：outline（背景+边框），不再裸 ghost 文本", async () => {
    renderShell();
    const trigger = await screen.findByTestId("user-menu-trigger");
    await waitFor(() => {
      expect(trigger.className).toContain("border");
      expect(trigger.className).toContain("bg-background");
    });
  });
});
