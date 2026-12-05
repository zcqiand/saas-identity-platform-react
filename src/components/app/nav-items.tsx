// 侧边栏导航数据源：一级 = 功能模块（M 级），二级 = 功能（F 级）。
// 唯一锚点是 saas-identity-platform-shared/docs/functions/function-tree.md 的模块总览：
//   M00 租户管理（F01 租户维护 / F02 租户成员 / F03 租户角色 / F05 租户应用）
//   M04 应用管理（F01 应用维护 / F04 菜单管理）
// 纯数据模块：不碰 router / store，测试直接断言层级结构（tests/integration/nav-modules）。
// fnId = 权限点（一个子项 = 一个权限点），页面挂 data-fn 用，改动须同 commit 评审。
// M01.F05 平台用户管理（REQ-2026-038 §4，2026-11-07 人裁）：/admin/users 只读列表，组放最前。
// M01 其余（whoami/SSO 视图）无控制台路由，不进 nav；
// M00.F04 角色权限挂角色下钻路由（/roles/:rid/menus），非 nav 直达页。
import type { ReactNode } from "react";
import { Building2, Users, UserCog, Shield, Boxes, FolderTree } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  group: string;
  icon: ReactNode;
  /** data-fn M-ID for L5 alignment */
  fnId?: string;
}

export function buildNavItems(tenantForNav: string): NavItem[] {
  return [
    // M01.F05 平台用户管理（REQ-2026-038 §4：用户管理组放租户管理前）
    {
      to: "/admin/users",
      label: "用户管理",
      group: "用户管理",
      icon: <UserCog className="h-4 w-4" />,
      fnId: "M01.F05.I01",
    },
    // M00 租户管理（模块）
    {
      to: "/tenants",
      label: "租户维护",
      group: "租户管理",
      icon: <Building2 className="h-4 w-4" />,
      fnId: "M00.F01.I01",
    },
    // M00.F05 租户应用（用户裁定 2026-09-11：顺序紧随租户维护）
    {
      to: `/tenants/${tenantForNav}/applications`,
      label: "租户应用",
      group: "租户管理",
      icon: <Boxes className="h-4 w-4" />,
      fnId: "M00.F05.I01",
    },
    {
      to: `/tenants/${tenantForNav}/members`,
      label: "租户成员",
      group: "租户管理",
      icon: <Users className="h-4 w-4" />,
      fnId: "M00.F02.I01",
    },
    {
      to: `/tenants/${tenantForNav}/roles`,
      label: "租户角色",
      group: "租户管理",
      icon: <Shield className="h-4 w-4" />,
      fnId: "M00.F03.I01",
    },
    // M04 应用管理（模块）
    {
      to: "/admin/clients",
      label: "应用维护",
      group: "应用管理",
      icon: <Boxes className="h-4 w-4" />,
      fnId: "M04.F01.I01",
    },
    {
      to: "/admin/clients/lab-management/menus",
      label: "菜单管理",
      group: "应用管理",
      icon: <FolderTree className="h-4 w-4" />,
      fnId: "M04.F04.I01",
    },
  ];
}

// 公共段名映射（2026-11-04 人工测试反馈：面包屑「首页 > 一级菜单 > 二级菜单」标签
// 与侧边栏菜单同源，不再页内散落 SUB_PATH_LABEL）——由 nav 菜单定义推导：
// 取每项路径末段（占位租户段为非数字即跳过）→ label。加/改菜单只动上面 buildNavItems。
export const PATH_SEGMENT_LABELS: Record<string, string> = Object.fromEntries(
  buildNavItems(":tenantId")
    .map((item) => {
      const seg = item.to.split("/").filter(Boolean).pop() ?? "";
      return seg && !seg.includes(":") ? [seg, item.label] : null;
    })
    .filter((x): x is [string, string] => x !== null),
);
