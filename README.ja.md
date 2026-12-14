# Dialoq Studio

他の言語で読む: [English](README.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[今すぐ試す → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio は、**Gemini 3.8 Flash TTS** を搭載したブラウザ上の
マルチスピーカー Text-to-Speech (TTS) スタジオです。最大 **3 人のスピーカー**
のスロットで会話を書き（結合生成 1 回では最大 **2 人のスピーカー**まで —
Gemini API の制限）、各スピーカーの声と話し方を設定し、生成して、結果を
**WAV ファイル（24 kHz、16-bit モノラル）**として聴いてダウンロードできます。

> **v1.0.0** — シングルページ、アカウント不要、データを保存する独自
> サーバーはありません。あなたの API キー（Bring Your Own Key）はブラウザの
> `localStorage` に保存され、リクエストごとに Dialoq の Cloudflare Pages
> Function へ送信されて、そこから Google へ転送されます。サーバーに保存
> されることはありません。プロジェクト、履歴、再開用データはあなたの
> ブラウザ内にのみ存在します。

## ✨ 機能

- **レコーディングルーム UI** — キャストレール、大きなスクリプトエディタ、
  オーディオデッキ。モバイルでは下部ナビでスクリプト｜ボイス｜オーディオ
  （Naskah｜Suara｜Audio）を切り替えます。新規ユーザーには短い
  オンボーディングが表示され、ヘルプボタンでいつでも再表示できます
- **複数のローカルプロジェクト** — 作成、オープン、名前変更、複製、削除が
  でき、すべてブラウザに自動保存されます。v0.1.3 のワークスペースは最初の
  プロジェクトへ自動移行します。プロジェクトは **API キーを含まない**
  バージョン付き JSON（`.dialoq.json`）でエクスポート／インポートでき、
  インポートは厳密に検証されます
- **ローカル生成履歴**（IndexedDB）— **直近 12 件**、合計最大 **200 MB**。
  最も古いものから自動的に整理され、再生、再ダウンロード、削除ができます
- **キャラクタープリセット** — 組み込み 6 件に加え、自分で最大 40 件まで
  （名前＋声＋スタイル）作成でき、どのスピーカー枠にも適用できます
- **ローカル音声フィニッシング** — -1 dBFS へのピークノーマライズ（ゲイン
  上昇は最大 +12 dB）、冒頭／末尾の無音の控えめなトリミング、10 ms の
  フェード。切り替えはオーディオデッキにあり、追加 API リクエストなしで、
  プレビュー、結合ダウンロード、ターン別エクスポートに適用されます
- **リロードに強い再開** — 自動分割の進捗はプロジェクトごとに IndexedDB に
  保持されるため（スクリプト、声、スタイルのフィンガープリントで紐付け）、
  中断した長いスクリプトもページ更新後に未完了部分から続けられます
- **3 人のスピーカー**による会話、それぞれに独自の声とスタイル
  （結合生成では最大 **2 人のスピーカー**まで — Gemini API の制限。
  同じスピーカーの連続ターンは自動的に結合されます）
- **30 種類の Gemini プリビルトボイス**、**女性（14）**と**男性（16）**に分類
- **ボーカルタグ** — `<chuckle>`、`<sigh>`、`<laugh>`、ポーズなどを
  スクリプトに直接挿入
- **行ごとのスタイル** — *Parsed Turns* タブでターンごとに話し方を
  上書き可能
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
  し、進捗表示付きで生成して 1 つの WAV に結合します
- **全体速度 0.75x–1.50x** — ピッチを保つローカル処理をプレビュー、結合
  ダウンロード、ターン別エクスポートに適用し、追加 API リクエストなし。
  スピーカーのボイスサンプルは通常速度のままです
- **キャンセルとタイムアウト** — 各部分は **120 秒**までで、**Cancel**
  ボタン（インドネシア語 UI では "Batal"）でキャンセル可能
- **インドネシア語｜英語インターフェース** — 上部バーで切り替え可能
- **132 個のユニットテスト** — パーサー、API キー、プロジェクト、
  プリセット、履歴／再開、フィニッシング、WAV、生成、サーバー

## 🚀 使い方

1. [Google AI Studio](https://aistudio.google.com/apikey) で無料の Gemini API
   キーを取得します。
2. ページ上部のバーにキーを貼り付けます。初めての場合はオンボーディングが
   案内し、ヘルプボタンで再表示できます。
3. プロジェクトを作成または開き、エディタに会話を書きます。

   ```
   Speaker 1: おばあちゃん、このコーヒー苦すぎるよ！<short pause> 黒糖はどこ？
   Speaker 2: <chuckle> 言ったでしょ、tubruk（トゥブルック）が一番正しいのよ。
   Speaker 1: じゃあおばあちゃんが作ってよ。<laugh>
   ```

4. キャストレールで各スピーカーのプリビルトボイスとスタイルを設定する
   （またはキャラクタープリセットを適用する）か、**Parsed Turns** タブで
   行ごとのスタイルを設定します。対応するボーカルタグ: `<short pause>`、
   `<long pause>`、`<chuckle>`、`<sigh>`、`<gasp>`、`<laugh>`、`<breath>`、
   `|mhm|`、`|yeah|`。
5. オーディオデッキの **Generate Audio** を押す → プレイヤーで聴く →
   **Download .WAV**。速度とフィニッシングの切り替えもデッキにあり、
   過去の結果は**履歴**（Riwayat）に残ります。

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
bun run test    # 132 個のユニットテスト（パーサー、API キー、プロジェクト、プリセット、履歴／再開、フィニッシング、WAV、生成、サーバー）
bun run lint    # tsc --noEmit
```

## ☁️ デプロイ（Cloudflare Pages）

1. このリポジトリを Cloudflare Pages に接続します（フレームワーク
   プリセット: **Vite**、ビルドコマンド `npm run build`、出力ディレクトリ
   `dist`）。
2. 必須の環境変数はありません — 各ユーザーがページ上で自分の API キーを
   入力します（BYOK）。`functions/api/` フォルダは自動的に
   `/api/generate` エンドポイントの Pages Function になります。

エンドポイントは POST のみを受け付け、JSON を必須とし、リクエストボディを
256 KiB までに制限し、クロスサイトの `Origin` ヘッダーを拒否し、ボイスと
文字数を検証して、インドネシア語／英語のサニタイズ済みエラーを返します。
**サーバー側の組み込みレート制限はありません**。公開デプロイする場合は、
手前に Cloudflare のレート制限を追加してください（WAF レート制限ルールには
自分のゾーン／ドメインが必要で、または KV／レート制限バインディングを
使います）。

## ⚙️ 仕組み（概要）

- `src/utils/transcriptParser.ts` — スクリプトをスピーカーごとのターンに
  分割し、ボーカルタグを保持して Gemini の `speechConfig` ペイロードを
  構築します。
- `functions/api/generate.ts` — Pages Function: リクエスト（メソッド、
  オリジン、ボディサイズ、ボイス、文字数）を検証し、ターンをサニタイズ
  してから、ユーザーのキーで `gemini-3.8-flash-tts`（v1beta、
  `multiSpeakerVoiceConfig`）を呼び出します。生の PCM レスポンスは 24 kHz
  16-bit モノラル WAV に変換されます。キーが保存・ログ記録されることは
  ありません。
- `src/utils/projects.ts` — 複数のローカルプロジェクト、自動保存、v0.1.3
  ワークスペース移行、検証付き `.dialoq.json` インポート／エクスポート。
- `src/utils/audioStore.ts` — IndexedDB の生成履歴（12 件／200 MB）と
  プロジェクトごとの再開レコード。
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — キャラクター
  プリセットとローカルフィニッシング（ノーマライズ／無音トリミング／
  フェード）。
- `src/utils/apiKeyUtils.ts` — API キーを `localStorage` に保存・読み込み
  します。
- `src/utils/generateAudio.ts` — 1 回の生成リクエスト。呼び出し側が部分
  ごとに 120 秒のタイムアウトとキャンセルを適用します。
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — 順次自動分割、
  PCM 結合、ローカル WSOLA 速度処理。

## ⚠️ 制限事項（v1.0.0）

- 結合生成では最大 **2 人のスピーカー**まで（Gemini API の制限）。
  1 人だけのスクリプトはシングルボイスモードで自動的に生成され、
  3 人のスクリプトでもターン別エクスポート（番号付きファイル 01.wav、
  02.wav、… を 1 つの ZIP に）が使えます。
- スクリプトは **15,000 文字**まで。長いスクリプトは、1 リクエストあたり
  発話テキスト約 3,500 文字までの複数の Gemini リクエストを順番に使う
  ため、API リクエストのクォータも多く消費します。各部分は **120 秒**まで
  です（スクリプト全体ではなく部分ごと）。
- モデルは `gemini-3.8-flash-tts` に固定されており、他のモデルは
  選択できません。
- **サーバー側の組み込みレート制限はありません**（上記のデプロイ参照）。
- プロジェクト、履歴、プリセット、再開用データはあなたのブラウザ内にのみ
  存在します。ブラウザのストレージを消去すると（またはブラウザ／端末を
  変えると）失われます。大切なプロジェクトは `.dialoq.json` として
  エクスポートしてください。

## 🤝 コントリビューション

[CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。概要: フォークして
ブランチを作成し、PR を開く前に `bun run test` と `bun run lint` を実行して
から、`main` への PR を開きます。

## 📄 ライセンス

[MIT](LICENSE) © 2026 kurokichi-dev.
