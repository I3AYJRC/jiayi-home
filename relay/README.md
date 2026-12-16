# 家忆 AI 中转服务

这是一个部署在 Cloudflare Workers 上的轻量中转服务，只做三件事：

- 保管 DeepSeek API Key（`DEEPSEEK_API_KEY`，通过 `wrangler secret put` 设置，不写入代码或应用安装包）；
- 仅允许携带 `X-Jiayi-Client: jiayi-home/1.0` 的请求访问；
- 代理 `deepseek-flash` 的文本与图片对话请求，并可选通过 KV 做简单限流。

家庭数据不会经过这里，服务端不存储、不记录请求内容。

本项目当前使用的示例实例：<https://jiayi-ai-relay.jiayihome.workers.dev>（只接受带
`X-Jiayi-Client: jiayi-home/1.0` 的请求，并启用了每日 300 次、单 IP 每分钟 20 次的限流）。
如果要部署自己的实例，请继续阅读下面的步骤；这样使用的是你自己的 DeepSeek Key 和 Workers 额度。

## 部署

在已安装 Wrangler 并登录 Cloudflare 的终端中，进入本目录：

```powershell
npx wrangler login
npx wrangler secret put DEEPSEEK_API_KEY
npx wrangler deploy
```

部署完成后访问 `https://jiayi-ai-relay.<你的子域名>.workers.dev/health`，应返回 `{"ok":true,...}`。

应用内“管理中心 → AI 服务”中的中转服务地址填写：

```
https://jiayi-ai-relay.<你的子域名>.workers.dev/v1/chat
```

## 可选：开启持久限流

```powershell
npx wrangler kv namespace create JIAYI_AI_KV
```

把返回的 namespace id 填入 `wrangler.toml` 的 KV binding，取消注释后重新部署。默认每日 300 次、单 IP 每分钟 20 次；可通过 `GLOBAL_DAILY_LIMIT`、`IP_MINUTE_LIMIT` 调整。
