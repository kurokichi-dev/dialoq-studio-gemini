# Dialoq Studio

**面向对话脚本的免费开源 Gemini 多说话人 TTS 工作室 —— 在浏览器中使用
你自己的 API 密钥。**

其他语言版本：[English](README.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini-tts)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[立即体验 → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio 是一款基于浏览器的多说话人文本转语音（TTS）工作室，由
**Gemini 3.8 Flash TTS** 驱动。编写最多包含 **3 位说话人**、**15,000 字符**
的对话脚本，从 **30 种预置声音**中为每位说话人选择声音并设置说话风格，
然后选择合并音频的生成方式：**高效模式**
（Efficient/Hemat，默认，多说话人，最多 2 位，请求更少）或**一致模式**
（Consistent/Konsisten，每个逻辑轮次一个单说话人请求，最多 3 位）。然后
收听并下载为一个合并的 **WAV 文件（24 kHz、16 位单声道）**，或下载包含逐轮
WAV 的 **ZIP**。

> **v1.0.0** — 单页应用，无需账号，没有用于存储数据的自有服务器。
> 这是 BYOK（Bring Your Own Key）：生成使用你自己的 Gemini API 密钥和配额。
> 密钥保存在浏览器的 `localStorage` 中，
> 随每次请求发送到 Dialoq 的 Cloudflare Pages Function，再由那里转发给
> Google；密钥不会存储在服务器上。项目、历史记录和恢复数据只存在于你的
> 浏览器中。

## ✨ 功能

- **两种生成模式** — **高效模式**（Efficient/Hemat，默认）把轮次合并为
  最多 2 位说话人的多说话人自动分段请求，请求更少；**一致模式**
  （Consistent/Konsisten）分别生成每个逻辑轮次，请求中只有该说话人，合并
  音频支持 3 位说话人，并在生成前显示计划的轮次/请求数量。一致模式消耗更多
  配额，也不保证声音完全相同（见下方*生成模式与 Google 配额*）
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
- **刷新后仍可恢复** — 两种模式的生成进度都按项目保存在 IndexedDB 中（以
  模式、脚本、声音和风格的指纹为键），因此中断的脚本即使在页面刷新后也能
  从未完成的请求继续，不会重新生成已保存的部分
- **3 位说话人**同处一段对话，每位说话人都有自己的声音和风格。合并音频在
  **高效模式下最多支持 2 位说话人**（Gemini 的多说话人限制），在**一致模式
  下支持 3 位**；同一说话人的连续行可能会合并为一个逻辑轮次
- **30 个 Gemini 预置声音**，分为**女性（14）**和**男性（16）**两组
- **发声标签** — 可直接在脚本中插入 `<chuckle>`、`<sigh>`、`<laugh>`、
  停顿等
- **按行设置风格** — 可在 *Parsed Turns* 标签页中按轮次覆盖说话风格
- **每位说话人的声音预览** — 生成前先收听所选声音的简短示例
- **对话模板** — 4 个内置模板，另可在浏览器中自行保存最多 20 个模板
- **播放器 + 下载 .WAV** — 收听生成的音频，然后下载为单个合并文件，或使用
  **按轮次导出**，在一个 ZIP 中获得编号文件（01.wav、02.wav、……）；
  按轮次导出也适用于 3 位说话人
- **最多 15,000 字符的自动分段** — 高效模式会按轮次或句子边界把长脚本拆分
  为顺序请求，每个请求最多约 3,500 个朗读字符。一致模式让每个逻辑轮次保持
  独立，只拆分超过约 3,500 个朗读字符的轮次，因此请求数量可能超过轮次数量。
  生成时显示进度，再把各部分合并为一个 WAV
- **全局速度 0.75x–1.50x** — 本地保持音高的处理适用于预览、合并下载和
  按轮次导出，无需额外 API 请求；说话人声音示例仍保持正常速度
- **取消与超时** — 每个部分限制为 **120 秒**，可通过 **Cancel** 按钮取消
  （印尼语界面中为 “Batal”）
- **印尼语 | 英语界面**，可在顶部栏切换
- **单元测试** — 解析器、API 密钥、项目、预设、历史/恢复、生成模式、配额
  （429）指引、音频精修、WAV、生成和服务端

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
5. 在音频控制台中选择**高效模式**（Efficient/Hemat）或**一致模式**
   （Consistent/Konsisten），检查计划的轮次/请求数量，然后点击
   **Generate Audio** → 在播放器中收听 → **Download .WAV**。速度和精修开关
   也在控制台中，过去的结果保留在**历史记录**（Riwayat）里。

## 🎛️ 生成模式与 Google 配额

**高效模式（Efficient/Hemat，默认）。** 轮次会通过自动分段合并为最多约
3,500 个朗读字符的多说话人请求。此模式的合并生成最多可使用 **2 位说话人**，因为这
是 Gemini 多说话人请求接受的数量，这种模式的请求也最少。只有一位说话人的
脚本会自动以单语音模式发送。

**一致模式（Consistent/Konsisten）。** 在多说话人请求中，Gemini 偶尔会在
内部的说话人边界调换或改变声音。一致模式干脆不让其他说话人进入请求：每个
逻辑轮次都作为自己的单说话人请求生成，只配置该说话人。同一说话人的连续
脚本行可能会先合并为一个逻辑轮次。这样也让**合并音频可以使用 3 位说话
人**。超过约 3,500 个朗读字符的轮次会在该轮次内部拆分，因此请求数量可能
高于轮次数量；生成前，控制台会显示准确的计划轮次和请求数量。

一致模式的请求按顺序运行，在一个新请求成功后、下一个新请求之前有
**1 秒延迟**（从恢复数据还原的部分会跳过）。轮次之间的目标是**边界静音
总计 280 ms**：只补上不足的部分，因此音频中已有的静音不会被加倍或裁剪，
原本更长的停顿会保持原样。同一长轮次的各部分直接合并。进度按项目保存在
IndexedDB 中以便恢复，速度和精修仍在本地处理，无需额外 API 请求。一致模式
能防止其他说话人进入请求，但**不**保证声音完全相同：音色和韵律在请求之间
仍可能略有差异。

**配额与 429。** 一致模式可能发出多得多的请求，因此配额消耗也可能快得多。
Google 的每分钟请求数（RPM）、每天请求数（RPD）和 token 限制因项目和套餐
而异；Dialoq 不会为你的密钥编造限制。请在
[Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days)
查看你自己的限制。同样的指引也适用于高效模式。遇到 429 时，生成会干净地
停止，**不会自动重试**，并显示此浏览器中已保存的请求数量（X/Y）和完整
轮次数量：

- **每分钟限制：**如果 Google 给出等待时间，应用会显示倒计时；如果没有，
  请稍等片刻后恢复一次，不要反复点击。
- **token 限制：**等待限制恢复，或缩短脚本（编辑脚本会丢弃已保存的部分）。
  高效模式请求更少，但 token 数量相近，因此不一定能越过这一限制。
- **每日限制：**根据 Google 的文档，每天请求数（RPD）限制会在**太平洋时间
  午夜**重置。这一重置说明针对的是每天请求数，不是 token 限制。
- **未知限制：**Google 没有说明达到了哪项限制；请查看
  [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days)，
  不要反复重试。

如果已保存的部分从开头起连续无缺口，你可以用当前速度和精修下载那段部分
音频，之后再继续其余部分。按轮次导出遇到 429 也会停止且不自动重试；已经
成功的轮次会保留并下载在 ZIP 中。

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
git clone https://github.com/kurokichi-dev/dialoq-studio-gemini-tts.git
cd dialoq-studio-gemini-tts
bun install     # 或：npm install
bun run dev     # 打开 http://localhost:3000
```

开发模式已将 `/api/generate` 代理到本地 Cloudflare Pages Function，因此
无需部署即可直接生成。

```bash
bun run build   # 构建生产版本到 dist/
bun run test    # 单元测试（解析器、API 密钥、项目、预设、历史/恢复、生成模式、429 指引、音频精修、WAV、生成、服务端）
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
  请求体大小、声音、字符数）并清理轮次，然后根据请求以单说话人或多说话人
  配置，使用用户的密钥调用 `gemini-3.8-flash-tts`（v1beta）。原始 PCM
  响应会被封装为 24 kHz 16 位单声道 WAV，返回给客户端的只有经清理的 429
  元数据（限制类型、等待时间、报告的限制）。密钥绝不会被存储或记录日志。
- `src/utils/projects.ts` — 多个本地项目、自动保存、v0.1.3 工作区迁移，
  以及带校验的 `.dialoq.json` 导入/导出。
- `src/utils/audioStore.ts` — IndexedDB 生成历史（12 条 / 200 MB）和按项目
  的恢复记录。
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — 角色预设和本地
  精修（归一化 / 裁剪静音 / 淡入淡出）。
- `src/utils/apiKeyUtils.ts` — 在 `localStorage` 中保存/读取 API 密钥。
- `src/utils/generateAudio.ts` — 单次生成请求；调用方为每个部分应用 120 秒
  超时和取消（AbortController）。
- `src/utils/generationMode.ts` / `src/utils/rateLimitGuidance.ts` — 高效/
  一致模式的请求计划、一致模式的 1 秒延迟、轮次间静音总计 280 ms 的目标、
  部分音频合并和 429 指引。
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — 顺序自动分段、PCM
  合并（在边界只补上不足的静音）和本地 WSOLA 速度处理。

## ⚠️ 限制（v1.0.0）

- **高效模式**在合并音频中最多支持 **2 位说话人**（Gemini 的多说话人
  限制）。**一致模式**通过在单说话人请求中生成每个逻辑轮次来支持 **3 位**，
  按轮次导出（编号文件 01.wav、02.wav、……打包在一个 ZIP 中）也支持 3 位。
  一致模式不保证声音完全相同：音色和韵律在请求之间可能略有差异。
- 脚本限制为 **15,000 字符**，每个请求最多约 3,500 个朗读字符，限制为
  **120 秒**（按请求计算，不是整个脚本）。一致模式每个逻辑轮次至少发出一个
  请求——长轮次被拆分时更多——因此请在
  [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days)
  查看计划数量和你自己的 RPM/RPD/token 限制；限制因项目和套餐而异。
- 模型固定为 `gemini-3.8-flash-tts`；不能选择其他模型。
- **没有内置的服务端速率限制**（见上方部署部分）。上方的 429 指引说的是
  Google 对你密钥的配额，不是 Dialoq 的限制。
- 项目、历史记录、预设和恢复数据只存在于你的浏览器中：如果清除浏览器
  存储（或更换浏览器/设备），它们就会丢失。请把重要的项目导出为
  `.dialoq.json`。

## 🤝 贡献

请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。简述：fork 仓库、创建分支，在
提交 PR 之前运行 `bun run test` 和 `bun run lint`，然后向 `main` 提交 PR。

## 📄 许可证

[MIT](LICENSE) © 2026 kurokichi-dev.
