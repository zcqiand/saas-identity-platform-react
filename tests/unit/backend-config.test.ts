// 后端注册表七栈扩容测试（2026-12-07 人裁批，镜像 lab-react 3f3c9fe 判据同源；
// saas-angular 9a7b71d 首落正典移植）。入列判据=CT TARGETS 全契约管理后端 +
// prod 域名探活（/api/v1/admin/tenants 无凭据 401 + CORS 回显，2026-12-07 实测
// 七 saas 域名全过；laravel ACAO=* 在 Bearer 无凭据模式合法）。pure functions，
// 无渲染依赖。
import { describe, it, expect, vi, afterEach } from "vitest";
import {
  BACKENDS,
  DEFAULT_BACKEND_KEY,
  SELECTABLE_BACKENDS,
  getApiBaseUrl,
  getSelectedBackend,
  resolveSelectedBackendUrl,
  setSelectedBackend,
} from "../../src/api/backend-config";

const EXPECTED_KEYS = [
  "nextjs",
  "aspnetcore",
  "springboot",
  "rails",
  "fastapi",
  "laravel",
  "go",
] as const;

const EXPECTED_DEV_PORTS: Record<(typeof EXPECTED_KEYS)[number], string> = {
  nextjs: "5101",
  aspnetcore: "5104",
  springboot: "5105",
  rails: "5106",
  fastapi: "5107",
  laravel: "5110",
  go: "5111",
};

describe("backend-config 七栈注册表（2026-12-07 扩容）", () => {
  it("注册表恰为七栈，顺序与家族端口表一致", () => {
    expect(BACKENDS.map((b) => b.key)).toEqual([...EXPECTED_KEYS]);
  });

  it("dev 端口表 = multi-repo-family §6 SSOT", () => {
    for (const b of BACKENDS) {
      expect(b.baseUrl).toBe(`http://localhost:${EXPECTED_DEV_PORTS[b.key]}`);
    }
  });

  it("prod 表 = saas-<stack>.xiangru.uk 家族域名", () => {
    for (const b of BACKENDS) {
      expect(b.prodBaseUrl).toBe(`https://saas-${b.key}.xiangru.uk`);
    }
  });

  it("切换器可见项（测试环境=dev 档）暴露全部七栈", () => {
    expect(SELECTABLE_BACKENDS.map((b) => b.key)).toEqual([...EXPECTED_KEYS]);
  });

  it("resolveSelectedBackendUrl dev 档回落 localhost 表", () => {
    expect(resolveSelectedBackendUrl("rails")).toBe("http://localhost:5106");
    expect(resolveSelectedBackendUrl("go")).toBe("http://localhost:5111");
    expect(resolveSelectedBackendUrl("laravel")).toBe("http://localhost:5110");
    expect(resolveSelectedBackendUrl("fastapi")).toBe("http://localhost:5107");
  });
});

// 1.C-4（2026-12-09 人裁）：真默认 nextjs——浏览器未选/无效 key 归一，SSR 仍 ""
// 本仓 vitest 全仓 jsdom（window/localStorage 恒在）；SSR 档用 stubGlobal 双删模拟
//（镜像 saas-nextjs 同款；afterEach 先 unstub，setup.ts 的全局 afterEach 才能看到真 localStorage）
describe("1.C-4 真默认 nextjs 归一", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem("saas.api.backend");
  });

  it("DEFAULT_BACKEND_KEY = nextjs（真默认，非 env 默认项）", () => {
    expect(DEFAULT_BACKEND_KEY).toBe("nextjs");
  });

  it('浏览器未选择 → 归一 nextjs；SSR（无 window/localStorage）→ ""（env 语义不归一）', () => {
    expect(getSelectedBackend()).toBe("nextjs");
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("localStorage", undefined);
    expect(getSelectedBackend()).toBe("");
  });

  it("无效 key（含跨构建遗留）归一到 nextjs", () => {
    localStorage.setItem("saas.api.backend", "legacy-nginx");
    expect(getSelectedBackend()).toBe("nextjs");
  });

  it("显式选择 rails 仍被尊重", () => {
    setSelectedBackend("rails");
    expect(getSelectedBackend()).toBe("rails");
    expect(getApiBaseUrl()).toBe("http://localhost:5106");
  });
});
