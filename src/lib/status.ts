// sys_user.status smallint ↔ 契约字符串映射（家族约定 2026-09-10）：
// 1=active, 2=invited, 0=disabled。
// 批 24 simplify：此前 7 个路由各持一份私有 statusFromSmallint（值域互有出入，
// 多数缺 2=invited），本函数是唯一正本；既有路由的窄值域版本随触碰逐步收敛。

export type SysUserStatus = "active" | "invited" | "disabled";

export function sysUserStatusFromSmallint(n: number): SysUserStatus {
  if (n === 2) return "invited";
  if (n === 0) return "disabled";
  return "active";
}
