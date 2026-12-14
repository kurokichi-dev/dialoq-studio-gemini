# Dialoq Studio

Đọc bằng: [English](README.md) · [Bahasa Indonesia](README.id.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-0.1.3%20Beta-blue)](https://dialoq-studio.pages.dev)

**[Dùng thử ngay → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio là studio Text-to-Speech (TTS) đa giọng nói trên trình duyệt,
được hỗ trợ bởi **Gemini 3.8 Flash TTS**. Viết đoạn hội thoại với tối đa
**3 người nói** (mỗi lần tạo dùng tối đa **2 người nói** — giới hạn của API
Gemini), đặt giọng nói và phong cách nói cho từng người, tạo âm thanh,
rồi nghe và tải về dưới dạng file **WAV (24 kHz, 16-bit mono)**.

> **Beta v0.1.3** — một trang duy nhất, không cần tài khoản, không có máy chủ
> riêng lưu dữ liệu. API key của bạn (Bring Your Own Key) chỉ được lưu trong
> `localStorage` của trình duyệt và gửi trực tiếp tới Google — không bao giờ
> được lưu trên máy chủ.

## ✨ Tính năng

- **3 người nói** trong một đoạn hội thoại, mỗi người có giọng nói và phong
  cách riêng (mỗi lần tạo dùng tối đa **2 người nói** — giới hạn của API
  Gemini; các lượt liên tiếp của cùng một người nói được gộp tự động)
- **30 giọng nói có sẵn của Gemini**, được nhóm thành **Nữ (14)** và
  **Nam (16)**
- **Vocal tags** — chèn `<chuckle>`, `<sigh>`, `<laugh>`, khoảng dừng, v.v.
  ngay trong kịch bản
- **Phong cách theo từng dòng** — có thể ghi đè phong cách nói cho từng lượt
  trong tab *Parsed Turns*
- **Tự động lưu** — kịch bản và cài đặt người nói được lưu tự động trong
  trình duyệt, an toàn khi vô tình tải lại trang
- **Nghe thử giọng cho từng người nói** — nghe một mẫu ngắn của giọng đã
  chọn trước khi tạo
- **Mẫu hội thoại** — 4 mẫu có sẵn, cộng tối đa 20 mẫu bạn tự lưu trong
  trình duyệt
- **Trình phát + Tải .WAV** — nghe âm thanh đã tạo rồi tải về dưới dạng một
  file gộp, hoặc dùng **xuất từng lượt** để nhận các file đánh số
  (01.wav, 02.wav, ...) trong một ZIP — xuất từng lượt cũng dùng được với
  3 người nói
- **Tự chia đoạn tối đa 15.000 ký tự** — kịch bản dài được chia tại lượt hoặc
  câu thành các yêu cầu tuần tự, mỗi yêu cầu tối đa khoảng 3.500 ký tự lời
  nói, tạo có tiến trình rồi nối thành một WAV; sau lỗi hoặc hủy, có thể
  tiếp tục từ phần chưa xong mà không tạo lại các phần đã hoàn thành
- **Tốc độ toàn cục 0,75x–1,50x** — xử lý cục bộ giữ nguyên cao độ cho bản xem
  trước, file gộp và xuất từng lượt, không thêm yêu cầu API; mẫu giọng của
  người nói vẫn ở tốc độ bình thường
- **Hủy & giới hạn thời gian** — mỗi phần giới hạn **120 giây** và có thể hủy
  bằng nút **Cancel** ("Batal" trong giao diện)
- **87 unit test** — parser, API key, workspace, WAV, generate và server

## 🚀 Cách dùng

1. Lấy API key Gemini miễn phí tại [Google AI Studio](https://aistudio.google.com/apikey).
2. Dán key vào thanh ở đầu trang.
3. Viết đoạn hội thoại theo định dạng sau:

   ```
   Speaker 1: Bà ơi, cà phê đắng quá! <short pause> Đường thốt nốt đâu rồi?
   Speaker 2: <chuckle> Bà đã bảo rồi, pha tubruk mới là đúng nhất.
   Speaker 1: Vậy thì bà pha đi. <laugh>
   ```

4. Đặt giọng nói có sẵn + phong cách cho từng người nói, hoặc phong cách theo
   từng dòng trong tab **Parsed Turns**. Các vocal tags được hỗ trợ:
   `<short pause>`, `<long pause>`, `<chuckle>`, `<sigh>`, `<gasp>`,
   `<laugh>`, `<breath>`, `|mhm|`, `|yeah|`.
5. Nhấn **Generate Audio** → nghe trong trình phát → **Download .WAV**.

## 🎙️ Danh sách giọng nói

30 giọng nói có sẵn của Gemini, được nhóm theo danh mục trong tài liệu Gemini.
Mặc định: Speaker 1 = **Puck**, Speaker 2 = **Leda**,
Speaker 3 = **Charon**.

**Nữ (14):** Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina,
Erinome, Laomedeia, Achernar, Gacrux, Pulcherrima, Vindemiatrix, Sulafat.

**Nam (16):** Puck, Charon, Fenrir, Orus, Enceladus, Iapetus, Umbriel,
Algieba, Algenib, Rasalgethi, Alnilam, Schedar, Achird, Zubenelgenubi,
Sadachbia, Sadaltager.

## 💻 Chạy trên máy

```bash
bun install     # hoặc: npm install
bun run dev     # mở http://localhost:3000
```

Chế độ dev đã proxy `/api/generate` tới Cloudflare Pages Function trên máy,
nên tạo âm thanh hoạt động ngay mà không cần deploy.

```bash
bun run build   # build production vào dist/
bun test        # 87 unit test (parser, API key, workspace, WAV, generate, server)
bun run lint    # tsc --noEmit
```

## ☁️ Deploy (Cloudflare Pages)

1. Kết nối repo này với Cloudflare Pages (framework preset: **Vite**,
   build command `npm run build`, output directory `dist`).
2. Không cần biến môi trường bắt buộc — mỗi người dùng nhập API key của mình
   trên trang (BYOK). Thư mục `functions/api/` tự động trở thành Pages
   Function cho endpoint `/api/generate`.

## ⚙️ Cách hoạt động (ngắn gọn)

- `src/utils/transcriptParser.ts` — tách kịch bản thành các lượt theo từng
  người nói, giữ nguyên vocal tags và tạo payload `speechConfig` cho Gemini.
- `functions/api/generate.ts` — Pages Function: xác thực key + xác thực giọng
  nói + làm sạch các lượt, rồi gọi `gemini-3.8-flash-tts` (v1beta,
  `multiSpeakerVoiceConfig`). Phản hồi PCM thô được đóng gói thành WAV 24 kHz
  16-bit mono.
- `src/utils/workspaceStorage.ts` — tự động lưu kịch bản + cài đặt người nói.
- `src/utils/apiKeyUtils.ts` — lưu/đọc API key trong `localStorage`.
- `src/utils/generateAudio.ts` — một yêu cầu tạo; nơi gọi áp dụng giới hạn
  120 giây cho mỗi phần và hỗ trợ hủy (AbortController).
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — tự chia đoạn tuần
  tự, nối PCM và xử lý tốc độ WSOLA cục bộ.

## ⚠️ Giới hạn (Beta v0.1.3)

- Âm thanh có thể tải xuống dưới dạng một file duy nhất cho toàn bộ đoạn hội thoại, hoặc từng lượt dưới dạng các file được đánh số (01.wav, 02.wav, ...) đóng gói trong một file ZIP.
- Tạo âm thanh gộp hỗ trợ tối đa **2 người nói** (giới hạn của API Gemini).
  Kịch bản chỉ có một người nói được tạo tự động ở chế độ single-voice;
  kịch bản có 3 người nói vẫn có thể dùng xuất từng lượt.
- Kịch bản giới hạn **15.000 ký tự**. Kịch bản dài dùng nhiều yêu cầu tuần
  tự, mỗi yêu cầu tối đa khoảng 3.500 ký tự lời nói — vì vậy cũng dùng nhiều
  hạn mức yêu cầu API hơn — và mỗi phần giới hạn **120 giây** (cho từng phần,
  không phải toàn bộ kịch bản).
- Model được cố định là `gemini-3.8-flash-tts`; chưa thể chọn model khác.
- Endpoint `/api/generate` không có rate limit; đừng deploy công khai mà
  không có biện pháp bảo vệ bổ sung nếu key được dùng chung.

## 🤝 Đóng góp

Xem [CONTRIBUTING.md](CONTRIBUTING.md). Tóm tắt: fork, tạo branch, chạy
`bun test` và `tsc --noEmit` trước khi mở PR, rồi mở PR vào `main`.

## 📄 Giấy phép

[MIT](LICENSE) © 2026 kurokichi-dev.
