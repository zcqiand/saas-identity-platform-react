# CHANGELOG — saas-identity-platform-react

格式参照 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

历史版本（tag 底账，明细见 git log；本表自 2026-12-17 起记）：

- `v0.3.53-20261217`（2026-12-17）— fix(sso): OAuth 跳板已登录自动 authorize 死循环根修（fire-once 守卫 + 401 清死会话）

## [Unreleased]

- fix(sso): **OAuth 跳板已登录自动 authorize 死循环根修（2026-12-17 prod 事故，
  2692+ authorize xhr 风暴）**——已登录用户带 `?redirect_uri=&state=&client_id=`
  落登录页，会话 token 过期（TTL 3600s）→ authorize 401；双重缺陷拼成风暴：
  ①useEffect 3 依赖 `authorizeMut`（每 render 新对象）+ mutation 状态变化本身
  触发 re-render → effect 无限重跑；②401 拦截器对 auth-flow+/login 面故意不清
  会话（防登录中误踢）→ 死会话永不清 → 风暴无自愈出口。修：fire-once 守卫
  （`autoAuthorizeFiredRef`，每 mount 至多发一次）+ 401 时 `clearStaleSession()`
  （从 http-client `handleUnauthorized` 提取导出，清 `saas.*` 保留
  `saas.api.backend`，不清导航）——用户拿到干净表单重登即愈。TDD：2 回归锁
  （authorize 401 只发一次 / 401 清死会话）红证 L4 在册。后端无恙实锤：新
  token 打 saasp-springboot authorize 200 出 code。兄弟仓判定：nextjs 基准无此
  effect（零改动）；vue onMounted 单发无风暴（零改动，401 死会话表现=停留
  登录页可手动重登，不成风暴）。

- feat(1.C-5 OAuth 回跳 backend 参数发送端·2026-12-13 人裁，正典镜像 saasp
  buildSsoReturnUrl)：登录页四处 OAuth 回跳构造（auto-return useEffect / 已登录
  跳板 authorize / onSubmit oauthReturn / onSubmit 跳板）统一收口
  `src/lib/sso-return-url.ts` `buildSsoReturnUrl(redirectUri, code, state)`——
  切换器选择随回跳以 `?backend=<key>` 传给 RP（lab 侧接收端在 state 校验通过后
  落地自家选择）。`getSelectedBackend()` 调用时实时读（客户端恒有值真默认 nextjs
  归一；SSR 返 "" 省略键）。TDD：`tests/integration/sso-return-url.test.ts` 3 例 +
  `tests/integration/oauth-return-backend.dom.test.tsx` 2 例（auto-return 路径
  零网络接线钉，href Proxy 手法镜像 login.test.tsx；红证 L4 在册）。
  兄弟仓同步清单：saas-vue / saas-angular（发送端同形回放）；lab-react /
  lab-vue / lab-angular（接收端落地回放，键名 lab.backend.override）。正典=saasp。
- refactor(1.C-4 切换器登录页收口·2026-12-09 人裁，镜像正典 saasp 1.A⑯ acb0443)：
  - **nextjs 即真默认**：`backend-config.ts` 增 `DEFAULT_BACKEND_KEY = "nextjs"`，
    `getSelectedBackend()` 未选/无效 key（含跨构建遗留）浏览器档归一 nextjs，
    SSR 档仍返 ""（env 同源语义不归一）；「env 默认（部署配置）」下拉项退役
  - **切换器只放登录界面**：`app-shell.tsx` footerExtras 挂载与 import 整撤
    （内页授权面不露切换器）；登录页挂载不动
  - 下拉加宽 `w-56` → `w-80`（七栈长 URL 不折行）
  - TDD：`tests/unit/backend-config.test.ts` 增「1.C-4 真默认 nextjs 归一」4 例
    （jsdom 全仓档：SSR 用 `vi.stubGlobal` 双删 window/localStorage 模拟）；
    `tests/integration/login.test.tsx` 2 条旧 env-默认契约测试翻转 + 增
    app-shell/login 源文件挂载面断言合并例（红证两轮在册：L3 缺导出红 →
    旧断言 L4 红 → 实现转绿）
  - ARCHITECTURE.md 随批重制（2026-12-09 用户令：自动重制非清理）——切换器段
    更新为七栈+真默认 nextjs+仅登录页挂载
  - 兄弟仓同步清单：saas-vue / saas-angular / lab-react / lab-vue / lab-angular
    （1.C-4 同批回放随推）；正典=saasp acb0443
- refactor(计数卡第三批·2026-12-08 人裁)：AdminUsersListPage「用户列表 (N)」与
  MenuTreePage「菜单树 (N 项)」卡片级复述计数退役——页头 h1 已承载单标题，
  计数与列表本体冗余（AppListPage 第四处同款先例）。
  兄弟仓同步清单：saas-vue / saas-angular（同批回放随推）。
- refactor(contract): 2026-12-08 人裁①③批回放（shared 0aa9bf7，orval 重放 marker 同步）：
  - 生成面：`TenantMembersInviteTenantUser*` 客户端与 `TenantMembersInviteTenantUserBody` /
    `TenantMember` / `TenantMemberView` 模型删除；`AuthorizeCodeRequest.scope` 改必填
    （@minLength 1）。页面无邀请 UI，纯生成面收口
  - 手写面：`endpoints.schemas.ts` barrel 删三失效 re-export；`lib/oauth-flow.ts`
    `oauthAuthorize` scope 参数改必填（人裁③ 同形），live 集成测试 5 调用点补
    `scope: "lab.read"`（CT 正典值）
  - 树镜像 I06/I07 废弃提案预置（approved=false，待人 --approve）
  - 兄弟仓同步清单：nextjs d24edf4 / flutter 8fbc684 / vue（同批回放随推）
- feat(api): **后端切换器三→七栈扩容（2026-12-07 人裁批：本仓 3f3c9fe 正典语义回修本仓——
  saas 侧首落=saas-angular 9a7b71d）**——`BACKENDS` 注册表 +rails/:5106 +fastapi/:5107
  +laravel/:5110 +go/:5111，prod 域名表 `saas-<stack>.xiangru.uk`；`SELECTABLE_BACKENDS`/
  `resolveBaseUrl`/`getApiBaseUrl` 消费面语义零改动（三字段 const 形状本仓原生，扩表即可）。
  入列判据=CT TARGETS 全契约管理后端 + prod 域名探活（2026-12-07 实测七 saas 域名全过）；
  不入列挂账：ktor（X09 槽契约缺面）、django（未进 deploy 链）。Dockerfile 无涉
  （prod 表=常量非 VITE 烘焙键，坑 A.4 免疫形状）。TDD：tests/unit/backend-config.test.ts
  5 例（L4 红证 23:01 五断言全 red 在册 → 七栈表落盘 → 全量门 L0-L5 exit 0）。
  兄弟仓同步清单：saas-vue（三→七栈 mirror，另批）；lab-react/lab-vue/lab-angular/
  saas-angular 已落（3f3c9fe/644f02d/a300a14/9a7b71d）。

- refactor(页面单标题收口第二批·扩展 2026-12-06 人裁三连)：
  ① AppListPage「应用列表 (N)」CardTitle 撤除（第四处，页头 应用维护）——
  CardHeader 整块退役，import 收窄 Card/CardContent；
  ② TenantListPage 双标题退役——PageHeader description（管理 SaaS 平台上的
  所有租户账号 + ·已选中 ACME Corp(acme)）与「租户列表 (N)」CardTitle 整撤，
  selectedKey 兜底链随之退役（选中态由行高亮承载）；
  ③ 顶栏 whoami 邮箱徽标退役（与 UserMenu 身份展示重复）——app-shell
  whoamiQ/whoami/useMeWhoami 整链摘除，邮箱身份只由 UserMenu 承载。
  顺手根修：面包屑 Link `hover:s late-900` 断类（空格劈成两个无效 tailwind
  类，HEAD 既有）→ `hover:text-slate-900`（vue 正本同位同款）。
  钉面：app-list「无卡片级复述标题」/ tenant-list「无复述副标题与卡片级标题」
  与两条 (acme) 复述翻转 / sidebar-active「顶栏 whoami 徽标退役」（/me 本地桩
  与 act 冲刷两态确定性——真链路直断会踩「断言跑在解析前」假绿，/me 精确匹配
  放行 /me/tenants）。
  红先：L4 红证 2026-12-06T14:45 5 failed | 25 passed 实录（phase lock 红进
  绿出正门）；修复后三文件 30/30 绿，全量门 L0-L5 exit 0。
  测试指纹两枚在册：`findByTestId` 多行命中走 getBy 语义无限重试 30s 超时
  （findAllBy 配对）；桩 `includes("/api/v1/me")` 误吞 /me/tenants 致
  memberships.find is not a function（精确 `\/me(\?|$)`）。
  angular fed4dfe 同批已推；vue 同款卡 M01.F01.I01 树退回人批（提案
  .state/tree-change.json 已落，--approve 待人）；nextjs 接续本批。

- refactor(卡片级复述标题退役 2026-12-06 人裁，页面单标题收口第二批)：
  UserListPage「租户成员列表 (共 N 人)」(data-testid=user-total) /
  RoleListPage「角色列表 (N)」/ TenantApplicationsListPage「租户应用列表 (N)」
  三页 CardTitle 撤除——页头 h1 已承载标题，卡片级复述是第二标题（angular 2a2e077
  同批镜像）。RoleList/TenantApplications 两页 CardHeader 整块退役
  （CardHeader/CardTitle import 随之清理）；UserListPage 保留 CardHeader
  （承载筛选工具行）。钉面翻转：user-list 断言 user-total 为 null + 不含
  租户成员列表；ta 断言不含 租户应用列表（旧名双禁保留）；role-list 新增
  「无卡片级复述标题」钉面。红先：L4 红证 2026-12-06T14:15
  3 failed | 22 passed 实录（phase lock 红进绿出正门）；修复后三文件 25/25 绿，
  全量门 L0-L5 exit 0。**AppListPage「应用列表 (N)」（页头 应用维护）同款第四处
  不在本批 scope**——同步清单报人裁。nextjs 同款镜像接续本批。
- refactor(页面单标题 2026-12-06 人裁镜像)：租户上下文复述副标题退役——
  RoleListPage/UserListPage/TenantApplicationsListPage 三页 PageHeader
  `description=\`${tenantLabel} 的…\``（角色矩阵/所有成员/应用订阅）整行撤除，
  tenantQ→tenant→tenantLabel 取名链与 useAdminTenantsGetTenant import 随之整链退役
  （顶栏租户切换器已承载该信息）。范围裁定与 nextjs 正源同：职责说明类
  （tenants 页·已选中）与实体上下文类（确认弹窗 description、授权页角色名）保留。
  红先：三 spec 各加「页面单标题」钉面（L4 红证 2026-12-06T12:33 3 failed 实录，
  phase lock 红进绿出）；修复后 24/24 绿，全量门 L0-L5 exit 0。
  正源 nextjs e4ff544；vue/angular 同款镜像另批。
- fix(role-menu-grant 覆盖式初始化 2026-12-06 人裁 bug 修复)：页面侧 dirty 守卫——用户勾选/清空后 grant 数据（重）到达不再冲掉编辑（同批 nextjs 正源镜像）。红证=在途门禁确定性复刻（request 拦截器挂起 grant GET→点清空→放行→`expected '保存 (28)' to be '保存 (0)'`，L4 红证 2026-12-06T07:06）；CI run 47539099788 超时例=本缺陷时序形态。测试侧「迟到到达」用例同批落地（新用例「grant 迟到到达不冲掉」）。全门 L0-L5 exit 0。
- fix(role-menu-grant CI 假红根修 2026-12-06)：run 47539099788 两例假红根因=grant 水合竞态——`findAllByTestId("menu-grant-row")` 只等 menusQ（菜单行渲染），checkbox 勾选态/保存计数来自 grantQ→useEffect 无条件覆盖式初始化（nextjs 正源同款家族形）。①「已授权 checkbox 勾选/不勾」在 grant 在途时断言 → expected true got false（CI 712ms 实锤，本地 grant 先落 10/10 绿故无法复现）；②「清空归零」在 grant 在途时点清空 → granted=∅ → grant 落地后 effect 覆盖回 28 项 → 保存 (0) 永不出现 → asyncUtilTimeout=30s 耗尽撞 testTimeout。修复=两例先 `waitFor(保存 (N))` 等 grant 水合再断言/交互（锚数据自身可观测量，同「保存按钮初始显示」锚法）。单文件 ×1 + gate L0-L5 exit 0。
- feat/refactor(admin-users 镜像批 2026-12-05，REQ-2026-038)：镜像 nextjs admin/users 页+文案批五任务全落地——①平台用户只读页（M01.F05.I01 树镜像登记，搜索/行渲染/空态，nextjs 批17）；②顶栏 UserMenu+AppSwitcher（批20-23，独立登出按钮退役，data-fn M01.F04.I06 随迁菜单项；whoami-badge 保留另议）；③面包屑导航（批14/15，useLocation 适配，PATH_SEGMENT_LABELS 公共映射消费）；④批11/13/21/24 文案与收敛面回放——`src/lib/status.ts` 上收 `sysUserStatusFromSmallint`、`tree-table.tsx` 移植（buildTree/parentMenuOptions/TreeTable）、crud-dialog 补 password+disabled+data-testid、selection-context 补 key 字段、租户/角色/应用/授权/菜单树五页逐字镜像（代码·租户维护·客户端 ID·停用·（无，顶级）等文案）。测试按 live API 真值钉面：nextjs admin/tenants `statusFromSmallint` 2=suspended 与 seed initech=3（member-roles 约定）错位致 initech 线上呈启用——nextjs 侧疑点已报人裁禁私改，react 计数锚 API 现查不锚 SEED。全门 L0-L5 exit 0，TRACE_MAP 再生死引用 0。**挂账：vue/angular 同款回放另批；nextjs 租户状态映射错位待人裁。**
- refactor(邀请链退役回放 2026-12-03)：`UserListPage` 摘除邀请成员 UI（按钮/弹窗/inviteMut，`M00.F02.I06` data-fn 随迁退役注记）；`user-list.test.tsx`「邀请成员：邀请后新行出现」用例退役（红证据=对已删 invitations 路由 405，2026-12-03 gate L4 实录——nextjs 邀请链退役 2026-11-04 人裁的兄弟仓同步项）。替代路径=创建成员弹窗（既有用例覆盖）；shared tsp invitations op 退役挂账另批走人批正门（ADR-0029）。树行 I06 归 shared SSOT 不动，trace 缺引用落软告警（nextjs 先例）。vue/angular 同款回放仍挂账。
- chore(gen-shared 2026-12-02)：marker 刷至 shared 5012195（REQ-2026-038 契约补登消费侧对齐——orval 生成面新增 admin-users 组（listSysUsers + Page 信封模型）+ CreateSysUserRequest.password 改 optional；本仓零实现消费，客户端产物随 marker 收敛批入库）。family marker 收敛批成员（nextjs 主批同节奏）。

- chore(rename): 系统显示名统一（suite 全家族批）——「实验室管理系统」→「建筑工程实验室管理系统」；「身份平台」名称位（标题/品牌/包描述/UI 标签）→「SaaS 多租户多应用身份平台」，行文短称保留。同批兄弟仓同节奏提交。

## [0.2.0] — 2026-08-27

- 初始化台账：React 19 + Vite 前端。历史变更见 git log 与 `.state/session.json`。
