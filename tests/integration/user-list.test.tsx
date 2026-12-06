// 成员管理页真链路测试（tenant-scoped 用户列表七项收口）。
// 基建照抄 tests/integration/role-list.test.tsx：installRealChain + SEED + MemoryRouter。
// 断言锚 saas-shared seeds（tenant1 = tenants[0] 共 3 名成员：alice/bob active、
// carol invited——seeds/tenant_member.json c...001~003；禁止硬编码易变业务值）。
// it() 标题不带功能 ID 字面（fnReporter 泄漏禁令）；UI 锚由页面 data-fn 属性承载。
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UserListPage } from "../../src/pages/UserListPage";
import { installRealChain, SEED } from "../helpers/real-chain";

beforeEach(() => {
  localStorage.clear();
  installRealChain();
});

function mount() {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/tenants/${SEED.tenants[0].id}/members`]}>
        <Routes>
          <Route path="/tenants/:tenantId/members" element={<UserListPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("成员管理页（tenant-scoped 用户列表）", () => {
  it("渲染种子成员行：alice / bob 在列", async () => {
    mount();
    const rows = await screen.findAllByTestId("user-row");
    const text = rows.map((r) => r.textContent).join("|");
    expect(text).toContain("alice");
    expect(text).toContain("bob");
  });

  it("状态过滤 invited：只剩种子里的已邀请成员行", async () => {
    mount();
    await screen.findAllByTestId("user-row");
    fireEvent.change(screen.getByLabelText("状态过滤"), { target: { value: "invited" } });
    // 种子：tenant1 的 invited 成员恰 1 行（c...003 → user b...003 carol = SEED.users[2]）
    const invitedRows = await screen.findAllByTestId("user-row");
    expect(invitedRows.length).toBe(1);
    expect(invitedRows[0].textContent).toContain(SEED.users[2].username);
  });

  it("每页 2 条分页：翻到第 2 页页码指示更新", async () => {
    mount();
    await screen.findAllByTestId("user-row");
    fireEvent.change(screen.getByLabelText("每页"), { target: { value: "2" } });
    expect((await screen.findAllByTestId("user-row")).length).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "下一页" }));
    expect(screen.getByTestId("user-page-indicator").textContent).toContain("第 2 页");
  });

  it("行内详情弹层：展示邮箱与角色码完整信息", async () => {
    mount();
    const aliceRow = (await screen.findAllByTestId("user-row")).find((r) =>
      r.textContent?.includes("alice"),
    )!;
    fireEvent.click(within(aliceRow).getByRole("button", { name: "详情" }));
    const dlg = await screen.findByTestId("member-detail-dialog");
    // 种子：alice roleIds=[a...001] → rolesQ 映射出 roleCode admin
    await within(dlg).findByText(/admin/);
    expect(dlg.textContent).toContain("alice");
    expect(dlg.textContent).toContain("alice@acme.io");
  });

  // 批 18（2026-11-05 人裁，REQ-2026-038）：添加成员改搜索选人（不创建用户）——
  // 替代原「创建成员并勾选 admin 角色」用例（创建表单含初始密码/用户名，随本批退役）。
  // 弹窗无表单字段、搜索框 placeholder、无 password/username 输入面。
  it("添加成员弹窗为搜索选人：有搜索框，无密码/用户名表单字段", async () => {
    mount();
    await screen.findAllByTestId("user-row");
    fireEvent.click(screen.getByRole("button", { name: "添加成员" }));
    await screen.findByTestId("member-search-input");
    expect(screen.queryByLabelText(/^初始密码/)).toBeNull();
    expect(screen.queryByLabelText(/^用户名/)).toBeNull();
    expect(screen.getByTestId("member-search-input").getAttribute("placeholder")).toBe(
      "输入用户名或邮箱搜索",
    );
  });

  // 种子锚：dave 是平台 sys_user（seeds/sys_user.json）但不在 tenant1 成员列表
  // —— 搜索命中且可选；确认后真 POST /members（批 16 重建即复用语义）→ 行出现。
  it("搜索选人直建：搜索 dave 选中确认后新行出现", async () => {
    mount();
    await screen.findAllByTestId("user-row");
    fireEvent.click(screen.getByRole("button", { name: "添加成员" }));
    const input = await screen.findByTestId("member-search-input");
    fireEvent.change(input, { target: { value: "dave" } });
    const opt = await screen.findByTestId(
      `member-search-option[${SEED.users.find((u) => u.username === "dave")!.id}]`,
    );
    expect((opt as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(opt);
    fireEvent.click(screen.getByTestId("member-pick-confirm"));
    // 确认 → 真 POST /members（批 16 重建即复用）→ invalidate → refetch 异步出新行
    await waitFor(() => {
      expect(screen.getByText("dave").closest("[data-testid='user-row']")).toBeTruthy();
    });
  });

  // 已在租户判定：alice 在 tenant1 成员列表 → 候选置灰 + 「已在租户中」标注
  it("候选已在租户的置灰标「已在租户中」", async () => {
    mount();
    await screen.findAllByTestId("user-row");
    fireEvent.click(screen.getByRole("button", { name: "添加成员" }));
    const opt = (await screen.findByTestId(
      `member-search-option[${SEED.users.find((u) => u.username === "alice")!.id}]`,
    )) as HTMLButtonElement;
    expect(opt.disabled).toBe(true);
    expect(opt.textContent).toContain("已在租户中");
  });

  // 2026-12-06 人裁（页面单标题收口第二批）：卡片级「租户成员列表 (共 N 人)」
  // 复述标题退役——页头 h1 已是「租户成员」
  it("页头为租户成员、无卡片级复述标题、行按钮为移除成员", async () => {
    mount();
    await screen.findAllByTestId("user-row");
    expect(screen.queryByTestId("user-total"), "卡片级复述标题应退役").toBeNull();
    expect(screen.queryByText("租户成员列表")).toBeNull();
    expect(screen.queryByText("用户管理")).toBeNull();
    expect(screen.getAllByRole("button", { name: "移除成员" }).length).toBeGreaterThanOrEqual(1);
  });

  // 2026-11-04 人工测试反馈（批 11）：分配角色弹窗选项只显示角色名称，不含 roleCode
  it("分配角色弹窗选项只显示角色名称，不含 roleCode", async () => {
    mount();
    const aliceRow = (await screen.findAllByTestId("user-row")).find((r) =>
      r.textContent?.includes("alice"),
    )!;
    fireEvent.click(within(aliceRow).getByRole("button", { name: "分配角色" }));
    const dlg = await screen.findByRole("dialog");
    const acmeRoles = SEED.roles.filter((r) => r.roleCode);
    // 种子角色名全量出现；roleCode 字面不再出现在选项里（roleCode span 已拆）
    for (const r of acmeRoles) {
      expect(dlg.textContent).toContain(r.roleName);
      expect(dlg.textContent).not.toContain(r.roleCode);
    }
  });

  // 2026-11-04 人工测试反馈（批 13）：成员状态只呈现 启用/停用——
  // 存量 invited（carol）徽章也只显示 停用，不再出现「已邀请」「暂停」字样
  it("成员状态只有 启用/停用：invited 存量显示 停用", async () => {
    mount();
    const rows = await screen.findAllByTestId("user-row");
    // 断言收进表格容器：状态过滤下拉（react 独有检索面）保留四态 option 不在断言面
    const table = rows[0].closest("[data-testid='user-row']")!.parentElement!;
    expect(within(table).queryByText("已邀请")).toBeNull();
    expect(within(table).queryByText("暂停")).toBeNull();
    // carol(invited) 徽章两态折叠显示 停用；alice/bob 行徽章显示 启用
    const carolRow = rows.find((r) => r.textContent?.includes("carol"))!;
    expect(within(carolRow).getByText("停用")).toBeTruthy();
    const aliceRow = rows.find((r) => r.textContent?.includes("alice"))!;
    expect(within(aliceRow).getByText("启用")).toBeTruthy();
  });

  // 退役注记：「邀请成员：邀请后新行出现」用例随 nextjs 邀请链退役同批退役
  // （2026-11-04 人裁；红证据=本用例对已删 invitations 路由 405，2026-12-03 gate L4）。
  // 替代路径=创建成员弹窗（上例覆盖）；shared tsp invitations op 退役挂账另批。

  it("编辑成员：可改邮箱与手机号，弹窗无状态字段", async () => {
    mount();
    const row7 = (await screen.findAllByTestId("user-row")).find((r) =>
      r.textContent?.includes("alice"),
    )!;
    fireEvent.click(within(row7).getByRole("button", { name: "编辑" }));
    expect(screen.getByLabelText(/^邮箱/)).toHaveValue("alice@acme.io");
    expect(screen.queryByLabelText("状态")).toBeNull(); // 状态已从编辑弹窗移除（精确匹配不误中「状态过滤」）
    fireEvent.change(screen.getByLabelText(/^手机号/), { target: { value: "13800000000" } });
    fireEvent.change(screen.getByLabelText(/^邮箱/), { target: { value: "alice2@acme.io" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    await screen.findByText("alice2@acme.io");
  });

  // 批 13 两态收敛：行内停用落 disabled（不再落 suspended=暂停），徽章显示 停用
  it("行内停用经确认后：状态徽标翻转为停用", async () => {
    mount();
    const bobRow = (await screen.findAllByTestId("user-row")).find((r) =>
      r.textContent?.includes("bob"),
    )!;
    fireEvent.click(within(bobRow).getByRole("button", { name: "停用" }));
    fireEvent.click(screen.getByRole("button", { name: "确认" }));
    const refreshed = (await screen.findAllByTestId("user-row")).find((r) =>
      r.textContent?.includes("bob"),
    )!;
    await within(refreshed).findByText(/停用/);
  });

  // 镜像 nextjs e4ff544（2026-12-06 人裁）：页面单标题——租户上下文复述副标题退役
  it("页面单标题：不渲染「X 的所有成员」副标题", async () => {
    mount();
    await screen.findAllByTestId("user-row");
    expect(screen.queryByText(/的所有成员/)).toBeNull();
  });
});
