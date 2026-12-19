<p align="center"><img src="docs/images/banner.svg" alt="Agent Sidecar · 作業を見ながら次の指示を出す" width="100%"></p>

<p align="center"><a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>日本語</b></p>

# Agent Sidecar

**昨日、注文の重複を直したのはどのエージェント？ 決済ボタンの連打もテストした？**

一覧で `checkout` を検索すると、該当する作業を開けます。変更箇所を確認し、実行中なら「二度押しのテストも追加して」と伝えられます。終了後でも、保存された Pi セッションがあれば、元のプロジェクトで作業を再開できます。

Agent Sidecar は Codex の横に置いて使うローカルの Web 画面です。会話ごとに専用のリンクがあり、一覧から会話を横断して検索できます。表示対象はこのツールから起動したタスクです。Codex 標準の画面とは別に動作します。

**[ブラウザーで試す ↗](https://aisenbige30-source.github.io/agent-sidecar/?lang=ja)** · [最新版をダウンロード](https://github.com/aisenbige30-source/agent-sidecar/releases/latest) · [設定ガイド](docs/SETUP.md) · [開発に参加](https://github.com/aisenbige30-source/agent-sidecar/issues)

「差分を見る」から「テストを追加」へ進むと、追加指示を試せます。架空のタスクを使うため、インストールやログイン、API キーは不要です。入力内容はこのページ内にのみ保持されます。

| 会話を検索 | タスクを確認 | 変更箇所を開く |
| --- | --- | --- |
| [![会話一覧](docs/images/conversations.png)](docs/images/conversations.png) | [![タスク一覧](docs/images/tasks.png)](docs/images/tasks.png) | [![編集内容と追加指示](docs/images/timeline.png)](docs/images/timeline.png) |

画面は現在、簡体字中国語です。画像は架空のデータを使った実際の画面です。

## API キーなしで試す

Node.js 24 以降を用意して、以下を実行してください。

```sh
git clone https://github.com/aisenbige30-source/agent-sidecar.git
cd agent-sidecar
node demo/server.cjs
```

ターミナルに表示された URL を開き、`checkout` を検索します。3 番目の手順を開き、「追加指令」で指示を送り、「继续任务」で再開を試してください。データはメモリ上にのみ保存されます。デモではモデルの呼び出しもファイルの変更も行いません。

## Windows で実際に使う

[セットアップガイド](docs/SETUP.md)に従って Pi と CC Switch を設定します。以下はホームディレクトリにクローンした場合の例です。Codex の PowerShell で対象プロジェクトに移動し、自動で設定された `CODEX_THREAD_ID` をそのまま使います。

```powershell
$sidecar = "$HOME/agent-sidecar"
node "$sidecar/doctor.cjs"
node "$sidecar/board.cjs"
node "$sidecar/worker.cjs" flash read "注文処理の再試行と関連するテストを調べてください。"
```

- **Pi** は CC Switch 経由で DeepSeek Flash、DeepSeek Pro、MiniMax M4 に対応します。`read` は読み取り専用です。`native` はツールの使用を自動承認し、コマンド実行、ファイル編集、ネットワーク接続を許可します。信頼できる環境でのみ使ってください。
- **進捗と再開** 実行中のタスクに指示を追加したり、停止したりできます。画面から再開した結果は Codex の会話に自動送信されません。
- **同時実行** インストール先ごとに最大 3 件です。同じ Git プロジェクトや、Git 管理外の同じ作業ディレクトリへの書き込みは順番に実行されます。外部エディターの操作は対象外です。手順とセッションは 30 日間、要約と最終回答は手動で削除するまで保存されます。
- **試験対応** Claude Code と Codex CLI は進捗の表示に対応します。追加指示と再開は Pi 専用です。モデルの利用料は各アカウントに発生する場合があります。

再現手順、画面の翻訳、小さな修正を歓迎します。

[セットアップ](docs/SETUP.md) · [コントリビューション](CONTRIBUTING.md) · [プライバシーと権限](SECURITY.md) · [MIT ライセンス](LICENSE)

各モデルの提供元および Codex とは独立したコミュニティプロジェクトです。
