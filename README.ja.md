# Dialoq Studio

他の言語で読む: [English](README.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-0.1.3%20Beta-blue)](https://dialoq-studio.pages.dev)

**[今すぐ試す → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio は、**Gemini 3.8 Flash TTS** を搭載したブラウザ上の
マルチスピーカー Text-to-Speech (TTS) スタジオです。最大 **3 人のスピーカー**
のスロットで会話を書き（1 回の生成では最大 **2 人のスピーカー**まで —
Gemini API の制限）、各スピーカーの声と話し方を設定し、生成して、結果を
**WAV ファイル（24 kHz、16-bit モノラル）**として聴いてダウンロードできます。

> **Beta v0.1.3** — シングルページ、アカウント不要、データを保存する独自
> サーバーはありません。あなたの API キー（Bring Your Own Key）はブラウザの
> `localStorage` にのみ保存され、Google に直接送信されます。サーバーに
> 保存されることは決してありません。

## ✨ 機能

- **3 人のスピーカー**による会話、それぞれに独自の声とスタイル
  （1 回の生成では最大 **2 人のスピーカー**まで — Gemini API の制限。
  同じスピーカーの連続ターンは自動的に結合されます）
- **30 種類の Gemini プリビルトボイス**、**女性（14）**と**男性（16）**に分類
- **ボーカルタグ** — `<chuckle>`、`<sigh>`、`<laugh>`、ポーズなどを
  スクリプトに直接挿入
- **行ごとのスタイル** — *Parsed Turns* タブでターンごとに話し方を
  上書き可能
- **自動保存** — スクリプトとスピーカー設定はブラウザに自動保存され、
  誤ってページを更新しても安全
- **スピーカーごとのボイスプレビュー** — 生成前に選択した声の短いサンプル
  を確認可能
- **会話テンプレート** — 組み込み 4 種類に加え、ブラウザに最大 20 件まで
  自分で保存可能
- **プレイヤー + .WAV ダウンロード** — 生成した音声を聴いて、1 つの結合
  ファイルとしてダウンロードするか、**ターン別エクスポート**で番号付き
  ファイル（01.wav、02.wav、…）を 1 つの ZIP で取得可能。ターン別
  エクスポートは 3 人のスピーカーでも使えます
- **最大 15,000 文字の自動分割** — 長いスクリプトをターンまたは文の境界で、
  1 リクエストあたり発話テキスト約 3,500 文字までの順次リクエストに分割
  し、進捗表示付きで生成して 1 つの WAV に結合。失敗やキャンセルの後は、
  完了済み部分を作り直さず未完了部分から再開可能
- **全体速度 0.75x–1.50x** — ピッチを保つローカル処理をプレビュー、結合
  ダウンロード、ターン別エクスポートに適用し、追加 API リクエストなし。
  スピーカーのボイスサンプルは通常速度のままです
- **キャンセルとタイムアウト** — 各部分は **120 秒**までで、**Cancel**
  ボタン（UI では "Batal"）でキャンセル可能
- **87 個のユニットテスト** — パーサー、API キー、ワークスペース、WAV、
  生成、サーバー

## 🚀 使い方

1. [Google AI Studio](https://aistudio.google.com/apikey) で無料の Gemini API
   キーを取得します。
2. ページ上部のバーにキーを貼り付けます。
3. 次の形式で会話を書きます。

   ```
   Speaker 1: おばあちゃん、このコーヒー苦すぎるよ！<short pause> 黒糖はどこ？
   Speaker 2: <chuckle> 言ったでしょ、tubruk（トゥブルック）が一番正しいのよ。
   Speaker 1: じゃあおばあちゃんが作ってよ。<laugh>
   ```

4. 各スピーカーのプリビルトボイスとスタイル、または **Parsed Turns** タブで
   行ごとのスタイルを設定します。対応するボーカルタグ: `<short pause>`、
   `<long pause>`、`<chuckle>`、`<sigh>`、`<gasp>`、`<laugh>`、`<breath>`、
   `|mhm|`、`|yeah|`。
5. **Generate Audio** を押す → プレイヤーで聴く → **Download .WAV**。

## 🎙️ ボイス一覧

Gemini ドキュメントのカテゴリに基づく 30 種類のプリビルトボイス。
デフォルト: Speaker 1 = **Puck**、Speaker 2 = **Leda**、
Speaker 3 = **Charon**。

**女性（14）:** Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina,
Erinome, Laomedeia, Achernar, Gacrux, Pulcherrima, Vindemiatrix, Sulafat.

**男性（16）:** Puck, Charon, Fenrir, Orus, Enceladus, Iapetus, Umbriel,
Algieba, Algenib, Rasalgethi, Alnilam, Schedar, Achird, Zubenelgenubi,
Sadachbia, Sadaltager.

## 💻 ローカルで実行

```bash
bun install     # または: npm install
bun run dev     # http://localhost:3000 を開く
```

開発モードでは `/api/generate` がローカルの Cloudflare Pages Function に
プロキシされるため、デプロイなしですぐに生成できます。

```bash
bun run build   # dist/ にプロダクションビルド
bun test        # 87 個のユニットテスト（パーサー、API キー、ワークスペース、WAV、生成、サーバー）
bun run lint    # tsc --noEmit
```

## ☁️ デプロイ（Cloudflare Pages）

1. このリポジトリを Cloudflare Pages に接続します（フレームワーク
   プリセット: **Vite**、ビルドコマンド `npm run build`、出力ディレクトリ
   `dist`）。
2. 必須の環境変数はありません — 各ユーザーがページ上で自分の API キーを
   入力します（BYOK）。`functions/api/` フォルダは自動的に
   `/api/generate` エンドポイントの Pages Function になります。

## ⚙️ 仕組み（概要）

- `src/utils/transcriptParser.ts` — スクリプトをスピーカーごとのターンに
  分割し、ボーカルタグを保持して Gemini の `speechConfig` ペイロードを
  構築します。
- `functions/api/generate.ts` — Pages Function: キーとボイスを検証し、
  ターンをサニタイズしてから `gemini-3.8-flash-tts`（v1beta、
  `multiSpeakerVoiceConfig`）を呼び出します。生の PCM レスポンスは 24 kHz
  16-bit モノラル WAV に変換されます。
- `src/utils/workspaceStorage.ts` — スクリプトとスピーカー設定を自動保存
  します。
- `src/utils/apiKeyUtils.ts` — API キーを `localStorage` に保存・読み込み
  します。
- `src/utils/generateAudio.ts` — 1 回の生成リクエスト。呼び出し側が部分
  ごとに 120 秒のタイムアウトとキャンセルを適用します。
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — 順次自動分割、
  PCM 結合、ローカル WSOLA 速度処理。

## ⚠️ 制限事項（Beta v0.1.3）

- 音声は会話全体の結合ファイル 1 つとしてダウンロードすることも、ターンごとに番号付きファイル（01.wav、02.wav、…）として 1 つの ZIP にまとめてダウンロードすることもできます。
- 結合生成では最大 **2 人のスピーカー**まで（Gemini API の制限）。
  1 人だけのスクリプトはシングルボイスモードで自動的に生成され、
  3 人のスクリプトでもターン別エクスポートが使えます。
- スクリプトは **15,000 文字**まで。長いスクリプトは、1 リクエストあたり
  発話テキスト約 3,500 文字までの複数のリクエストを順番に使うため、API
  リクエストのクォータも多く消費します。各部分は **120 秒**までです
  （スクリプト全体ではなく部分ごと）。
- モデルは `gemini-3.8-flash-tts` にハードコードされており、他のモデルは
  まだ選択できません。
- `/api/generate` エンドポイントにレート制限はありません。共有キーで公開
  デプロイする場合は追加の保護なしに行わないでください。

## 🤝 コントリビューション

[CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。概要: フォークして
ブランチを作成し、PR を開く前に `bun test` と `tsc --noEmit` を実行して
から、`main` への PR を開きます。

## 📄 ライセンス

[MIT](LICENSE) © 2026 kurokichi-dev.
