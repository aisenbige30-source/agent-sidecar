const snapshot = {
  "captured": 1797696069102,
  "groups": [
    {
      "scope": "a72f1900000000000000000000000000",
      "name": "结账流程 · 修复重复提交",
      "tasks": [
        {
          "title": "修复重试时重复创建订单的问题",
          "prompt": "修复重复扣款风险，补上超时后重试的回归测试。保持现有接口不变。",
          "project": "orbit-store",
          "engine": "Pi",
          "id": "1a093ab2-3771-4f26-a0b9-e31ca6bdf30f",
          "scope": "a72f1900000000000000000000000000",
          "status": "run",
          "model": "deepseek-v4-pro",
          "mode": "edit",
          "start": 1797695888996,
          "end": 0,
          "beat": 1797696069089,
          "events": [
            {
              "kind": "message",
              "detail": "两次请求使用了不同的幂等键。我会把它移到重试循环外，让同一笔订单复用同一个键。",
              "time": 1797695893996
            },
            {
              "kind": "tool",
              "label": "读取",
              "name": "read",
              "detail": "src/checkout.ts",
              "state": "done",
              "ms": 51,
              "output": "export async function checkout(cart: Cart) { … }",
              "time": 1797695904996,
              "end": 1797695905047
            },
            {
              "kind": "tool",
              "label": "搜索",
              "name": "grep",
              "detail": "createOrder",
              "state": "done",
              "ms": 89,
              "output": "src/checkout.ts\ntests/checkout.test.ts",
              "time": 1797695915996,
              "end": 1797695916085
            },
            {
              "kind": "tool",
              "label": "编辑",
              "name": "edit",
              "detail": "src/checkout.ts",
              "state": "done",
              "ms": 126,
              "file": "src/checkout.ts",
              "patch": "- return retry(() => createOrder(cart, uuid()))\n+ const key = uuid()\n+ return retry(() => createOrder(cart, key))",
              "time": 1797695926996,
              "end": 1797695927122
            },
            {
              "kind": "instruction",
              "label": "已追加指令",
              "detail": "也覆盖用户连续点击两次付款的情况。",
              "time": 1797695937996
            },
            {
              "kind": "tool",
              "label": "编辑",
              "name": "edit",
              "detail": "tests/checkout.test.ts",
              "state": "done",
              "ms": 94,
              "file": "tests/checkout.test.ts",
              "patch": "+ it(\"reuses the order key on retry\", retryCase)\n+ it(\"coalesces double clicks\", doubleClickCase)",
              "time": 1797695948996,
              "end": 1797695949090
            },
            {
              "kind": "tool",
              "label": "执行命令",
              "name": "bash",
              "detail": "命令内容已隐藏",
              "state": "run",
              "ms": 0,
              "time": 1797695959996
            }
          ],
          "files": [
            "src/checkout.ts",
            "tests/checkout.test.ts"
          ],
          "reply": "",
          "preview": "",
          "version": 3,
          "interactive": true,
          "resumable": false,
          "action": "正在执行回归测试",
          "round": 1,
          "nativePi": true,
          "commands": true,
          "usage": {
            "tokens": 14860
          },
          "calls": 5,
          "rev": "7-run"
        },
        {
          "title": "检查支付接口的兼容性",
          "prompt": "检查支付接口的兼容性",
          "project": "orbit-store",
          "engine": "Pi",
          "id": "b7fecbca-7ed0-4029-951b-6f4aa42922a5",
          "scope": "a72f1900000000000000000000000000",
          "status": "done",
          "model": "MiniMax-M4",
          "mode": "read",
          "start": 1797695768996,
          "end": 1797695854996,
          "beat": 1797696069089,
          "events": [
            {
              "kind": "tool",
              "label": "读取",
              "name": "read",
              "detail": "src/api/orders.ts",
              "state": "done",
              "ms": 62,
              "time": 1797695773996,
              "end": 1797695774058
            },
            {
              "kind": "tool",
              "label": "读取",
              "name": "read",
              "detail": "src/api/schema.ts",
              "state": "done",
              "ms": 43,
              "time": 1797695784996,
              "end": 1797695785039
            },
            {
              "kind": "tool",
              "label": "搜索",
              "name": "grep",
              "detail": "Idempotency-Key",
              "state": "done",
              "ms": 107,
              "time": 1797695795996,
              "end": 1797695796103
            }
          ],
          "files": [],
          "reply": "接口保持兼容。请求体和返回值都没变。建议补测网络超时后重试时，第二个请求是否复用第一个请求的幂等键。",
          "preview": "",
          "version": 3,
          "interactive": true,
          "resumable": true,
          "action": "正在分析",
          "round": 1,
          "usage": {
            "tokens": 6312
          },
          "calls": 3,
          "rev": "3-done"
        },
        {
          "title": "定位失败用例，列出复现步骤",
          "prompt": "定位失败用例，列出复现步骤",
          "project": "orbit-store",
          "engine": "Pi",
          "id": "1ea48d3b-da40-4467-b877-20ebf0acb407",
          "scope": "a72f1900000000000000000000000000",
          "status": "done",
          "model": "deepseek-flash",
          "mode": "read",
          "start": 1797695588996,
          "end": 1797695674996,
          "beat": 1797696069089,
          "events": [
            {
              "kind": "tool",
              "label": "搜索",
              "name": "grep",
              "detail": "timeout",
              "state": "done",
              "ms": 68,
              "time": 1797695593996,
              "end": 1797695594064
            },
            {
              "kind": "tool",
              "label": "读取",
              "name": "read",
              "detail": "tests/checkout.test.ts",
              "state": "done",
              "ms": 46,
              "time": 1797695604996,
              "end": 1797695605042
            }
          ],
          "files": [],
          "reply": "超时后第二次提交会创建新订单。将第一次响应延迟 5 秒即可复现。",
          "preview": "",
          "version": 3,
          "interactive": true,
          "resumable": true,
          "action": "正在分析",
          "round": 1,
          "usage": {
            "tokens": 4280
          },
          "calls": 2,
          "rev": "2-done"
        },
        {
          "title": "梳理结账页的调用链",
          "prompt": "梳理结账页的调用链",
          "project": "orbit-store",
          "engine": "Pi",
          "id": "6ef17e23-efcd-49e8-be70-205ac906e1a8",
          "scope": "a72f1900000000000000000000000000",
          "status": "done",
          "model": "deepseek-flash",
          "mode": "read",
          "start": 1797695348996,
          "end": 1797695434996,
          "beat": 1797696069089,
          "events": [
            {
              "kind": "tool",
              "label": "读取",
              "name": "read",
              "detail": "src/cart.ts",
              "state": "done",
              "ms": 78,
              "time": 1797695353996,
              "end": 1797695354074
            }
          ],
          "files": [],
          "reply": "从购物车沿 checkout → retry → createOrder 进入支付接口。",
          "preview": "",
          "version": 3,
          "interactive": true,
          "resumable": true,
          "action": "正在分析",
          "round": 1,
          "usage": {
            "tokens": 3514
          },
          "calls": 1,
          "rev": "1-done"
        }
      ],
      "project": "orbit-store"
    },
    {
      "scope": "b61e0800000000000000000000000000",
      "name": "文档站 · 搜索结果高亮",
      "tasks": [
        {
          "title": "校对搜索示例",
          "prompt": "校对搜索示例",
          "project": "paper-docs",
          "engine": "Pi",
          "id": "0669d8ff-ebc6-4917-a04b-03722f0c9e4b",
          "scope": "b61e0800000000000000000000000000",
          "status": "done",
          "model": "MiniMax-M4",
          "mode": "read",
          "start": 1797693188996,
          "end": 1797693274996,
          "beat": 1797696069092,
          "events": [],
          "files": [],
          "reply": "已核对三组示例，中文和日文搜索均有结果。",
          "preview": "",
          "version": 3,
          "interactive": true,
          "resumable": true,
          "action": "正在分析",
          "round": 1,
          "calls": 0,
          "rev": "0-done"
        }
      ],
      "project": "paper-docs"
    },
    {
      "scope": "ca307200000000000000000000000000",
      "name": "移动端 · 离线同步",
      "tasks": [
        {
          "title": "复查同步队列",
          "prompt": "复查同步队列",
          "project": "luna-mobile",
          "engine": "Pi",
          "id": "b7091c49-dbda-4727-a7ca-431dbfe2c4e7",
          "scope": "ca307200000000000000000000000000",
          "status": "error",
          "model": "deepseek-flash",
          "mode": "read",
          "start": 1797689768996,
          "end": 1797689854996,
          "beat": 1797696069095,
          "events": [],
          "files": [],
          "reply": "测试数据缺少离线样本。",
          "preview": "",
          "version": 3,
          "interactive": true,
          "resumable": true,
          "action": "测试数据缺失",
          "round": 1,
          "calls": 0,
          "rev": "0-error"
        }
      ],
      "project": "luna-mobile"
    },
    {
      "scope": "d4108a00000000000000000000000000",
      "name": "日志工具 · 发布前检查",
      "tasks": [
        {
          "title": "整理更新说明",
          "prompt": "整理更新说明",
          "project": "logbook",
          "engine": "Pi",
          "id": "ee3528bb-1a50-49ab-bf65-9aa93361a40c",
          "scope": "d4108a00000000000000000000000000",
          "status": "done",
          "model": "deepseek-v4-pro",
          "mode": "read",
          "start": 1797670148996,
          "end": 1797670234996,
          "beat": 1797696069100,
          "events": [],
          "files": [],
          "reply": "本次改动包括日志分组、过滤与导出。",
          "preview": "",
          "version": 3,
          "interactive": true,
          "resumable": true,
          "action": "正在分析",
          "round": 1,
          "calls": 0,
          "rev": "0-done"
        }
      ],
      "project": "logbook"
    }
  ]
}
