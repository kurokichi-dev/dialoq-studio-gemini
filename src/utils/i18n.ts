/**
 * Kamus i18n Dialoq Studio — Bahasa Indonesia (id) dan Inggris (en).
 *
 * Aturan:
 * - Semua string yang tampil ke pengguna ada di sini; komponen tidak boleh
 *   meng-hardcode string UI. Istilah produk yang memang sudah Inggris di UI
 *   Indonesia (Generate Audio, Prebuilt Voice, Download .WAV, Load Sample
 *   Template, Transcript Editor, Parsed Turns) sengaja dipertahankan sama di
 *   kedua bahasa supaya komposisi tidak berubah.
 * - Nilai boleh memakai token {nama} yang diisi formatMessage().
 * - Nama voice, tone, dan style default speaker TIDAK diterjemahkan: itu
 *   identifier/prompt yang dikirim ke API Gemini.
 */

export type Locale = 'id' | 'en';

export const LOCALES: Locale[] = ['id', 'en'];

export const LOCALE_STORAGE_KEY = 'dialoq_locale_v1';

/**
 * Bahasa awal dari bahasa browser: id/ms (dan kode lama 'in') -> Indonesia,
 * bahasa lain -> Inggris.
 */
export function detectLocale(
  browserLanguage?: string
): Locale {
  const lang = (
    browserLanguage ??
    (typeof navigator !== 'undefined' ? navigator.language : '')
  ).toLowerCase();
  return lang.startsWith('id') ||
    lang.startsWith('in') ||
    lang.startsWith('ms')
    ? 'id'
    : 'en';
}

type LocaleStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): LocaleStorage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

export function loadStoredLocale(
  storage: LocaleStorage | undefined = defaultStorage()
): Locale | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(LOCALE_STORAGE_KEY);
    return raw === 'id' || raw === 'en' ? raw : null;
  } catch {
    return null;
  }
}

export function saveStoredLocale(
  locale: Locale,
  storage: LocaleStorage | undefined = defaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

/** Format angka sesuai locale (1.234 vs 1,234). */
export function formatCount(value: number, locale: Locale): string {
  return value.toLocaleString(locale === 'id' ? 'id-ID' : 'en-US');
}

/** Ganti token {nama} di template dengan nilai yang diberikan. */
export function formatMessage(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) =>
    name in vars ? String(vars[name]) : `{${name}}`
  );
}

const idMessages = {
  // Header & hero
  languageLabel: 'Ganti bahasa',
  loadSample: 'Load Sample Template',
  loadSampleShort: 'Sample',
  heroTitle: 'Multi-Speaker Text-to-Speech Generator',
  heroSubtitle:
    'Paste naskah dialog Speaker 1, Speaker 2, dan Speaker 3 beserta vocal tags, atur karakter suara, lalu hasilkan audio WAV siap putar.',
  footerVersion: 'Dialoq Studio v1.0.0 — Multi-Speaker TTS · Gemini 3.8 Flash',
  footerPrivacy:
    'API key tersimpan di browser ini. Saat kamu membuat audio, key dikirim per request ke server Dialoq (Pages Function), diteruskan ke Google, dan tidak disimpan di server.',
  logoAlt: 'Logo Dialoq Studio',

  // ApiKeyBar
  apiKeyPlaceholder: 'Gemini API Key...',
  apiKeySrLabel: 'Gemini API Key',
  showApiKey: 'Tampilkan API Key',
  hideApiKey: 'Sembunyikan API Key',
  clearKey: 'Clear Key',
  getApiKey: 'Get API Key',
  apiKeyNote:
    'Key tersimpan di browser ini (localStorage). Saat kamu membuat audio, key dikirim per request ke server Dialoq (Pages Function), diteruskan ke Google, dan tidak disimpan di server.',

  // Tabs & workspace
  workspaceAria: 'Area Kerja Script dan Parsing',
  tablistAria: 'Mode Tampilan Naskah',
  tabEditor: 'Transcript Editor',
  tabTurns: 'Parsed Turns ({count})',

  // TranscriptEditor
  transcriptLabel: 'Transcript Dialog',
  clearTranscript: 'Bersihkan',
  clearTranscriptAria: 'Bersihkan transcript',
  transcriptPlaceholder: `Paste naskah dengan format:
Speaker 1: Halo Nek! <short pause> Apa kabar?
Speaker 2: <chuckle> Baik, Cu. Sini duduk.
Speaker 3: Bapak ikut nimbrung ya.

Mendukung baris baru maupun inline dalam satu paragraf, serta vocal tags seperti <short pause>, <long pause>, <chuckle>, <sigh>, <gasp>.`,
  vocalTagsLabel: 'Vocal Tags:',
  turnsDetected: '{count} turns terdeteksi',
  charCount: '{count} / {max} karakter',
  autosaved: '✓ Tersimpan otomatis di browser ini',
  labelsStrippedNote:
    'Label Speaker 1:, Speaker 2:, Speaker 3:, dan ## Transcript: otomatis dibersihkan sebelum dikirim ke API.',
  overLimitAlert:
    'Naskah melebihi batas {max} karakter (saat ini {count}). Generate tidak bisa jalan sampai naskah dipersingkat — teks tidak dipotong otomatis.',

  // SpeakerSettingsPanel
  speakerSettingsAria: 'Pengaturan Speaker',
  speakerSettingsTitle: 'Pengaturan Speaker',
  speakerSettingsDesc:
    'Pilih prebuilt voice dan gaya bicara default untuk masing-masing pembicara. Suara dikelompokkan Perempuan / Laki-laki.',
  genderFemale: 'Perempuan',
  genderMale: 'Laki-laki',
  insertLabel: '+ Sisipkan Label',
  prebuiltVoice: 'Prebuilt Voice',
  defaultStyle: 'Style Default',
  voicePreviewPlayAria: 'Putar contoh suara {speaker}',
  voicePreviewStopAria: 'Hentikan contoh suara {speaker}',
  voicePreviewLoadingAria: 'Membuat contoh suara {speaker}…',

  // DialogTemplatePicker
  templateSectionTitle: 'Template Dialog',
  templateSectionDesc:
    'Mulai dari template siap pakai, atau simpan dialogmu sendiri sebagai template.',
  templateSelectLabel: 'Pilih template',
  templateSelectPlaceholder: '— Pilih template —',
  templateBuiltInGroup: 'Template Bawaan',
  templateCustomGroup: 'Template Saya',
  templateApply: 'Pakai Template',
  templateSave: 'Simpan sebagai Template',
  templateSaveNamePlaceholder: 'Nama template...',
  templateDelete: 'Hapus Template',
  templateNameIntro: 'Perkenalan',
  templateNameDebate: 'Perdebatan',
  templateNameNarration: 'Narasi',
  templateNameFarewell: 'Perpisahan',
  templateSaved: 'Template "{name}" tersimpan.',
  templateDeleted: 'Template "{name}" dihapus.',
  templateNameRequired: 'Beri nama template dulu.',
  templateTranscriptRequired: 'Tidak ada dialog untuk disimpan.',
  templateLimitReached:
    'Template simpanan sudah mencapai batas ({max}). Hapus salah satu dulu.',
  templateApplied: 'Template "{name}" dipakai.',

  // ParsedTurnsPanel
  noTurnsTitle: 'Belum ada turn dialog yang terdeteksi',
  noTurnsDesc:
    'Pastikan naskah menggunakan awalan Speaker 1:, Speaker 2:, atau Speaker 3: di awal baris atau di dalam paragraf.',
  backToEditor: 'Kembali ke Editor',
  turnsPreviewNote:
    'Pratinjau array speechMetadata per baris (label speaker & header sudah dibersihkan).',
  totalTurns: 'Total: {count} turns',
  resetToDefault: 'Reset ke default',
  turnStyleLabel: 'Style baris ini:',
  turnStylePlaceholder: 'Masukkan style khusus untuk baris ini...',
  turnStyleDefaultPrefix: 'Default: ',
  voiceLabel: 'Voice:',

  // AudioPreviewBar
  generatePreviewTitle: 'Generate & Preview Audio',
  modelLine: 'Model: gemini-3.8-flash-tts · Output: WAV 24 kHz 16-bit',
  generating: 'Membuat Audio...',
  generateAudio: 'Generate Audio',
  cancel: 'Batal',
  cancelAria: 'Batalkan pembuatan audio',
  noKeyBanner:
    'Masukkan Gemini API Key Anda di bilah atas sebelum menekan Generate Audio.',
  createApiKey: 'Buat API Key',
  noAudioEmpty:
    'Belum ada audio — hasil generate akan muncul di sini, lengkap dengan pemutar dan tombol Download .WAV.',
  audioResultTitle: 'Hasil Suara Multi-Speaker',
  audioResultTitleSingle: 'Hasil Suara Satu Speaker',
  playbackProgressAria: 'Progress pemutaran audio',
  playAudio: 'Play audio',
  pauseAudio: 'Pause audio',
  downloadWav: 'Download .WAV',
  previewSectionAria: 'Preview dan Export Audio',
  speedLabel: 'Speed Global',
  speedHint:
    'Pitch tetap normal. Berlaku untuk preview, download gabungan, dan export per turn; contoh suara speaker tetap normal.',
  speedProcessing: 'Memproses audio secara lokal…',
  generateProgress: 'Bagian {current} dari {total}',
  resumeGenerate: 'Lanjutkan Bagian {current} dari {total}',
  resumeHint: 'Bagian yang selesai tersimpan di browser ini dan tidak dibuat ulang — aman meski halaman di-refresh.',
  resumeGenerateRequest: 'Lanjutkan Request {current} dari {total}',
  plannedRequests: '{count} request',
  generateProgressConsistent: 'Request {current} dari {total} · Turn {turn} dari {turns}',
  generateProgressConsistentPart: 'Request {current} dari {total} · Turn {turn} dari {turns} · bagian {part} dari {parts}',
  // Mode generate + panduan batas kuota (429)
  modeLabel: 'Mode generate',
  modeEfficient: 'Hemat',
  modeConsistent: 'Konsisten',
  modeEfficientDesc: 'Request paling sedikit, maks. 2 speaker. Di mode multi-speaker, suara kadang bisa tertukar.',
  modeConsistentDesc: 'Tiap turn hanya berisi speakernya sendiri, maks. 3 speaker. Timbre masih bisa sedikit beda antar-turn.',
  modeEstimate: '{turns} turn · {requests} request',
  modeConsistentQuotaWarning: 'Request lebih banyak, jadi kuota lebih cepat habis. Turn panjang bisa butuh lebih dari satu request.',
  modeOtherResume: 'Ada bagian tersimpan di mode {mode}. Beralih kembali untuk melanjutkannya; Generate di mode ini akan menimpanya.',
  rateLimitMinuteTitle: 'Batas request per menit tercapai',
  rateLimitDayTitle: 'Kuota request harian habis',
  rateLimitTokenTitle: 'Batas token tercapai',
  rateLimitUnknownTitle: 'Batas kuota Google tercapai',
  rateLimitSaved: '{done} dari {total} request selesai dan tersimpan di browser ini ({turnsDone} dari {turnsTotal} turn utuh). Proses berhenti dan tidak mencoba lagi otomatis.',
  rateLimitNoneSaved: '0 dari {total} request selesai (0 dari {turnsTotal} turn utuh) — belum ada audio yang tersimpan. Proses berhenti dan tidak mencoba lagi otomatis.',
  rateLimitMinute: 'Google meminta jeda sebelum request berikutnya.',
  rateLimitMinuteNoTime: 'Google tidak memberi waktu tunggu pasti. Tunggu sebentar, lalu lanjutkan sekali — jangan tekan berulang-ulang.',
  rateLimitToken: 'Tunggu batas tokennya pulih, atau persingkat naskah. Mengubah naskah akan membuang bagian yang tersimpan.',
  rateLimitTokenConsistentNote: 'Mode Hemat memakai lebih sedikit request, tetapi tokennya mirip, jadi belum tentu lolos batas ini.',
  rateLimitDay: 'Menurut Google, batas request per hari (RPD) direset tengah malam waktu Pasifik. Lanjutkan setelah reset, atau buang sisa generate.',
  rateLimitUnknown: 'Google tidak memberi rincian batas mana yang tercapai. Jangan tekan Generate berulang-ulang; cek batas key-mu di AI Studio, lalu lanjutkan saat siap.',
  rateLimitRetryIn: 'Waktu tunggu yang disarankan Google: {time} lagi.',
  rateLimitRetryPassed: 'Waktu tunggu yang disarankan Google sudah lewat; kamu bisa melanjutkan.',
  rateLimitQuotaLimit: 'Batas yang dilaporkan Google: {limit}.',
  rateLimitCheckLink: 'Cek batas di Google AI Studio',
  rateLimitPartialDownload: 'Unduh audio sebagian',
  rateLimitPartialHint: 'Hanya bagian berurutan dari awal, dengan speed dan finishing saat ini. Tanpa request API.',
  perTurnExportRateLimited: 'Export berhenti saat turn {current} dari {total} dan tidak mencoba lagi otomatis. {success} turn yang sudah selesai tetap diunduh dalam ZIP.',
  perTurnExportRateLimitedNone: 'Export berhenti saat turn {current} dari {total} dan tidak mencoba lagi otomatis. Belum ada turn yang selesai untuk diunduh.',

  // Export per turn
  perTurnExportTitle: 'Export Per Turn',
  perTurnExportDesc:
    'Generate tiap turn secara terpisah, lalu unduh semuanya dalam satu file ZIP bernomor urut.',
  perTurnExportButton: 'Export Per Turn (ZIP)',
  perTurnExportProgress: 'Turn {current} dari {total}...',
  perTurnExportSuccess: 'ZIP berisi {count} file audio berhasil diunduh.',
  perTurnExportPartial:
    '{success} dari {total} turn berhasil diunduh. Turn gagal: {failed}.',
  perTurnExportAllFailed: 'Semua turn gagal dibuat. Turn gagal: {failed}.',
  perTurnExportCancelled: 'Export per turn dibatalkan.',
  perTurnExportCancelAria: 'Batalkan export per turn',
  perTurnExportChunkProgress: 'Turn {current} dari {total} · bagian {chunk} dari {chunks}...',

  // Error / status (App + utils)
  errorNoApiKey: 'Masukkan Gemini API key Anda di bilah atas terlebih dahulu.',
  errorTimeout:
    'Satu bagian melewati batas waktu 120 detik. Bagian yang sudah selesai dapat dilanjutkan.',
  errorCancelled: 'Pembuatan audio dibatalkan.',
  errorConnection: 'Koneksi ke server gagal saat membuat audio.',
  errorInvalidInput: 'Input transcript belum valid.',
  errorGenerateFailed: 'Gagal menghasilkan audio (HTTP {status}).',
  errorLimitExceeded:
    'Naskah melebihi batas {max} karakter (saat ini {count} karakter). Persingkat naskah sebelum generate.',
  errorNoValidDialogue:
    'Tidak ada dialog yang valid. Gunakan format "Speaker 1: ...", "Speaker 2: ..." atau "Speaker 3: ..." pada transcript.',
  errorMissingVoice: 'Pilih voice untuk {speaker} terlebih dahulu.',
  errorTooManySpeakers:
    'Mode Hemat hanya mendukung maksimal 2 speaker. Naskah ini memakai {count} speaker — pilih Mode Konsisten, pakai maksimal 2 speaker, atau gunakan Export Per Turn.',
  errorTooManySpeakersConsistent:
    'Mode Konsisten mendukung maksimal 3 speaker. Naskah ini memakai {count} speaker.',
  errorChunkFailed: 'Bagian {current} dari {total} gagal: {message}',
  errorAudioProcess: 'Audio tidak dapat disambung atau diproses dengan aman. Coba generate ulang.',
  // Ruang Rekaman
  roomLabel: 'Ruang Rekaman',
  castTitle: 'Pemeran',
  castHintEfficient: 'Mode Hemat: audio gabungan maks. 2 speaker. Tiga speaker bisa memakai Mode Konsisten atau Export Per Turn.',
  castHintConsistent: 'Mode Konsisten: audio gabungan bisa memakai 3 speaker, satu turn per request.',
  scriptTab: 'Naskah',
  voicesTab: 'Suara',
  audioTab: 'Audio',
  mobileNavAria: 'Area kerja',
  apiKeyAdd: 'Tambah API key',
  apiKeyReady: 'API key siap',
  apiKeyPanelTitle: 'Gemini API key',
  closePanel: 'Tutup panel',
  templatesButton: 'Template',
  chunkSegmentsAria: 'Status bagian audio',
  chunkPartDone: 'Bagian {current} selesai',
  chunkPartActive: 'Bagian {current} sedang dibuat',
  chunkPartFailed: 'Bagian {current} gagal atau berhenti',
  chunkPartPending: 'Bagian {current} belum dibuat',
  plannedParts: '{count} bagian',
  threeSpeakerHint: 'Naskah 3 speaker: Mode Hemat maks. 2 speaker — pilih Mode Konsisten atau Export Per Turn.',
  deckTitle: 'Deck audio',
  // Proyek, riwayat, preset, finishing, onboarding (v1.0.0)
  projectsTitle: 'Proyek',
  projectsDesc: 'Naskah, pemeran, speed, dan finishing tersimpan per proyek di browser ini.',
  projectsTab: 'Proyek',
  historyTab: 'Riwayat',
  projectOpenButtonAria: 'Proyek aktif: {name}. Buka daftar proyek',
  projectUntitled: 'Proyek tanpa judul',
  projectMigrated: 'Proyek saya',
  projectNew: 'Proyek baru',
  projectImport: 'Impor JSON',
  projectExport: 'Ekspor',
  projectDuplicate: 'Duplikat',
  projectRename: 'Ganti nama',
  projectDelete: 'Hapus proyek',
  projectOpen: 'Buka',
  projectActive: 'Aktif',
  projectCopyName: '{name} (salinan)',
  projectNameLabel: 'Nama proyek',
  projectSaveName: 'Simpan nama',
  projectUpdated: 'Diubah {date}',
  projectDeleteTitle: 'Hapus proyek ini?',
  projectDeleteDesc: '"{name}" dan sisa generate-nya akan dihapus dari browser ini. Audio di riwayat tetap ada. Tindakan ini tidak bisa dibatalkan.',
  projectImportInvalid: 'File itu bukan ekspor proyek Dialoq yang valid. Pilih file .dialoq.json hasil ekspor dari Dialoq Studio.',
  projectBusyHint: 'Tunggu generate selesai atau batalkan dulu sebelum mengganti proyek.',
  historyTitle: 'Riwayat audio',
  historyButton: 'Riwayat',
  historyDesc: '12 hasil terakhir, maksimal 200 MB di browser ini. Yang terlama dibersihkan otomatis.',
  historyEmpty: 'Belum ada hasil tersimpan. Audio gabungan yang berhasil dibuat akan muncul di sini untuk diputar atau diunduh lagi.',
  historyTurns: '{count} turns',
  historyPlay: 'Putar',
  historyDownload: 'Unduh lagi',
  historyDelete: 'Hapus dari riwayat',
  historyDeleteTitle: 'Hapus audio ini?',
  historyDeleteDesc: 'Hasil "{name}" akan dihapus dari riwayat di browser ini.',
  historyStorageFailed: 'Audio berhasil dibuat, tapi tidak bisa disimpan ke riwayat di browser ini. Unduh sekarang supaya tidak hilang.',
  historyAudioMissing: 'Audio itu sudah tidak ada di penyimpanan browser.',
  presetButton: 'Preset',
  presetTitle: 'Preset karakter — {speaker}',
  presetDesc: 'Preset memasang voice dan style saja; naskah tidak berubah.',
  presetBuiltin: 'Bawaan',
  presetCustom: 'Preset saya',
  presetApply: 'Pakai',
  presetDeleteAria: 'Hapus preset {name}',
  presetSaveTitle: 'Simpan suara saat ini',
  presetCurrent: 'Saat ini: {voice}',
  presetNamePlaceholder: 'Nama preset...',
  presetSave: 'Simpan preset',
  presetNameRequired: 'Beri nama preset dulu.',
  presetSaved: 'Preset "{name}" tersimpan.',
  presetEmptyCustom: 'Belum ada preset sendiri. Simpan voice dan style saat ini di bawah.',
  finishingLabel: 'Finishing',
  finishingNormalize: 'Normalisasi',
  finishingNormalizeHint: 'Samakan level volume hasil akhir',
  finishingTrim: 'Potong hening',
  finishingTrimHint: 'Buang hening di awal dan akhir',
  finishingFade: 'Fade',
  finishingFadeHint: 'Fade halus di awal dan akhir',
  resumeDiscard: 'Buang sisa generate',
  onboardingTitle: 'Selamat datang di Ruang Rekaman',
  onboardingDesc: 'Empat langkah dari naskah jadi audio. Naskah contoh sudah menunggu di editor.',
  onboardingStep1Title: 'Tambah API key',
  onboardingStep1Desc: 'Dialoq memakai Gemini API key milikmu sendiri. Key tersimpan di browser ini, dikirim per request ke server Dialoq (Pages Function) lalu diteruskan ke Google, dan tidak disimpan di server.',
  onboardingStep2Title: 'Tulis dialog',
  onboardingStep2Desc: 'Satu baris per giliran, diawali Speaker 1:, Speaker 2:, atau Speaker 3:. Sisipkan vocal tags seperti <chuckle> untuk jeda dan ekspresi.',
  onboardingStep3Title: 'Pilih suara',
  onboardingStep3Desc: 'Atur voice dan gaya tiap pemeran di rail Pemeran, atau pasang preset karakter.',
  onboardingStep4Title: 'Generate',
  onboardingStep4Desc: 'Pilih Mode Hemat atau Konsisten di deck, lalu tekan Generate Audio. Bagian yang selesai aman meski halaman di-refresh.',
  onboardingStart: 'Mulai rekaman',
  onboardingHelpAria: 'Bantuan: cara memakai Dialoq',
};

// Tanpa `as const`: nilai melebar ke `string` supaya kamus `en` bisa memakai
// wording berbeda untuk key yang sama, sementara key-nya tetap dikunci
// oleh tipe Messages turunan dari kamus ini.
export type Messages = typeof idMessages;
export type MessageKey = keyof Messages;

const enMessages: Messages = {
  // Header & hero
  languageLabel: 'Change language',
  loadSample: 'Load Sample Template',
  loadSampleShort: 'Sample',
  heroTitle: 'Multi-Speaker Text-to-Speech Generator',
  heroSubtitle:
    'Paste a dialogue script for Speaker 1, Speaker 2, and Speaker 3 with vocal tags, pick each voice, then generate ready-to-play WAV audio.',
  footerVersion: 'Dialoq Studio v1.0.0 — Multi-Speaker TTS · Gemini 3.8 Flash',
  footerPrivacy:
    'Your API key is stored in this browser. When you generate audio, the key is sent per request to the Dialoq server (a Pages Function), forwarded to Google, and never stored on the server.',
  logoAlt: 'Dialoq Studio logo',

  // ApiKeyBar
  apiKeyPlaceholder: 'Gemini API Key...',
  apiKeySrLabel: 'Gemini API Key',
  showApiKey: 'Show API Key',
  hideApiKey: 'Hide API Key',
  clearKey: 'Clear Key',
  getApiKey: 'Get API Key',
  apiKeyNote:
    'Your key is stored in this browser (localStorage). When you generate audio, the key is sent per request to the Dialoq server (a Pages Function), forwarded to Google, and never stored on the server.',

  // Tabs & workspace
  workspaceAria: 'Script & Parsing Workspace',
  tablistAria: 'Transcript View Mode',
  tabEditor: 'Transcript Editor',
  tabTurns: 'Parsed Turns ({count})',

  // TranscriptEditor
  transcriptLabel: 'Dialogue Transcript',
  clearTranscript: 'Clear',
  clearTranscriptAria: 'Clear transcript',
  transcriptPlaceholder: `Paste your script in this format:
Speaker 1: Hi Grandma! <short pause> How are you?
Speaker 2: <chuckle> I'm fine, dear. Come sit.
Speaker 3: Dad's joining in too.

Supports new lines or inline text in one paragraph, plus vocal tags like <short pause>, <long pause>, <chuckle>, <sigh>, <gasp>.`,
  vocalTagsLabel: 'Vocal Tags:',
  turnsDetected: '{count} turns detected',
  charCount: '{count} / {max} characters',
  autosaved: '✓ Autosaved in this browser',
  labelsStrippedNote:
    'Speaker 1:, Speaker 2:, and Speaker 3: labels plus ## Transcript: headers are stripped automatically before sending to the API.',
  overLimitAlert:
    'Transcript exceeds the {max}-character limit (currently {count}). Generate is blocked until the transcript is shortened — text is never cut automatically.',

  // SpeakerSettingsPanel
  speakerSettingsAria: 'Speaker Settings',
  speakerSettingsTitle: 'Speaker Settings',
  speakerSettingsDesc:
    'Pick a prebuilt voice and a default speaking style for each speaker. Voices are grouped Female / Male.',
  genderFemale: 'Female',
  genderMale: 'Male',
  insertLabel: '+ Insert Label',
  prebuiltVoice: 'Prebuilt Voice',
  defaultStyle: 'Default Style',
  voicePreviewPlayAria: 'Play a voice sample for {speaker}',
  voicePreviewStopAria: 'Stop the voice sample for {speaker}',
  voicePreviewLoadingAria: 'Generating a voice sample for {speaker}…',

  // DialogTemplatePicker
  templateSectionTitle: 'Dialogue Templates',
  templateSectionDesc:
    'Start from a ready-made template, or save your own dialogue as a template.',
  templateSelectLabel: 'Choose a template',
  templateSelectPlaceholder: '— Choose a template —',
  templateBuiltInGroup: 'Built-in Templates',
  templateCustomGroup: 'My Templates',
  templateApply: 'Use Template',
  templateSave: 'Save as Template',
  templateSaveNamePlaceholder: 'Template name...',
  templateDelete: 'Delete Template',
  templateNameIntro: 'Introduction',
  templateNameDebate: 'Debate',
  templateNameNarration: 'Narration',
  templateNameFarewell: 'Farewell',
  templateSaved: 'Template "{name}" saved.',
  templateDeleted: 'Template "{name}" deleted.',
  templateNameRequired: 'Give the template a name first.',
  templateTranscriptRequired: 'There is no dialogue to save.',
  templateLimitReached:
    'Saved templates reached the limit ({max}). Delete one first.',
  templateApplied: 'Template "{name}" applied.',

  // ParsedTurnsPanel
  noTurnsTitle: 'No dialogue turns detected yet',
  noTurnsDesc:
    'Make sure your script uses Speaker 1:, Speaker 2:, or Speaker 3: at the start of a line or inside a paragraph.',
  backToEditor: 'Back to Editor',
  turnsPreviewNote:
    'Preview of the speechMetadata array per line (speaker labels & headers already cleaned).',
  totalTurns: 'Total: {count} turns',
  resetToDefault: 'Reset to default',
  turnStyleLabel: 'Style for this line:',
  turnStylePlaceholder: 'Enter a custom style for this line...',
  turnStyleDefaultPrefix: 'Default: ',
  voiceLabel: 'Voice:',

  // AudioPreviewBar
  generatePreviewTitle: 'Generate & Preview Audio',
  modelLine: 'Model: gemini-3.8-flash-tts · Output: WAV 24 kHz 16-bit',
  generating: 'Generating Audio...',
  generateAudio: 'Generate Audio',
  cancel: 'Cancel',
  cancelAria: 'Cancel audio generation',
  noKeyBanner:
    'Enter your Gemini API Key in the top bar before pressing Generate Audio.',
  createApiKey: 'Create an API Key',
  noAudioEmpty:
    'No audio yet — generated results will appear here, with a player and a Download .WAV button.',
  audioResultTitle: 'Multi-Speaker Audio Result',
  audioResultTitleSingle: 'Single-Speaker Audio Result',
  playbackProgressAria: 'Audio playback progress',
  playAudio: 'Play audio',
  pauseAudio: 'Pause audio',
  downloadWav: 'Download .WAV',
  previewSectionAria: 'Audio Preview & Export',
  speedLabel: 'Global Speed',
  speedHint:
    'Pitch stays normal. Applies to the preview, combined download, and per-turn export; speaker voice samples stay normal.',
  speedProcessing: 'Processing audio locally…',
  generateProgress: 'Part {current} of {total}',
  resumeGenerate: 'Resume Part {current} of {total}',
  resumeHint: 'Completed parts are saved in this browser and will not be generated again — safe even if the page is refreshed.',
  resumeGenerateRequest: 'Resume Request {current} of {total}',
  plannedRequests: '{count} requests',
  generateProgressConsistent: 'Request {current} of {total} · Turn {turn} of {turns}',
  generateProgressConsistentPart: 'Request {current} of {total} · Turn {turn} of {turns} · part {part} of {parts}',
  // Generation mode + quota (429) guidance
  modeLabel: 'Generation mode',
  modeEfficient: 'Efficient',
  modeConsistent: 'Consistent',
  modeEfficientDesc: 'Fewest requests, up to 2 speakers. In multi-speaker mode, voices can occasionally swap.',
  modeConsistentDesc: 'Each turn contains only its own speaker, up to 3 speakers. Timbre can still vary slightly between turns.',
  modeEstimate: '{turns} turns · {requests} requests',
  modeConsistentQuotaWarning: 'More requests, so quota runs out sooner. A long turn can need more than one request.',
  modeOtherResume: 'Saved parts are waiting in {mode} mode. Switch back to resume them; generating in this mode will replace them.',
  rateLimitMinuteTitle: 'Per-minute request limit reached',
  rateLimitDayTitle: 'Daily request quota exhausted',
  rateLimitTokenTitle: 'Token limit reached',
  rateLimitUnknownTitle: 'Google quota limit reached',
  rateLimitSaved: '{done} of {total} requests finished and saved in this browser ({turnsDone} of {turnsTotal} complete turns). The process stopped and will not retry automatically.',
  rateLimitNoneSaved: '0 of {total} requests finished (0 of {turnsTotal} complete turns) — no audio is saved yet. The process stopped and will not retry automatically.',
  rateLimitMinute: 'Google asks for a pause before the next request.',
  rateLimitMinuteNoTime: 'Google did not give an exact wait time. Wait a bit, then resume once — do not keep pressing it.',
  rateLimitToken: 'Wait for the token limit to recover, or shorten the script. Editing the script will discard the saved parts.',
  rateLimitTokenConsistentNote: 'Efficient mode uses fewer requests but a similar number of tokens, so it may not get past this limit.',
  rateLimitDay: 'According to Google, the requests-per-day (RPD) limit resets at midnight Pacific time. Resume after the reset, or discard the unfinished parts.',
  rateLimitUnknown: 'Google did not say which limit was reached. Do not keep pressing Generate; check your key limits in AI Studio, then resume when ready.',
  rateLimitRetryIn: 'Google suggested waiting: {time} to go.',
  rateLimitRetryPassed: 'The wait Google suggested has passed; you can resume.',
  rateLimitQuotaLimit: 'Limit reported by Google: {limit}.',
  rateLimitCheckLink: 'Check limits in Google AI Studio',
  rateLimitPartialDownload: 'Download partial audio',
  rateLimitPartialHint: 'Only the unbroken parts from the start, with the current speed and finishing. No API request.',
  perTurnExportRateLimited: 'The export stopped at turn {current} of {total} and will not retry automatically. The {success} finished turns were still downloaded in the ZIP.',
  perTurnExportRateLimitedNone: 'The export stopped at turn {current} of {total} and will not retry automatically. No turn finished, so there is nothing to download.',

  // Export per turn
  perTurnExportTitle: 'Export Per Turn',
  perTurnExportDesc:
    'Generate each turn separately, then download them all in one numbered ZIP file.',
  perTurnExportButton: 'Export Per Turn (ZIP)',
  perTurnExportProgress: 'Turn {current} of {total}...',
  perTurnExportSuccess: 'ZIP with {count} audio files downloaded.',
  perTurnExportPartial:
    '{success} of {total} turns downloaded. Failed turns: {failed}.',
  perTurnExportAllFailed: 'All turns failed to generate. Failed turns: {failed}.',
  perTurnExportCancelled: 'Per-turn export cancelled.',
  perTurnExportCancelAria: 'Cancel per-turn export',
  perTurnExportChunkProgress: 'Turn {current} of {total} · part {chunk} of {chunks}...',

  // Error / status (App + utils)
  errorNoApiKey: 'Enter your Gemini API key in the top bar first.',
  errorTimeout:
    'One part exceeded the 120-second limit. Completed parts can be resumed.',
  errorCancelled: 'Audio generation cancelled.',
  errorConnection: 'Failed to connect to the server while generating audio.',
  errorInvalidInput: 'Transcript input is not valid yet.',
  errorGenerateFailed: 'Failed to generate audio (HTTP {status}).',
  errorLimitExceeded:
    'Transcript exceeds the {max}-character limit (currently {count} characters). Shorten it before generating.',
  errorNoValidDialogue:
    'No valid dialogue. Use the "Speaker 1: ...", "Speaker 2: ..." or "Speaker 3: ..." format in the transcript.',
  errorMissingVoice: 'Choose a voice for {speaker} first.',
  errorTooManySpeakers:
    'Efficient mode supports at most 2 speakers. This transcript uses {count} speakers — choose Consistent mode, use at most 2 speakers, or use Export Per Turn.',
  errorTooManySpeakersConsistent:
    'Consistent mode supports at most 3 speakers. This transcript uses {count} speakers.',
  errorChunkFailed: 'Part {current} of {total} failed: {message}',
  errorAudioProcess: 'The audio could not be joined or processed safely. Try generating it again.',
  // Recording Room
  roomLabel: 'Recording Room',
  castTitle: 'Cast',
  castHintEfficient: 'Efficient mode: combined audio up to 2 speakers. Three speakers can use Consistent mode or per-turn export.',
  castHintConsistent: 'Consistent mode: combined audio can use 3 speakers, one turn per request.',
  scriptTab: 'Script',
  voicesTab: 'Voices',
  audioTab: 'Audio',
  mobileNavAria: 'Workspace',
  apiKeyAdd: 'Add API key',
  apiKeyReady: 'API key ready',
  apiKeyPanelTitle: 'Gemini API key',
  closePanel: 'Close panel',
  templatesButton: 'Templates',
  chunkSegmentsAria: 'Audio part status',
  chunkPartDone: 'Part {current} complete',
  chunkPartActive: 'Part {current} generating',
  chunkPartFailed: 'Part {current} failed or stopped',
  chunkPartPending: 'Part {current} not generated yet',
  plannedParts: '{count} parts',
  threeSpeakerHint: '3-speaker script: Efficient mode allows 2 speakers — choose Consistent mode or Export Per Turn.',
  deckTitle: 'Audio deck',
  // Projects, history, presets, finishing, onboarding (v1.0.0)
  projectsTitle: 'Projects',
  projectsDesc: 'Script, cast, speed, and finishing are saved per project in this browser.',
  projectsTab: 'Projects',
  historyTab: 'History',
  projectOpenButtonAria: 'Active project: {name}. Open the project list',
  projectUntitled: 'Untitled project',
  projectMigrated: 'My project',
  projectNew: 'New project',
  projectImport: 'Import JSON',
  projectExport: 'Export',
  projectDuplicate: 'Duplicate',
  projectRename: 'Rename',
  projectDelete: 'Delete project',
  projectOpen: 'Open',
  projectActive: 'Active',
  projectCopyName: '{name} (copy)',
  projectNameLabel: 'Project name',
  projectSaveName: 'Save name',
  projectUpdated: 'Edited {date}',
  projectDeleteTitle: 'Delete this project?',
  projectDeleteDesc: '"{name}" and its unfinished generation will be removed from this browser. History audio stays. This cannot be undone.',
  projectImportInvalid: 'That file is not a valid Dialoq project export. Choose a .dialoq.json file exported from Dialoq Studio.',
  projectBusyHint: 'Wait for the generation to finish, or cancel it, before switching projects.',
  historyTitle: 'Audio history',
  historyButton: 'History',
  historyDesc: 'The last 12 results, up to 200 MB in this browser. The oldest are cleaned up automatically.',
  historyEmpty: 'No saved results yet. Combined audio you generate will appear here to play or download again.',
  historyTurns: '{count} turns',
  historyPlay: 'Play',
  historyDownload: 'Download again',
  historyDelete: 'Remove from history',
  historyDeleteTitle: 'Delete this audio?',
  historyDeleteDesc: 'The result "{name}" will be removed from history in this browser.',
  historyStorageFailed: 'The audio was generated, but could not be saved to history in this browser. Download it now so you do not lose it.',
  historyAudioMissing: 'That audio is no longer in browser storage.',
  presetButton: 'Preset',
  presetTitle: 'Character presets — {speaker}',
  presetDesc: 'A preset only sets the voice and style; your script does not change.',
  presetBuiltin: 'Built in',
  presetCustom: 'My presets',
  presetApply: 'Use',
  presetDeleteAria: 'Delete preset {name}',
  presetSaveTitle: 'Save the current voice',
  presetCurrent: 'Current: {voice}',
  presetNamePlaceholder: 'Preset name...',
  presetSave: 'Save preset',
  presetNameRequired: 'Give the preset a name first.',
  presetSaved: 'Preset "{name}" saved.',
  presetEmptyCustom: 'No presets of your own yet. Save the current voice and style below.',
  finishingLabel: 'Finishing',
  finishingNormalize: 'Normalize',
  finishingNormalizeHint: 'Even out the final volume level',
  finishingTrim: 'Trim silence',
  finishingTrimHint: 'Remove silence at the start and end',
  finishingFade: 'Fade',
  finishingFadeHint: 'Gentle fade at the start and end',
  resumeDiscard: 'Discard unfinished parts',
  onboardingTitle: 'Welcome to the Recording Room',
  onboardingDesc: 'Four steps from script to audio. A sample script is already waiting in the editor.',
  onboardingStep1Title: 'Add your API key',
  onboardingStep1Desc: 'Dialoq uses your own Gemini API key. The key is stored in this browser, sent per request to the Dialoq server (a Pages Function), forwarded to Google, and never stored on the server.',
  onboardingStep2Title: 'Write the dialogue',
  onboardingStep2Desc: 'One line per turn, starting with Speaker 1:, Speaker 2:, or Speaker 3:. Add vocal tags like <chuckle> for pauses and expression.',
  onboardingStep3Title: 'Pick the voices',
  onboardingStep3Desc: 'Set each cast member\'s voice and style in the Cast rail, or apply a character preset.',
  onboardingStep4Title: 'Generate',
  onboardingStep4Desc: 'Choose Efficient or Consistent mode on the deck, then press Generate Audio. Finished parts survive a page refresh.',
  onboardingStart: 'Start recording',
  onboardingHelpAria: 'Help: how to use Dialoq',
};

export const STRINGS: Record<Locale, Messages> = {
  id: idMessages,
  en: enMessages,
};

/**
 * Kalimat contoh pendek untuk preview suara per speaker — satu kalimat
 * per bahasa, dikirim sebagai satu turn single-speaker ke /api/generate.
 * Teks ini adalah konten yang dikirim ke API (bukan label UI), jadi
 * tinggal di sini berdampingan dengan SAMPLE_TRANSCRIPTS.
 */
export const VOICE_PREVIEW_SAMPLE_TEXT: Record<Locale, string> = {
  id: 'Halo, ini contoh suara saya.',
  en: 'Hello, this is a sample of my voice.',
};

/**
 * Naskah contoh per bahasa — dipakai saat pertama kali dibuka (belum ada
 * workspace tersimpan) dan saat tombol Load Sample Template ditekan.
 * "Tubruk" dipertahankan sebagai istilah khas di versi Inggris.
 */
export const SAMPLE_TRANSCRIPTS: Record<Locale, string> = {
  id: `## Transcript:
Speaker 1: Nek, kemarin aku coba bikin kopi kekinian pakai gula aren dan kayu manis <short pause> eh malah rasanya kayak jamu tolak angin. <chuckle>
Speaker 2: <sigh> Sudah Nenek bilang, kopi hitam tubruk itu paling benar. Tidak usah sok jadi barista kota.
Speaker 1: Tapi Nek, di kafe harganya empat puluh lima ribu lho! Speaker 2: <gasp> Empat puluh lima ribu? <long pause> Dengan uang segitu, Nenek sudah dapat beras tiga liter di pasar, Cu.`,
  en: `## Transcript:
Speaker 1: Grandma, yesterday I tried making trendy coffee with palm sugar and cinnamon <short pause> but it ended up tasting like herbal medicine. <chuckle>
Speaker 2: <sigh> Grandma told you, plain black tubruk coffee is the right way. No need to act like a city barista.
Speaker 1: But Grandma, at the café it costs forty-five thousand rupiah! Speaker 2: <gasp> Forty-five thousand? <long pause> With that much money, Grandma could buy three liters of rice at the market, dear.`,
};
