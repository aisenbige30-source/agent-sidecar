<p align="center"><img src="docs/images/banner.svg" alt="Agent Sidecar · 随时查看进度，随时调整下一步" width="100%"></p>

<p align="center"><a href="README.md">English</a> · <b>简体中文</b> · <a href="README.ja.md">日本語</a></p>

# Agent Sidecar

**昨天让哪个 Agent 修了重复下单？它改了哪行，测过双击付款吗？**

在首页搜 `checkout`，直接跳到那次任务。展开第三步看代码改动，趁它还在跑，补一句「也测一下连续点击付款」。如果任务已经结束，可以接着原来的 Pi 会话做。

这是一个可以放在 Codex 旁边的本地网页看板。每个对话有独立链接，首页可以跨对话搜索。它只跟踪从本项目入口派发的任务，和 Codex 原生卡片分开显示。

**[在线试用 ↗](https://aisenbige30-source.github.io/agent-sidecar/?lang=zh)** · [下载最新版](https://github.com/aisenbige30-source/agent-sidecar/releases/latest) · [配置指南](docs/SETUP.md) · [参与开发](https://github.com/aisenbige30-source/agent-sidecar/issues)

在线演示无需安装、登录或填密钥。点「看改动」，再点「补测试」，试着给这次任务追加一句要求。任务是虚构的，输入只保留在当前页面。

| 找到对话 | 查看任务 | 展开改动 |
| --- | --- | --- |
| [![主对话搜索](docs/images/conversations.png)](docs/images/conversations.png) | [![任务列表](docs/images/tasks.png)](docs/images/tasks.png) | [![执行步骤与追加指令](docs/images/timeline.png)](docs/images/timeline.png) |

真实界面截图，使用虚构任务。点击图片可查看原图。

## 先试一遍，无需密钥

安装 Node.js 24 或更高版本后，执行以下命令。

```sh
git clone https://github.com/aisenbige30-source/agent-sidecar.git
cd agent-sidecar
node demo/server.cjs
```

打开终端打印的地址，搜「回归测试」，展开修改记录，试试「追加指令」和「继续任务」。演示只在内存里保存操作，重启即可还原。不会向模型发请求，也不会实际修改项目。

## 接入真实模型

真实任务目前支持 Windows。按照[配置指南](docs/SETUP.md)准备 Pi 和 CC Switch。以下示例假设仓库放在用户主目录下，在 Codex 对话对应的 PowerShell 中进入待检查的项目，保留自动注入的 `CODEX_THREAD_ID`。

```powershell
$sidecar = "$HOME/agent-sidecar"
node "$sidecar/doctor.cjs"
node "$sidecar/board.cjs"
node "$sidecar/worker.cjs" flash read "检查重复提交的调用路径，列出相关测试。"
```

- **Pi** 支持 DeepSeek Flash、DeepSeek Pro 和 MiniMax M4，使用 CC Switch 中的官方供应商。只读用 `read`。明确指定 `native` 会自动批准原生工具，可执行命令、联网和改文件。只在可信项目上使用。
- **运行中** 可以查看步骤、文件改动、进度和问题，追加指令或停止任务。**结束后** 可从原项目续接保存过的 Pi 会话。单独在面板里续接的结果不会主动推送到 Codex 聊天框。
- **并发** 每份安装最多三个任务，同一 Git 项目或同一非 Git 目录的写任务排队。外部编辑器仍可同时改文件。历史步骤和会话保留 30 天，摘要和最终答复保留至手动清除。
- **实验性支持** Claude Code 和 Codex CLI 可查看执行记录，暂不支持追加和续接。模型用量按各自账号计费。

工具界面目前为简体中文。欢迎提交可复现的问题、界面翻译和小范围修复。

[配置指南](docs/SETUP.md) · [参与贡献](CONTRIBUTING.md) · [数据与权限](SECURITY.md) · [MIT 许可证](LICENSE)

本项目由社区独立开发，与各模型供应商及 Codex 无官方关联。
