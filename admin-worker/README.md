# YJYQ 独立管理后台（部署候选版）

本目录仅包含独立后台，不修改主站首页、开奖数据、原统计采集或原后台授权。候选版尚未在生产环境部署。

## 隐私隔离

- 新后台只有管理员会话、内容草稿、已发布内容及操作记录，使用独立的 `ADMIN_DB` 数据库。
- 聚合统计仅调用 Cloudflare 官方 GraphQL HTTP Analytics 的 `httpRequestsAdaptiveGroups`，固定网站域名、日期区间和聚合字段。不会请求旧 `/report` 接口、访客 IP、事件 ID、访问路径或用户代理，也不会把上游响应原样返回。低样本趋势分桶隐藏。
- `CF_ANALYTICS_READ_TOKEN` 必须是独立、只读且仅适用于该网站的授权。不能使用全局 API Key、旧统计密钥或具备修改域名权限的密钥。凭证只存在 Worker Secret，不写入 Git。
- HTTP 请求次数与访问次数按照 Cloudflare 指标定义展示，采样可能产生估算值。该数据源不提供平均页面停留时长，后台以未提供显示，不能代入虚拟数字。
- `/admin/public/content.json` 只返回已发布内容；草稿、管理操作记录、数据查询需管理员登录。无密码或数据库绑定时禁止登录。

## 发布前检查

`node --test test.mjs`（Node.js 22.13+）。`wrangler.example.jsonc` 仅为审核后的正式部署提供配置参考，不是已配置可执行的生产部署文件。需独立 D1 数据库、站点 Zone ID、管理员密码 Secret（至少 16 字符）和单独的统计只读 Secret。不要将这些秘密提交或发送到聊天。

仅在正式操作获得许可后使用限定的 `/admin` 与 `/admin/*` 路由；不要覆盖主站通配路由、修改 DNS 或停用 WAF。检查已有路由冲突、缓存规则及安全策略；保留回退配置。生产验收需要确认未登录访问受保护、登录保持同域名、内容保存发布流程正常、汇总指标来源真实、主站访问不受影响。未完成这些步骤不得称为已上线。

官方参考：
- https://developers.cloudflare.com/analytics/graphql-api/migration-guides/graphql-api-analytics/
- https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/
- https://developers.cloudflare.com/workers/wrangler/configuration/
