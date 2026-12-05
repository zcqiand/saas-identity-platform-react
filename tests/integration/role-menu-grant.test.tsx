// M09.F02 — 角色菜单授权
// Phase 2 真化：直连真 nextjs :5101。种子锚：acme admin 角色的 sys_role_menu
// 授权 27 项（初始勾选数），跨 app 分组渲染全部 41 项种子菜单。
//
// 隔离纪律（T10-R1②，对齐 lab T8「TEST- 行承载、不碰种子行」）：写路径不再
// 改种子 admin 角色的授权集再回写——改为 beforeEach 用真 API 造 TEST- 前缀
// 临时角色（POST /api/v1/tenants/:tenantId/roles），并把 acme admin 的种子授
// 权集灌进临时角色（只写 TEST- 行），驱动授权页；afterEach 按前缀 DELETE 清
// 扫本租户全部 TEST- 角色（role 删除级联清 sys_role_menu，见 shared schema
// onDelete:"cascade"），全程零触碰种子行。
//
// 超时放宽说明（per-it / per-hook 显式放宽，非全局放宽）：本页一次渲染 = 6+
// 真实 HTTP 往返（tenant + clients + 4×client menus + grant），实测 5-8.5s；
// CI 冷机上端点首次编译也落在先跑的用例上（lab-react reportNameList 60s 同款
// 先例）。beforeEach 承担 roles POST/PUT 路由的冷编译，给 60s；写路径用例
// 另含 PUT 路由读回，给 60s。
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios from "axios";
import { TenantProvider, SelectionProvider } from "../state-helpers";
import { RoleMenuGrantPage } from "../../src/pages/RoleMenuGrantPage";
import {
  installRealChain,
  SEED,
  testToken,
  acmeRoleIdByCode,
  acmeAdminGrantCount,
  menusByAppCode,
} from "../helpers/real-chain";

// 终审 Important 修复钉面：保存成功/失败 toast 恰 1 次（正源 nextjs 的 saveMut
// 是纯 orval hook 无 onSuccess toast，save() 的 toast 是唯一一份）——react 手动
// mutation 的 onSuccess/onError toast 与 save() 自带 toast 曾叠成双份。
const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: toastError } }));

const TENANT_ID = SEED.tenants[0].id;
const APP_CODE = "lab-management";
const ROLES_PATH = `/api/v1/tenants/${TENANT_ID}/roles`;
const ROLE_CODE_PREFIX = "TEST-";

/** beforeEach 造的临时角色 id，本文件用例串行消费（vitest 文件内顺序执行）。 */
let testRoleId = "";

const authHeaders = (): Record<string, string> => ({
  Authorization: `Bearer ${testToken()}`,
});

const seedGrant = (): string[] => {
  const adminRoleId = acmeRoleIdByCode("admin");
  const grant = SEED.roleMenus.find((g) => g.roleId === adminRoleId);
  if (!grant) throw new Error("seeds 缺 acme admin 的 sys_role_menu 行——种子契约漂移");
  return [...grant.menuIds];
};

/** 真 API 造 TEST- 前缀临时角色（roleCode 带随机尾，避开唯一键与残留行）。 */
async function createTestRole(): Promise<string> {
  const res = await axios.post<{ id: string }>(
    ROLES_PATH,
    {
      clientId: APP_CODE,
      roleCode: `${ROLE_CODE_PREFIX}${Math.random().toString(36).slice(2, 10)}`,
      roleName: "P2 授权页临时角色",
    },
    { headers: authHeaders() },
  );
  if (!res.data?.id)
    throw new Error(`造 TEST- 角色失败：POST ${ROLES_PATH} 无 id（${res.status}）`);
  return res.data.id;
}

/** 按前缀清扫本租户全部 TEST- 角色（幂等；连上次失败遗留的一并清）。 */
async function purgeTestRoles(): Promise<void> {
  const res = await axios.get<{ items: Array<{ id: string; roleCode: string }> }>(ROLES_PATH, {
    headers: authHeaders(),
    params: { page: 0, pageSize: 100 },
  });
  for (const role of res.data.items) {
    if (role.roleCode.startsWith(ROLE_CODE_PREFIX)) {
      await axios.delete(`${ROLES_PATH}/${role.id}`, { headers: authHeaders() });
    }
  }
}

beforeEach(async () => {
  localStorage.clear();
  installRealChain();
  testRoleId = await createTestRole();
  // 把 acme admin 的种子授权集灌进临时角色（只写 TEST- 行）：授权页初始勾选
  // 数断言继续锚种子契约值（acmeAdminGrantCount），而状态承载不借种子角色
  await axios.put(
    `/api/v1/tenants/${TENANT_ID}/roles/${testRoleId}/menus`,
    { menuIds: seedGrant() },
    { headers: authHeaders(), params: { clientId: "" } },
  );
}, 60_000);

// TEST- 行清扫：失败不掩盖用例结果——TEST- 行只污染 scratch 库，globalSetup
// 下轮 TRUNCATE+重灌自愈
afterEach(async () => {
  try {
    await purgeTestRoles();
  } catch (e) {
    console.warn("[role-menu-grant] TEST- 角色清扫失败（下轮重灌自愈）", e);
  }
});

function renderGrant(qcOpt?: QueryClient) {
  const roleId = testRoleId;
  if (!roleId) throw new Error("fail-fast: TEST- 角色 id 缺失——beforeEach 造角失败？");
  const grantPath = `/api/v1/tenants/${TENANT_ID}/roles/${roleId}/menus`;
  const qc = qcOpt ?? new QueryClient();
  const utils = render(
    <QueryClientProvider client={qc}>
      <TenantProvider>
        <SelectionProvider>
          <MemoryRouter initialEntries={[`/tenants/${TENANT_ID}/roles/${roleId}/menus`]}>
            <Routes>
              <Route
                path="/tenants/:tenantId/roles/:roleId/menus"
                element={<RoleMenuGrantPage />}
              />
            </Routes>
          </MemoryRouter>
        </SelectionProvider>
      </TenantProvider>
    </QueryClientProvider>,
  );
  return { utils, grantPath, qc };
}

const saveBtn = () =>
  screen
    .getAllByRole("button")
    .find((b) => b.getAttribute("data-fn") === "M00.F04.I03") as HTMLElement;

describe("M09.F02 角色菜单授权", () => {
  // 镜像 nextjs 批 14：描述 = 角色 角色名（代码）；不出 UUID 前缀，不渲染租户段
  it("页头描述显示 角色名（roleCode），不出 roleId 与租户段", async () => {
    renderGrant();
    await screen.findByText("角色菜单授权");
    // 角色详情是异步取数——先等角色名渲染，再断言代码与无 roleId
    expect(await screen.findByText("P2 授权页临时角色")).toBeTruthy();
    expect(screen.getByText(/（TEST-/)).toBeTruthy();
    expect(screen.queryByText(new RegExp(testRoleId.slice(0, 8)))).toBeNull();
  }, 30_000);

  // 镜像 nextjs 批 19/20：页内应用下拉移除、摘要卡片删除；只显示当前应用（默认
  // lab-management）的菜单
  it("只显示当前应用的菜单，无授权摘要卡片", async () => {
    renderGrant();
    expect(screen.queryByTestId("role-grant-app-select")).toBeNull();
    const rows = await screen.findAllByTestId("menu-grant-row");
    expect(rows).toHaveLength(menusByAppCode("lab-management").length);
    expect(screen.queryByText("当前授权摘要")).toBeNull();
  }, 30_000);

  // 镜像 nextjs 批 15：菜单树形显示——父在前、子缩进（data-depth）
  it("菜单按树形渲染：顶级 depth 0，子菜单 depth 1 且排其父之后", async () => {
    renderGrant();
    const rows = await screen.findAllByTestId("menu-grant-row");
    expect(rows[0]!.getAttribute("data-depth")).toBe("0");
    const childIdx = rows.findIndex((r) => r.getAttribute("data-depth") === "1");
    expect(childIdx).toBeGreaterThan(0);
    // 子行必在某个 depth-0 行之后（其父行先渲染）
    let parentIdx = -1;
    for (let i = 0; i < childIdx; i++) {
      if (rows[i]!.getAttribute("data-depth") === "0") parentIdx = i;
    }
    expect(parentIdx).toBeGreaterThan(-1);
    expect(parentIdx).toBeLessThan(childIdx);
  }, 30_000);

  // 镜像 nextjs 批 20：头部应用切换器选中项即数据源——localStorage 预置 erp
  it("跟随头部应用切换器：选中 ERP 时显示 ERP 菜单", async () => {
    localStorage.setItem(
      "saas.selected.app",
      JSON.stringify({ id: "erp", name: "企业资源计划系统" }),
    );
    try {
      renderGrant();
      const rows = await screen.findAllByTestId("menu-grant-row");
      expect(rows).toHaveLength(menusByAppCode("erp").length);
      // erp 菜单不得混入 lab-management 的行（种子 lab 独有菜单抽锚）
      const labOnly = menusByAppCode("lab-management").find(
        (m) => !menusByAppCode("erp").some((e) => e.id === m.id),
      )!;
      expect(screen.queryByText(labOnly.title)).toBeNull();
    } finally {
      localStorage.clear();
    }
  }, 30_000);

  // 已授权勾选保持：checkbox 状态反映真授权集。种子 acme admin 授权 = lab 全部
  // 28 项、erp 0 项——「勾选+不勾」同屏在 lab 页面天然不存在，故本用例对 TEST-
  // 角色第二次 PUT 只授 1 项（仍只写 TEST- 行），再断言勾选/不勾各一。
  it("已授权菜单 checkbox 勾选，未授权菜单不勾", async () => {
    const labMenus = menusByAppCode("lab-management");
    const onlyGranted = labMenus[0]!;
    await axios.put(
      `/api/v1/tenants/${TENANT_ID}/roles/${testRoleId}/menus`,
      { menuIds: [onlyGranted.id] },
      { headers: authHeaders(), params: { clientId: "" } },
    );
    renderGrant();
    const rows = await screen.findAllByTestId("menu-grant-row");
    // CI 假红根修（2026-12-06）：findAllByTestId 只等 menusQ（菜单行渲染），checkbox
    // 勾选态来自 grantQ→useEffect 初始化——grant 在途时断言必假（run 47539099788
    // 712ms expected true got false 实锤；本地 grant 先落故 10/10 绿）。锚保存计数
    // =grant 集合大小的直接可观测量（同 test「保存按钮初始显示」的锚法），先等
    // grant 水合再断言 checkbox。
    await waitFor(() => {
      expect(saveBtn().textContent).toBe("保存 (1)");
    });
    const checkedRow = rows.find((r) => r.getAttribute("data-menu-id") === onlyGranted.id);
    const uncheckedRow = rows.find((r) => r.getAttribute("data-menu-id") === labMenus[1]!.id);
    expect(checkedRow).toBeTruthy();
    expect(uncheckedRow).toBeTruthy();
    expect((checkedRow!.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBe(
      true,
    );
    expect(
      (uncheckedRow!.querySelector('input[type="checkbox"]') as HTMLInputElement).checked,
    ).toBe(false);
  }, 30_000);

  it("清空按钮挂 data-fn=M00.F04.I04", async () => {
    renderGrant();
    await screen.findAllByTestId("menu-grant-row");
    const btn = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("data-fn") === "M00.F04.I04");
    expect(btn).toBeTruthy();
  }, 30_000);

  it("保存按钮初始显示预灌授权数「保存 (N)」（锚种子授权集规模）", async () => {
    renderGrant();
    await screen.findAllByTestId("menu-grant-row");
    await waitFor(() => {
      expect(saveBtn().textContent).toBe(`保存 (${acmeAdminGrantCount()})`);
    });
  }, 30_000);

  it("清空按钮把保存按钮数字归零", async () => {
    renderGrant();
    await screen.findAllByTestId("menu-grant-row");
    // CI 超时根修（2026-12-06）：grant 在途时点清空→granted=∅→grant 落地后
    // useEffect 无条件覆盖回 28 项→保存 (0) 永不出现→30s 超时（run 47539099788
    // 实锤；页面覆盖式初始化缺陷已人裁批修（bug 免人批），见下方（重）到达用例。
    // 先等 grant 水合（保存 (28)）再点清空，归零即稳定态。
    await waitFor(() => {
      expect(saveBtn().textContent).toBe(`保存 (${acmeAdminGrantCount()})`);
    });
    const clearBtn = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("data-fn") === "M00.F04.I04") as HTMLElement;
    fireEvent.click(clearBtn);
    await waitFor(() => {
      expect(saveBtn().textContent).toBe("保存 (0)");
    });
  }, 30_000);

  // 人裁 bug 修复（2026-12-06，人裁裁定：bug 修复免人批）：授权数据（重）到达
  // 不冲掉用户已做的清空/编辑——覆盖式 useEffect 初始化会在任何 data 引用变化时
  // 无条件回写 selection。setQueryData 模拟 refetch/迟到到达（确定性，不依赖时序；
  // CI run 47539099788 超时例即本缺陷的时序形态）。修复=dirty 守卫（nextjs 正源
  // 同批镜像）。
  it("grant 迟到到达不冲掉用户已做的清空（在途挂起复刻 CI 47539099788 机制）", async () => {
    // 门禁挂 request 拦截器：grant GET 挂起直到放行——确定性在途窗口（CI test 8
    // 超时例的真机制：清空在 grant 在途时发生，响应落地后覆盖式 effect 冲掉）。
    // 已水合后的二次 query 更新在本环境到不了组件（setQueryData/invalidate 实测），
    // 在途挂起→落地走的是初始水合同一条渲染路径，可复现。
    let releaseGrant!: () => void;
    const grantGate = new Promise<void>((r) => {
      releaseGrant = r;
    });
    const interceptor = axios.interceptors.request.use(async (config) => {
      if (config.method === "get" && (config.url ?? "").includes(`/roles/${testRoleId}/menus`)) {
        await grantGate;
      }
      return config;
    });
    try {
      const { qc } = renderGrant();
      await screen.findAllByTestId("menu-grant-row"); // menus 到、grant 仍挂起
      const clearBtn = screen
        .getAllByRole("button")
        .find((b) => b.getAttribute("data-fn") === "M00.F04.I04") as HTMLElement;
      fireEvent.click(clearBtn);
      await waitFor(() => {
        expect(saveBtn().textContent).toBe("保存 (0)");
      });
      releaseGrant(); // grant 迟到落地
      await waitFor(() => {
        expect(
          qc.getQueryState(["tenantRoleMenusListSysRoleMenus", TENANT_ID, testRoleId])?.status,
        ).toBe("success");
      });
      // 到达后直接断言（无 waitFor，判定即拍）：现覆盖式 effect 冲成 保存 (28)
      // （实测探针三连拍 28）——修复后保持 保存 (0)
      expect(saveBtn().textContent).toBe("保存 (0)");
    } finally {
      axios.interceptors.request.eject(interceptor);
    }
  }, 30_000);

  // 终审 Important：保存成功 toast 恰 1 次——正源 saveMut 纯 hook 无 onSuccess
  // toast，save() 是唯一 toast 面；双份=本批镜像时手动 mutation 残留旧 toast。
  it("保存成功后成功 toast 恰好弹一次「菜单授权已保存」", async () => {
    renderGrant();
    await screen.findAllByTestId("menu-grant-row");
    await waitFor(() => {
      expect(saveBtn().textContent).toBe(`保存 (${acmeAdminGrantCount()})`);
    });
    fireEvent.click(saveBtn());
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith("菜单授权已保存");
    });
    expect(toastSuccess.mock.calls.filter((c) => c[0] === "菜单授权已保存")).toHaveLength(1);
  }, 30_000);

  it("勾选未授权菜单后保存：真 PUT 落库（读回验证，TEST- 行承载）", async () => {
    // 目标：erp 下一个不在预灌授权集里的菜单——头部切换器选中 erp 后行即 erp 菜单
    const grant = seedGrant();
    const target = menusByAppCode("erp").find((m) => !grant.includes(m.id));
    expect(target).toBeTruthy();
    localStorage.setItem(
      "saas.selected.app",
      JSON.stringify({ id: "erp", name: "企业资源计划系统" }),
    );
    const { grantPath } = renderGrant();
    const rows = await screen.findAllByTestId("menu-grant-row");
    await waitFor(() => {
      expect(saveBtn().textContent).toBe(`保存 (${grant.length})`);
    });
    const row = rows.find((r) => r.getAttribute("data-menu-id") === target!.id)!;
    expect(row).toBeTruthy();
    fireEvent.click(row.querySelector('input[type="checkbox"]')!);
    await waitFor(() => {
      expect(saveBtn().textContent).toBe(`保存 (${grant.length + 1})`);
    });
    fireEvent.click(saveBtn());
    // 真 PUT 后读回：授权集含目标菜单（PUT 路由冷编译实测可达 20s+，轮询窗口给足）
    await waitFor(
      async () => {
        const res = await axios.get<{ menuIds: string[] }>(grantPath, {
          headers: authHeaders(),
          params: { clientId: "" },
        });
        expect(res.data.menuIds).toContain(target!.id);
        expect(res.data.menuIds.length).toBe(grant.length + 1);
      },
      { timeout: 45_000 },
    );
    localStorage.clear();
  }, 60_000);
});
