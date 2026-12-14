# Dialoq Studio

**Studio TTS Gemini đa giọng nói, miễn phí và mã nguồn mở, cho kịch bản
hội thoại — ngay trên trình duyệt, dùng API key của chính bạn.**

Đọc bằng: [English](README.md) · [Bahasa Indonesia](README.id.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini-tts)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[Dùng thử ngay → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio là studio Text-to-Speech (TTS) đa giọng nói trên trình duyệt,
được hỗ trợ bởi **Gemini 3.8 Flash TTS**. Viết kịch bản hội thoại với tối đa
**3 người nói** và **15.000 ký tự**, chọn giọng từ **30 giọng có sẵn** và đặt
phong cách nói cho từng người, rồi chọn
cách tạo âm thanh gộp: **Tiết kiệm** (Efficient/Hemat, mặc định, đa giọng,
tối đa 2 người nói, ít yêu cầu hơn) hoặc **Nhất quán** (Consistent/Konsisten,
mỗi lượt logic trong một yêu cầu một giọng riêng, tối đa 3 người nói). Sau đó
nghe và tải về dưới dạng một file **WAV (24 kHz, 16-bit mono)** hoặc các file
WAV theo từng lượt trong một file **ZIP**.

> **v1.0.0** — một trang duy nhất, không cần tài khoản, không có máy chủ
> riêng lưu dữ liệu. Đây là BYOK (Bring Your Own Key): việc tạo âm thanh dùng
> API key và hạn mức Gemini của chính bạn. API key được lưu trong
> `localStorage` của trình duyệt, gửi kèm mỗi yêu cầu tới Cloudflare Pages
> Function của Dialoq, rồi được chuyển tiếp từ đó tới Google; key không
> được lưu trên máy chủ. Dự án, lịch sử và dữ liệu tiếp tục (resume) chỉ nằm
> trong trình duyệt của bạn.

## ✨ Tính năng

- **Hai chế độ tạo** — **Tiết kiệm** (Efficient/Hemat, mặc định) gom các lượt
  thành yêu cầu tự chia đoạn đa giọng cho tối đa 2 người nói và dùng ít yêu
  cầu hơn; **Nhất quán** (Consistent/Konsisten) tạo từng lượt logic riêng với
  chỉ người nói đó trong yêu cầu, hỗ trợ 3 người nói trong âm thanh gộp, và
  hiển thị số lượt/yêu cầu đã lên kế hoạch trước khi tạo. Nhất quán dùng nhiều
  hạn mức hơn và không bảo đảm giọng giống hệt nhau (xem *Chế độ tạo và hạn
  mức Google* bên dưới)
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
- **Tiếp tục sau khi tải lại trang** — tiến trình tạo ở cả hai chế độ được giữ
  trong IndexedDB theo từng dự án (khóa bằng dấu vân tay của chế độ, kịch bản,
  giọng và phong cách), nên kịch bản bị gián đoạn vẫn tiếp tục được từ các yêu
  cầu chưa xong, kể cả sau khi tải lại trang, mà không tạo lại phần đã lưu
- **3 người nói** trong một đoạn hội thoại, mỗi người có giọng nói và phong
  cách riêng. Âm thanh gộp hỗ trợ tối đa **2 người nói ở chế độ Tiết kiệm**
  (giới hạn đa giọng của Gemini) và **3 người nói ở chế độ Nhất quán**; các
  dòng liên tiếp của cùng một người nói có thể được gộp thành một lượt logic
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
- **Tự chia đoạn tối đa 15.000 ký tự** — chế độ Tiết kiệm chia kịch bản dài
  tại lượt hoặc câu thành các yêu cầu tuần tự, mỗi yêu cầu tối đa khoảng 3.500
  ký tự lời nói. Chế độ Nhất quán giữ từng lượt logic riêng và chỉ chia lượt
  dài hơn khoảng 3.500 ký tự lời nói, nên số yêu cầu có thể vượt số lượt.
  Tiến trình được hiển thị rồi các phần được nối thành một WAV
- **Tốc độ toàn cục 0,75x–1,50x** — xử lý cục bộ giữ nguyên cao độ cho bản xem
  trước, file gộp và xuất từng lượt, không thêm yêu cầu API; mẫu giọng của
  người nói vẫn ở tốc độ bình thường
- **Hủy & giới hạn thời gian** — mỗi phần giới hạn **120 giây** và có thể hủy
  bằng nút **Cancel** ("Batal" trong giao diện tiếng Indonesia)
- **Giao diện tiếng Indonesia | tiếng Anh**, chuyển đổi ở thanh trên cùng
- **Unit test** — parser, API key, dự án, preset, lịch sử/resume, chế độ tạo,
  hướng dẫn hạn mức (429), hoàn thiện âm thanh, WAV, generate và server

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
5. Trong deck âm thanh, chọn **Tiết kiệm** (Efficient/Hemat) hoặc **Nhất quán**
   (Consistent/Konsisten) và kiểm tra số lượt/yêu cầu đã lên kế hoạch, rồi
   nhấn **Generate Audio** → nghe trong trình phát → **Download .WAV**. Công
   tắc tốc độ và hoàn thiện âm thanh cũng nằm trong deck, và các kết quả trước
   vẫn có trong **Lịch sử** (Riwayat).

## 🎛️ Chế độ tạo và hạn mức Google

**Tiết kiệm (Efficient/Hemat, mặc định).** Các lượt được gom bằng tự chia đoạn
thành yêu cầu đa giọng tối đa khoảng 3.500 ký tự lời nói. Ở chế độ này, một lần
tạo gộp dùng tối đa **2 người nói**, vì đó là số mà một yêu cầu đa giọng của Gemini chấp
nhận, và chế độ này dùng ít yêu cầu nhất. Kịch bản một người nói tự động được
gửi ở chế độ một giọng.

**Nhất quán (Consistent/Konsisten).** Trong một yêu cầu đa giọng, Gemini đôi
khi có thể tráo hoặc đổi giọng tại ranh giới người nói bên trong. Chế độ Nhất
quán tránh đưa người nói khác vào yêu cầu: mỗi lượt logic được tạo thành một
yêu cầu một giọng riêng, chỉ cấu hình người nói đó. Các dòng kịch bản liên
tiếp của cùng một người nói có thể được gộp trước thành một lượt logic. Cách
này cũng cho phép **3 người nói trong âm thanh gộp**. Lượt dài hơn khoảng
3.500 ký tự lời nói được chia ngay trong lượt đó, nên số yêu cầu có thể cao
hơn số lượt; deck hiển thị chính xác số lượt và yêu cầu đã lên kế hoạch trước
khi bạn tạo.

Các yêu cầu Nhất quán chạy tuần tự, với **khoảng chờ 1 giây** trước yêu cầu
mới tiếp theo sau một yêu cầu mới thành công (phần khôi phục từ resume được bỏ
qua). Giữa các lượt, mục tiêu là **280 ms khoảng lặng tổng tại ranh giới**: chỉ
phần thiếu được thêm, nên khoảng lặng đã có trong âm thanh không bị nhân đôi
hay cắt đi, và khoảng dừng vốn dài hơn được giữ nguyên. Các phần của một lượt
dài được nối trực tiếp. Tiến trình được lưu trong IndexedDB theo từng dự án để
tiếp tục, còn tốc độ và hoàn thiện âm thanh vẫn xử lý cục bộ, không thêm yêu
cầu API. Chế độ Nhất quán ngăn người nói khác lọt vào yêu cầu, nhưng **không**
bảo đảm giọng giống hệt nhau: âm sắc và ngữ điệu vẫn có thể hơi khác giữa các
yêu cầu.

**Hạn mức và lỗi 429.** Chế độ Nhất quán có thể tạo nhiều yêu cầu hơn hẳn, nên
hạn mức có thể hết nhanh hơn nhiều. Giới hạn yêu cầu mỗi phút (RPM), yêu cầu
mỗi ngày (RPD) và token của Google khác nhau theo dự án và gói; Dialoq không
bịa ra giới hạn cho key của bạn. Hãy kiểm tra giới hạn của mình trong
[Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days).
Hướng dẫn tương tự cũng áp dụng cho chế độ Tiết kiệm. Khi gặp 429, việc tạo
dừng sạch sẽ, **không tự động thử lại**, và hiển thị số yêu cầu (X/Y) cùng số
lượt hoàn chỉnh đã lưu trong trình duyệt này:

- **Giới hạn mỗi phút:** nếu Google cho thời gian chờ, ứng dụng hiển thị đếm
  ngược; nếu không, hãy chờ một chút rồi tiếp tục một lần thay vì nhấn liên tục.
- **Giới hạn token:** chờ giới hạn hồi phục, hoặc rút ngắn kịch bản (sửa kịch
  bản sẽ bỏ các phần đã lưu). Chế độ Tiết kiệm dùng ít yêu cầu hơn nhưng số
  token tương tự, nên chưa chắc vượt qua được giới hạn này.
- **Giới hạn hằng ngày:** theo tài liệu của Google, giới hạn yêu cầu mỗi ngày
  (RPD) được đặt lại lúc **nửa đêm giờ Thái Bình Dương**. Câu về việc đặt lại
  đó dành cho yêu cầu mỗi ngày, không phải giới hạn token.
- **Giới hạn không rõ:** Google không nói giới hạn nào đã đạt; hãy kiểm tra
  [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days)
  thay vì thử lại liên tục.

Nếu các phần đã lưu tạo thành một chuỗi liên tục không lỗ hổng từ đầu, bạn có
thể tải âm thanh một phần đó với tốc độ và hoàn thiện hiện tại, rồi tiếp tục
phần còn lại sau. Xuất từng lượt cũng dừng khi gặp 429 mà không tự động thử
lại; các lượt đã thành công vẫn được giữ và tải về trong ZIP.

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
git clone https://github.com/kurokichi-dev/dialoq-studio-gemini-tts.git
cd dialoq-studio-gemini-tts
bun install     # hoặc: npm install
bun run dev     # mở http://localhost:3000
```

Chế độ dev đã proxy `/api/generate` tới Cloudflare Pages Function trên máy,
nên tạo âm thanh hoạt động ngay mà không cần deploy.

```bash
bun run build   # build production vào dist/
bun run test    # unit test (parser, API key, dự án, preset, lịch sử/resume, chế độ tạo, hướng dẫn 429, hoàn thiện âm thanh, WAV, generate, server)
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
  rồi gọi `gemini-3.8-flash-tts` (v1beta) bằng key của người dùng, ở cấu hình
  một giọng hoặc đa giọng tùy theo yêu cầu. Phản hồi PCM thô được đóng gói
  thành WAV 24 kHz 16-bit mono, và chỉ metadata 429 đã làm sạch (loại giới
  hạn, thời gian chờ, giới hạn được báo) mới được trả về client. Key không bao
  giờ được lưu hay ghi log.
- `src/utils/projects.ts` — nhiều dự án cục bộ, tự động lưu, chuyển workspace
  v0.1.3, và nhập/xuất `.dialoq.json` có kiểm tra.
- `src/utils/audioStore.ts` — lịch sử tạo âm thanh trong IndexedDB (12 mục /
  200 MB) và bản ghi resume theo từng dự án.
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — preset nhân vật và
  hoàn thiện âm thanh cục bộ (chuẩn hóa / cắt khoảng lặng / fade).
- `src/utils/apiKeyUtils.ts` — lưu/đọc API key trong `localStorage`.
- `src/utils/generateAudio.ts` — một yêu cầu tạo; nơi gọi áp dụng giới hạn
  120 giây cho mỗi phần và hỗ trợ hủy (AbortController).
- `src/utils/generationMode.ts` / `src/utils/rateLimitGuidance.ts` — kế hoạch
  yêu cầu Tiết kiệm/Nhất quán, khoảng chờ 1 giây của Nhất quán, mục tiêu 280 ms
  khoảng lặng tổng giữa các lượt, nối âm thanh một phần và hướng dẫn 429.
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — tự chia đoạn tuần
  tự, nối PCM (chỉ thêm phần khoảng lặng còn thiếu tại ranh giới) và xử lý tốc
  độ WSOLA cục bộ.

## ⚠️ Giới hạn (v1.0.0)

- **Chế độ Tiết kiệm** hỗ trợ tối đa **2 người nói** trong âm thanh gộp (giới
  hạn đa giọng của Gemini). **Chế độ Nhất quán** hỗ trợ **3 người nói** bằng
  cách tạo từng lượt logic trong một yêu cầu một giọng, và xuất từng lượt (các
  file đánh số 01.wav, 02.wav, ... trong một ZIP) cũng hỗ trợ 3. Chế độ Nhất
  quán không bảo đảm giọng giống hệt nhau: âm sắc và ngữ điệu có thể hơi khác
  giữa các yêu cầu.
- Kịch bản giới hạn **15.000 ký tự**, và mỗi yêu cầu gồm tối đa khoảng 3.500 ký
  tự lời nói, giới hạn **120 giây** (cho từng yêu cầu, không phải toàn bộ kịch
  bản). Chế độ Nhất quán tạo ít nhất một yêu cầu cho mỗi lượt logic — nhiều hơn
  khi một lượt dài bị chia — nên hãy kiểm tra số đã lên kế hoạch và giới hạn
  RPM/RPD/token của mình trong
  [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days);
  giới hạn khác nhau theo dự án và gói.
- Model cố định là `gemini-3.8-flash-tts`; không thể chọn model khác.
- **Không có rate limit phía máy chủ tích hợp sẵn** (xem phần Deploy ở trên).
  Hướng dẫn 429 ở trên nói về hạn mức Google cho key của bạn, không phải giới
  hạn của Dialoq.
- Dự án, lịch sử, preset và dữ liệu resume chỉ nằm trong trình duyệt của bạn:
  nếu xóa dữ liệu trình duyệt (hoặc đổi trình duyệt/thiết bị), chúng sẽ mất.
  Hãy xuất các dự án quan trọng thành `.dialoq.json`.

## 🤝 Đóng góp

Xem [CONTRIBUTING.md](CONTRIBUTING.md). Tóm tắt: fork, tạo branch, chạy
`bun run test` và `bun run lint` trước khi mở PR, rồi mở PR vào `main`.

## 📄 Giấy phép

[MIT](LICENSE) © 2026 kurokichi-dev.
