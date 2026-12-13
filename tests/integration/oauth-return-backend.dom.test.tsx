// OAuth 回跳接线钉——LoginPage 四处回跳构造统一走 buildSsoReturnUrl，
// 切换器选择以 ?backend=<key> 随跳传给 RP（2026-12-13 人裁 1.C-5 镜像波）。
//
// 接线断言走 RFC 6749 §4.1.2 已登录自动回跳路径（useEffect 2）：mount 即
// window.location.href 赋值，零网络依赖——不碰真链/authorize，只钉 URL 构造面。
// href Proxy 手法镜像 login.test.tsx interceptLocationHref（lab-react 同款）。
// 切换器面不挂功能 ID（1.A⑯ 人裁先例：dev 诊断工具）；测试标题不带功能 ID 字面。
import { describe, expect, it, afterEach, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TenantProvider } from "../state-helpers";
import { LoginPage } from "../../src/pages/LoginPage";

// mock toast（LoginPage 自挂 <Toaster/>，接线测试用不到但组件 import 链上有）
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
  Toaster: () => null,
}));

const OAUTH_URL =
  "/login?client_id=saas-console&code=auth-code-1&redirect_uri=https%3A%2F%2Flab-react.xiangru.uk%2Flogin&state=xyz";

// jsdom window.location.href 只读 — Proxy 拦截赋值（login.test.tsx 同款手法）。
function interceptLocationHref(): { assigned: () => string; restore: () => void } {
  const original = window.location;
  let assignedHref = "";
  Object.defineProperty(window, "location", {
    configurable: true,
    get() {
      return new Proxy(original, {
        set(target, prop, value) {
          if (prop === "href") {
            assignedHref = String(value);
            return true;
          }
          return Reflect.set(target, prop, value);
        },
      });
    },
  });
  return {
    assigned: () => assignedHref,
    restore: () =>
      Object.defineProperty(window, "location", {
        configurable: true,
        value: original,
      }),
  };
}

function renderLogin(url: string) {
  window.history.replaceState({}, "", url);
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <TenantProvider>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </TenantProvider>
    </QueryClientProvider>,
  );
}

let loc: ReturnType<typeof interceptLocationHref>;

beforeEach(() => {
  localStorage.clear();
  loc = interceptLocationHref();
});

afterEach(() => {
  loc.restore();
});

describe("OAuth 回跳带 backend 参数（发送端接线）", () => {
  it("code 回跳路径：assigned href 含 code/state 且未选择时带 backend=nextjs", async () => {
    renderLogin(OAUTH_URL);
    // 已登录自动回跳（useEffect 2）mount 即赋值，无需登录
    await waitFor(
      () => {
        expect(loc.assigned()).toContain("lab-react.xiangru.uk/login?code=auth-code-1");
      },
      { timeout: 10_000 },
    );
    const url = new URL(loc.assigned());
    expect(url.searchParams.get("state")).toBe("xyz");
    expect(url.searchParams.get("backend")).toBe("nextjs");
  });

  it("切换器选 aspnetcore → assigned href 带 backend=aspnetcore", async () => {
    localStorage.setItem("saas.api.backend", "aspnetcore");
    renderLogin(OAUTH_URL);
    await waitFor(
      () => {
        expect(loc.assigned()).toContain("lab-react.xiangru.uk/login");
      },
      { timeout: 10_000 },
    );
    const url = new URL(loc.assigned());
    expect(url.searchParams.get("backend")).toBe("aspnetcore");
    expect(url.searchParams.get("code")).toBe("auth-code-1");
    // 渲染 sanity：登录表单在（本路径不触发提交/网络）
    expect(screen.getByLabelText(/用户名/)).toBeTruthy();
  });
});
