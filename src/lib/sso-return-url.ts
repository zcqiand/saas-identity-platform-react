// OAuth 回跳 URL 构造（code+state+backend 单点）。
//
// 2026-12-13 人裁（回传 backend 参数接线）1.C-5 镜像波：saas 登录页切换器的
// 选择随 OAuth 回跳以 ?backend=<key> 传给 RP——lab-nextjs 为接收端正典（RP 在
// state 校验通过后落地自家 lab.api.backend，并按既有记账链对新后端重走 SSO）。
// 正典镜像 saas-nextjs src/lib/sso-return-url.ts（react 侧 redirect_uri 为
// lab 家族 RP，默认 localhost:5202 本地 react dev）。
//
// backend 取调用时切换器实时值（getSelectedBackend()）：客户端恒有值（真默认
// nextjs 归一）；SSR 返回 "" → 省略键，RP 保持现状。
import { getSelectedBackend } from "@/api/backend-config";

export function buildSsoReturnUrl(redirectUri: string, code: string, state: string): string {
  const target = new URL(redirectUri);
  target.searchParams.set("code", code);
  if (state) target.searchParams.set("state", state);
  const backend = getSelectedBackend();
  if (backend) target.searchParams.set("backend", backend);
  return target.toString();
}
