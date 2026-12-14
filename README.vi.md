# Dialoq Studio

Đọc bằng: [English](README.md) · [Bahasa Indonesia](README.id.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[Dùng thử ngay → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio là studio Text-to-Speech (TTS) đa giọng nói trên trình duyệt,
được hỗ trợ bởi **Gemini 3.8 Flash TTS**. Viết đoạn hội thoại với tối đa
**3 người nói** (mỗi lần tạo gộp dùng tối đa **2 người nói** — giới hạn của
API Gemini), đặt giọng nói và phong cách nói cho từng người, tạo âm thanh,
rồi nghe và tải về dưới dạng file **WAV (24 kHz, 16-bit mono)**.

> **v1.0.0** — một trang duy nhất, không cần tài khoản, không có máy chủ
> riêng lưu dữ liệu. API key của bạn (Bring Your Own Key) được lưu trong
> `localStorage` của trình duyệt, gửi kèm mỗi yêu cầu tới Cloudflare Pages
> Function của Dialoq, rồi được chuyển tiếp từ đó tới Google; key không
> được lưu trên máy chủ. Dự án, lịch sử và dữ liệu tiếp tục (resume) chỉ nằm
> trong trình duyệt của bạn.

## ✨ Tính năng

- **Giao diện phòng thu** — thanh dàn diễn viên, trình soạn kịch bản lớn và
  deck âm thanh; trên di động, thanh điều hướng dưới chuyển giữa
  Kịch bản | Giọng | Âm thanh (Naskah | Suara | Audio). Người dùng mới có
  phần hướng dẫn ngắn, và nút trợ giúp mở lại phần đó bất cứ lúc nào
- **Nhiều dự án cục bộ** — tạo, mở, đổi tên, nhân bản và xóa dự án, tất cả
  được tự động lưu trong trình duyệt; workspace v0.1.3 của bạn được chuyển
  tự động thành dự án đầu tiên. Dự án xuất/nhập dưới dạng JSON có phiên bản
  (`.dialoq.json`) **không kèm API key**, và file nhập được kiểm tra chặt chẽ
- **Lịch sử tạo âm thanh cục bộ** (IndexedDB) — **12 kết quả gần nhất**, tổng
  tối đa **200 MB**, mục cũ nhất tự động bị dọn; phát, tải lại hoặc xóa bất kỳ
  mục nào
- **Preset nhân vật** — 6 preset có sẵn cộng tối đa 40 preset tự tạo
  (tên + giọng + phong cách), áp dụng được cho bất kỳ người nói nào
- **Hoàn thiện âm thanh cục bộ** — chuẩn hóa peak tới -1 dBFS (khuếch đại tối
  đa +12 dB), cắt khoảng lặng đầu/cuối một cách thận trọng, và fade 10 ms;
  các công tắc nằm trong deck âm thanh, không thêm yêu cầu API, áp dụng cho
  bản xem trước, file gộp và xuất từng lượt
- **Tiếp tục sau khi tải lại trang** — tiến trình tự chia đoạn được giữ trong
  IndexedDB theo từng dự án (khóa bằng dấu vân tay của kịch bản, giọng và
  phong cách), nên kịch bản dài bị gián đoạn vẫn tiếp tục được từ phần chưa
  xong, kể cả sau khi tải lại trang
- **3 người nói** trong một đoạn hội thoại, mỗi người có giọng nói và phong
  cách riêng (mỗi lần tạo gộp dùng tối đa **2 người nói** — giới hạn của API
  Gemini; các lượt liên tiếp của cùng một người nói được gộp tự động)
- **30 giọng nói có sẵn của Gemini**, được nhóm thành **Nữ (14)** và
  **Nam (16)**
- **Vocal tags** — chèn `<chuckle>`, `<sigh>`, `<laugh>`, khoảng dừng, v.v.
  ngay trong kịch bản
- **Phong cách theo từng dòng** — có thể ghi đè phong cách nói cho từng lượt
  trong tab *Parsed Turns*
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
  nói, tạo có tiến trình rồi nối thành một WAV
- **Tốc độ toàn cục 0,75x–1,50x** — xử lý cục bộ giữ nguyên cao độ cho bản xem
  trước, file gộp và xuất từng lượt, không thêm yêu cầu API; mẫu giọng của
  người nói vẫn ở tốc độ bình thường
- **Hủy & giới hạn thời gian** — mỗi phần giới hạn **120 giây** và có thể hủy
  bằng nút **Cancel** ("Batal" trong giao diện tiếng Indonesia)
- **Giao diện tiếng Indonesia | tiếng Anh**, chuyển đổi ở thanh trên cùng
- **132 unit test** — parser, API key, dự án, preset, lịch sử/resume, hoàn
  thiện âm thanh, WAV, generate và server

## 🚀 Cách dùng

1. Lấy API key Gemini miễn phí tại [Google AI Studio](https://aistudio.google.com/apikey).
2. Dán key vào thanh ở đầu trang. Lần đầu dùng? Phần hướng dẫn sẽ dẫn bạn đi
   từng bước, và nút trợ giúp mở lại phần đó.
3. Tạo hoặc mở một dự án, rồi viết đoạn hội thoại trong trình soạn:

   ```
   Speaker 1: Bà ơi, cà phê đắng quá! <short pause> Đường thốt nốt đâu rồi?
   Speaker 2: <chuckle> Bà đã bảo rồi, pha tubruk mới là đúng nhất.
   Speaker 1: Vậy thì bà pha đi. <laugh>
   ```

4. Trên thanh dàn diễn viên, đặt giọng nói có sẵn + phong cách cho từng người
   nói (hoặc áp dụng một preset nhân vật), hoặc phong cách theo từng dòng
   trong tab **Parsed Turns**. Các vocal tags được hỗ trợ: `<short pause>`,
   `<long pause>`, `<chuckle>`, `<sigh>`, `<gasp>`, `<laugh>`, `<breath>`,
   `|mhm|`, `|yeah|`.
5. Nhấn **Generate Audio** trong deck âm thanh → nghe trong trình phát →
   **Download .WAV**. Công tắc tốc độ và hoàn thiện âm thanh cũng nằm trong
   deck, và các kết quả trước vẫn có trong **Lịch sử** (Riwayat).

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
bun run test    # 132 unit test (parser, API key, dự án, preset, lịch sử/resume, hoàn thiện âm thanh, WAV, generate, server)
bun run lint    # tsc --noEmit
```

## ☁️ Deploy (Cloudflare Pages)

1. Kết nối repo này với Cloudflare Pages (framework preset: **Vite**,
   build command `npm run build`, output directory `dist`).
2. Không cần biến môi trường bắt buộc — mỗi người dùng nhập API key của mình
   trên trang (BYOK). Thư mục `functions/api/` tự động trở thành Pages
   Function cho endpoint `/api/generate`.

Endpoint chỉ nhận POST, yêu cầu JSON, giới hạn body ở 256 KiB, từ chối header
`Origin` khác trang, kiểm tra giọng nói và số ký tự, và trả lỗi đã làm sạch
bằng tiếng Indonesia/tiếng Anh. Endpoint **không có rate limit phía máy chủ
tích hợp sẵn**: nếu deploy công khai, hãy thêm rate limiting của Cloudflare ở
phía trước (quy tắc WAF rate limiting cần zone/tên miền riêng, hoặc dùng
binding KV / rate-limiting).

## ⚙️ Cách hoạt động (ngắn gọn)

- `src/utils/transcriptParser.ts` — tách kịch bản thành các lượt theo từng
  người nói, giữ nguyên vocal tags và tạo payload `speechConfig` cho Gemini.
- `functions/api/generate.ts` — Pages Function: kiểm tra yêu cầu (phương
  thức, origin, kích thước body, giọng nói, số ký tự) và làm sạch các lượt,
  rồi gọi `gemini-3.8-flash-tts` (v1beta, `multiSpeakerVoiceConfig`) bằng key
  của người dùng. Phản hồi PCM thô được đóng gói thành WAV 24 kHz 16-bit mono.
  Key không bao giờ được lưu hay ghi log.
- `src/utils/projects.ts` — nhiều dự án cục bộ, tự động lưu, chuyển workspace
  v0.1.3, và nhập/xuất `.dialoq.json` có kiểm tra.
- `src/utils/audioStore.ts` — lịch sử tạo âm thanh trong IndexedDB (12 mục /
  200 MB) và bản ghi resume theo từng dự án.
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — preset nhân vật và
  hoàn thiện âm thanh cục bộ (chuẩn hóa / cắt khoảng lặng / fade).
- `src/utils/apiKeyUtils.ts` — lưu/đọc API key trong `localStorage`.
- `src/utils/generateAudio.ts` — một yêu cầu tạo; nơi gọi áp dụng giới hạn
  120 giây cho mỗi phần và hỗ trợ hủy (AbortController).
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — tự chia đoạn tuần
  tự, nối PCM và xử lý tốc độ WSOLA cục bộ.

## ⚠️ Giới hạn (v1.0.0)

- Tạo âm thanh gộp hỗ trợ tối đa **2 người nói** (giới hạn của API Gemini).
  Kịch bản chỉ có một người nói được tạo tự động ở chế độ single-voice;
  kịch bản có 3 người nói vẫn có thể dùng xuất từng lượt (các file đánh số
  01.wav, 02.wav, ... trong một ZIP).
- Kịch bản giới hạn **15.000 ký tự**. Kịch bản dài dùng nhiều yêu cầu Gemini
  tuần tự, mỗi yêu cầu tối đa khoảng 3.500 ký tự lời nói — vì vậy cũng dùng
  nhiều hạn mức yêu cầu API hơn — và mỗi phần giới hạn **120 giây** (cho từng
  phần, không phải toàn bộ kịch bản).
- Model cố định là `gemini-3.8-flash-tts`; không thể chọn model khác.
- **Không có rate limit phía máy chủ tích hợp sẵn** (xem phần Deploy ở trên).
- Dự án, lịch sử, preset và dữ liệu resume chỉ nằm trong trình duyệt của bạn:
  nếu xóa dữ liệu trình duyệt (hoặc đổi trình duyệt/thiết bị), chúng sẽ mất.
  Hãy xuất các dự án quan trọng thành `.dialoq.json`.

## 🤝 Đóng góp

Xem [CONTRIBUTING.md](CONTRIBUTING.md). Tóm tắt: fork, tạo branch, chạy
`bun run test` và `bun run lint` trước khi mở PR, rồi mở PR vào `main`.

## 📄 Giấy phép

[MIT](LICENSE) © 2026 kurokichi-dev.
