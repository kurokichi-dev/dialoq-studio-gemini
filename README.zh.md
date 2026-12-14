# Dialoq Studio

其他语言版本：[English](README.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-0.1.3%20Beta-blue)](https://dialoq-studio.pages.dev)

**[立即体验 → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio 是一款基于浏览器的多说话人文本转语音（TTS）工作室，由
**Gemini 3.8 Flash TTS** 驱动。编写最多包含 **3 位说话人**（每次生成最多
使用 **2 位说话人**——Gemini API 的限制）的对话，为每位说话人设置声音和
说话风格，生成音频，然后收听并下载为
**WAV 文件（24 kHz、16 位单声道）**。

> **Beta v0.1.3** — 单页应用，无需账号，没有用于存储数据的自有服务器。
> 你的 API 密钥（Bring Your Own Key）仅保存在浏览器的 `localStorage` 中，
> 并直接发送给 Google——绝不会存储在服务器上。

## ✨ 功能

- **3 位说话人**同处一段对话，每位说话人都有自己的声音和风格
  （每次生成最多使用 **2 位说话人**——Gemini API 的限制；同一说话人的
  连续轮次会自动合并）
- **30 个 Gemini 预置声音**，分为**女性（14）**和**男性（16）**两组
- **发声标签** — 可直接在脚本中插入 `<chuckle>`、`<sigh>`、`<laugh>`、
  停顿等
- **按行设置风格** — 可在 *Parsed Turns* 标签页中按轮次覆盖说话风格
- **自动保存** — 脚本和说话人设置会自动保存在浏览器中，不怕意外刷新页面
- **每位说话人的声音预览** — 生成前先收听所选声音的简短示例
- **对话模板** — 4 个内置模板，另可在浏览器中自行保存最多 20 个模板
- **播放器 + 下载 .WAV** — 收听生成的音频，然后下载为单个合并文件，或使用
  **按轮次导出**，在一个 ZIP 中获得编号文件（01.wav、02.wav、……）；
  按轮次导出也适用于 3 位说话人
- **最多 15,000 字符的自动分段** — 长脚本会按轮次或句子边界拆分为顺序
  请求，每个请求最多约 3,500 个朗读字符，生成时显示进度，再合并为一个
  WAV；失败或取消后可从未完成部分继续，无需重新生成已完成部分
- **全局速度 0.75x–1.50x** — 本地保持音高的处理适用于预览、合并下载和
  按轮次导出，无需额外 API 请求；说话人声音示例仍保持正常速度
- **取消与超时** — 每个部分限制为 **120 秒**，可通过 **Cancel** 按钮取消
- **87 个单元测试** — 解析器、API 密钥、工作区、WAV、生成和服务端

## 🚀 使用方法

1. 在 [Google AI Studio](https://aistudio.google.com/apikey) 获取免费的
   Gemini API 密钥。
2. 将密钥粘贴到页面顶部的输入栏。
3. 按以下格式编写对话：

   ```
   Speaker 1: 奶奶，这咖啡太苦了！<short pause> 棕榈糖在哪？
   Speaker 2: <chuckle> 我早就说了，tubruk（印尼手冲）才是最正宗的。
   Speaker 1: 那奶奶你来冲吧。<laugh>
   ```

4. 为每位说话人设置预置声音和风格，或在 **Parsed Turns** 标签页中按行
   设置风格。支持的发声标签：`<short pause>`、`<long pause>`、`<chuckle>`、
   `<sigh>`、`<gasp>`、`<laugh>`、`<breath>`、`|mhm|`、`|yeah|`。
5. 点击 **Generate Audio** → 在播放器中收听 → **Download .WAV**。

## 🎙️ 声音列表

30 个 Gemini 预置声音，按 Gemini 文档中的分类分组。默认：Speaker 1 =
**Puck**、Speaker 2 = **Leda**、Speaker 3 = **Charon**。

**女性（14）：** Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina,
Erinome, Laomedeia, Achernar, Gacrux, Pulcherrima, Vindemiatrix, Sulafat.

**男性（16）：** Puck, Charon, Fenrir, Orus, Enceladus, Iapetus, Umbriel,
Algieba, Algenib, Rasalgethi, Alnilam, Schedar, Achird, Zubenelgenubi,
Sadachbia, Sadaltager.

## 💻 本地运行

```bash
bun install     # 或：npm install
bun run dev     # 打开 http://localhost:3000
```

开发模式已将 `/api/generate` 代理到本地 Cloudflare Pages Function，因此
无需部署即可直接生成。

```bash
bun run build   # 构建生产版本到 dist/
bun test        # 87 个单元测试（解析器、API 密钥、工作区、WAV、生成、服务端）
bun run lint    # tsc --noEmit
```

## ☁️ 部署（Cloudflare Pages）

1. 将此仓库连接到 Cloudflare Pages（框架预设：**Vite**，构建命令
   `npm run build`，输出目录 `dist`）。
2. 无需必需的环境变量——每位用户在页面上输入自己的 API 密钥（BYOK）。
   `functions/api/` 文件夹会自动成为 `/api/generate` 端点的 Pages Function。

## ⚙️ 工作原理（简述）

- `src/utils/transcriptParser.ts` — 将脚本按说话人拆分为轮次，保留发声
  标签，并构建 Gemini `speechConfig` 负载。
- `functions/api/generate.ts` — Pages Function：验证密钥、验证声音并清理
  轮次，然后调用 `gemini-3.8-flash-tts`（v1beta、`multiSpeakerVoiceConfig`）。
  原始 PCM 响应会被封装为 24 kHz 16 位单声道 WAV。
- `src/utils/workspaceStorage.ts` — 自动保存脚本和说话人设置。
- `src/utils/apiKeyUtils.ts` — 在 `localStorage` 中保存/读取 API 密钥。
- `src/utils/generateAudio.ts` — 单次生成请求；调用方为每个部分应用 120 秒
  超时和取消（AbortController）。
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — 顺序自动分段、PCM
  合并和本地 WSOLA 速度处理。

## ⚠️ 限制（Beta v0.1.3）

- 音频可以下载为整段对话的单个合并文件，也可以按轮次下载为编号文件（01.wav、02.wav、……），打包在一个 ZIP 文件中。
- 合并生成最多支持 **2 位说话人**（Gemini API 的限制）。只有一位说话人
  的脚本会自动以单语音模式生成；包含 3 位说话人的脚本仍可使用按轮次导出。
- 脚本限制为 **15,000 字符**。长脚本会使用多个顺序请求，每个请求最多约
  3,500 个朗读字符——因此也会消耗更多 API 请求配额——每个部分限制为
  **120 秒**（按部分计算，不是整个脚本）。
- 模型硬编码为 `gemini-3.8-flash-tts`；暂不能选择其他模型。
- `/api/generate` 端点没有速率限制；如果使用共享密钥，请勿在没有额外
  保护的情况下公开部署。

## 🤝 贡献

请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。简述：fork 仓库、创建分支，在
提交 PR 之前运行 `bun test` 和 `tsc --noEmit`，然后向 `main` 提交 PR。

## 📄 许可证

[MIT](LICENSE) © 2026 kurokichi-dev.
