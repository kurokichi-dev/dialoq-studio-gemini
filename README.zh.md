# Dialoq Studio

其他语言版本：[English](README.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[立即体验 → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio 是一款基于浏览器的多说话人文本转语音（TTS）工作室，由
**Gemini 3.8 Flash TTS** 驱动。编写最多包含 **3 位说话人**（每次合并生成
最多使用 **2 位说话人**——Gemini API 的限制）的对话，为每位说话人设置声音
和说话风格，生成音频，然后收听并下载为
**WAV 文件（24 kHz、16 位单声道）**。

> **v1.0.0** — 单页应用，无需账号，没有用于存储数据的自有服务器。
> 你的 API 密钥（Bring Your Own Key）保存在浏览器的 `localStorage` 中，
> 随每次请求发送到 Dialoq 的 Cloudflare Pages Function，再由那里转发给
> Google；密钥不会存储在服务器上。项目、历史记录和恢复数据只存在于你的
> 浏览器中。

## ✨ 功能

- **录音室界面** — 演员栏、大型脚本编辑器和音频控制台；移动端通过底部
  导航在脚本 | 声音 | 音频（Naskah | Suara | Audio）之间切换。新用户会看到
  简短的新手引导，帮助按钮可随时重新打开
- **多个本地项目** — 创建、打开、重命名、复制和删除项目，全部自动保存在
  浏览器中；你的 v0.1.3 工作区会自动迁移为第一个项目。项目可导出/导入为
  带版本号的 JSON（`.dialoq.json`），**不包含 API 密钥**，导入时会严格校验
- **本地生成历史**（IndexedDB）— **最近 12 条结果**，总计最多 **200 MB**，
  最旧的会自动清理；可播放、重新下载或删除任意一条
- **角色预设** — 6 个内置预设，另可自建最多 40 个（名称 + 声音 + 风格），
  可应用到任意说话人位置
- **本地音频精修** — 峰值归一化到 -1 dBFS（增益提升最多 +12 dB）、保守地
  裁剪开头/结尾的静音，以及 10 ms 淡入淡出；开关位于音频控制台，无需额外
  API 请求，适用于预览、合并下载和按轮次导出
- **刷新后仍可恢复** — 自动分段进度按项目保存在 IndexedDB 中（以脚本、
  声音和风格的指纹为键），因此中断的长脚本即使在页面刷新后也能从未完成
  部分继续
- **3 位说话人**同处一段对话，每位说话人都有自己的声音和风格
  （合并生成最多使用 **2 位说话人**——Gemini API 的限制；同一说话人的
  连续轮次会自动合并）
- **30 个 Gemini 预置声音**，分为**女性（14）**和**男性（16）**两组
- **发声标签** — 可直接在脚本中插入 `<chuckle>`、`<sigh>`、`<laugh>`、
  停顿等
- **按行设置风格** — 可在 *Parsed Turns* 标签页中按轮次覆盖说话风格
- **每位说话人的声音预览** — 生成前先收听所选声音的简短示例
- **对话模板** — 4 个内置模板，另可在浏览器中自行保存最多 20 个模板
- **播放器 + 下载 .WAV** — 收听生成的音频，然后下载为单个合并文件，或使用
  **按轮次导出**，在一个 ZIP 中获得编号文件（01.wav、02.wav、……）；
  按轮次导出也适用于 3 位说话人
- **最多 15,000 字符的自动分段** — 长脚本会按轮次或句子边界拆分为顺序
  请求，每个请求最多约 3,500 个朗读字符，生成时显示进度，再合并为一个 WAV
- **全局速度 0.75x–1.50x** — 本地保持音高的处理适用于预览、合并下载和
  按轮次导出，无需额外 API 请求；说话人声音示例仍保持正常速度
- **取消与超时** — 每个部分限制为 **120 秒**，可通过 **Cancel** 按钮取消
  （印尼语界面中为 “Batal”）
- **印尼语 | 英语界面**，可在顶部栏切换
- **132 个单元测试** — 解析器、API 密钥、项目、预设、历史/恢复、音频精修、
  WAV、生成和服务端

## 🚀 使用方法

1. 在 [Google AI Studio](https://aistudio.google.com/apikey) 获取免费的
   Gemini API 密钥。
2. 将密钥粘贴到页面顶部的输入栏。第一次使用？新手引导会带你走完流程，
   帮助按钮可重新打开它。
3. 创建或打开一个项目，然后在编辑器中编写对话：

   ```
   Speaker 1: 奶奶，这咖啡太苦了！<short pause> 棕榈糖在哪？
   Speaker 2: <chuckle> 我早就说了，tubruk（印尼手冲）才是最正宗的。
   Speaker 1: 那奶奶你来冲吧。<laugh>
   ```

4. 在演员栏中为每位说话人设置预置声音和风格（或应用角色预设），或在
   **Parsed Turns** 标签页中按行设置风格。支持的发声标签：`<short pause>`、
   `<long pause>`、`<chuckle>`、`<sigh>`、`<gasp>`、`<laugh>`、`<breath>`、
   `|mhm|`、`|yeah|`。
5. 点击音频控制台中的 **Generate Audio** → 在播放器中收听 →
   **Download .WAV**。速度和精修开关也在控制台中，过去的结果保留在
   **历史记录**（Riwayat）里。

## 🎙️ 声音列表

30 个 Gemini 预置声音，按 Gemini 文档中的分类分组。默认：Speaker 1 =
**Puck**、Speaker 2 = **Leda**、Speaker 3 = **Charon**。

**女性（14）：** Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina,
Erinome, Laomedeia, Achernar, Gacrux, Pulcherrima, Vindemiatrix, Sulafat。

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
bun run test    # 132 个单元测试（解析器、API 密钥、项目、预设、历史/恢复、音频精修、WAV、生成、服务端）
bun run lint    # tsc --noEmit
```

## ☁️ 部署（Cloudflare Pages）

1. 将此仓库连接到 Cloudflare Pages（框架预设：**Vite**，构建命令
   `npm run build`，输出目录 `dist`）。
2. 无需必需的环境变量——每位用户在页面上输入自己的 API 密钥（BYOK）。
   `functions/api/` 文件夹会自动成为 `/api/generate` 端点的 Pages Function。

该端点仅接受 POST，要求 JSON，请求体上限 256 KiB，拒绝跨站的 `Origin`
请求头，校验声音和字符数，并返回经清理的印尼语/英语错误信息。它**没有
内置的服务端速率限制**：如果公开部署，请在它前面添加 Cloudflare 速率
限制（WAF 速率限制规则需要你自己的 zone/域名，或使用 KV / 速率限制绑定）。

## ⚙️ 工作原理（简述）

- `src/utils/transcriptParser.ts` — 将脚本按说话人拆分为轮次，保留发声
  标签，并构建 Gemini `speechConfig` 负载。
- `functions/api/generate.ts` — Pages Function：校验请求（方法、来源、
  请求体大小、声音、字符数）并清理轮次，然后使用用户的密钥调用
  `gemini-3.8-flash-tts`（v1beta、`multiSpeakerVoiceConfig`）。原始 PCM
  响应会被封装为 24 kHz 16 位单声道 WAV。密钥绝不会被存储或记录日志。
- `src/utils/projects.ts` — 多个本地项目、自动保存、v0.1.3 工作区迁移，
  以及带校验的 `.dialoq.json` 导入/导出。
- `src/utils/audioStore.ts` — IndexedDB 生成历史（12 条 / 200 MB）和按项目
  的恢复记录。
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — 角色预设和本地
  精修（归一化 / 裁剪静音 / 淡入淡出）。
- `src/utils/apiKeyUtils.ts` — 在 `localStorage` 中保存/读取 API 密钥。
- `src/utils/generateAudio.ts` — 单次生成请求；调用方为每个部分应用 120 秒
  超时和取消（AbortController）。
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — 顺序自动分段、PCM
  合并和本地 WSOLA 速度处理。

## ⚠️ 限制（v1.0.0）

- 合并生成最多支持 **2 位说话人**（Gemini API 的限制）。只有一位说话人
  的脚本会自动以单语音模式生成；包含 3 位说话人的脚本仍可使用按轮次导出
  （编号文件 01.wav、02.wav、……打包在一个 ZIP 中）。
- 脚本限制为 **15,000 字符**。长脚本会使用多个顺序的 Gemini 请求，每个
  请求最多约 3,500 个朗读字符——因此也会消耗更多 API 请求配额——每个部分
  限制为 **120 秒**（按部分计算，不是整个脚本）。
- 模型固定为 `gemini-3.8-flash-tts`；不能选择其他模型。
- **没有内置的服务端速率限制**（见上方部署部分）。
- 项目、历史记录、预设和恢复数据只存在于你的浏览器中：如果清除浏览器
  存储（或更换浏览器/设备），它们就会丢失。请把重要的项目导出为
  `.dialoq.json`。

## 🤝 贡献

请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。简述：fork 仓库、创建分支，在
提交 PR 之前运行 `bun run test` 和 `bun run lint`，然后向 `main` 提交 PR。

## 📄 许可证

[MIT](LICENSE) © 2026 kurokichi-dev.
