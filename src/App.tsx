import { ExternalLink } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiKeyBar } from './components/ApiKeyBar';
import { AudioPreviewBar } from './components/AudioPreviewBar';
import { DialogTemplatePicker } from './components/DialogTemplatePicker';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { ParsedTurnsPanel } from './components/ParsedTurnsPanel';
import { SpeakerSettingsPanel } from './components/SpeakerSettingsPanel';
import { TranscriptEditor } from './components/TranscriptEditor';
import {
  SAMPLE_TRANSCRIPTS,
} from './utils/i18n';
import { LocaleProvider, useI18n } from './utils/i18nContext';
import {
  clearStoredApiKey,
  loadStoredApiKey,
  saveStoredApiKey,
} from './utils/apiKeyUtils';
import { base64ToAudioBlob } from './utils/audioUtils';
import {
  GENERATE_TIMEOUT_MS,
  requestGenerateAudio,
} from './utils/generateAudio';
import {
  applyTemplate,
  type ResolvedTemplate,
} from './utils/dialogTemplates';
import {
  buildTtsRequestPayload,
  DEFAULT_SPEAKER_1_STYLE,
  DEFAULT_SPEAKER_1_VOICE,
  DEFAULT_SPEAKER_2_STYLE,
  DEFAULT_SPEAKER_2_VOICE,
  DEFAULT_SPEAKER_3_STYLE,
  DEFAULT_SPEAKER_3_VOICE,
  getTranscriptLimitError,
  parseTranscript,
  PREBUILT_VOICES,
  type SpeakerConfig,
  type SpeakerId,
} from './utils/transcriptParser';
import {
  loadStoredWorkspace,
  saveStoredWorkspace,
} from './utils/workspaceStorage';

type WorkspaceTab = 'editor' | 'turns';

function AppShell() {
  const { t, locale } = useI18n();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('editor');
  // Pulihkan workspace terakhir dari localStorage (naskah + pengaturan
  // speaker). Kalau belum pernah tersimpan, mulai dari sampel bawaan
  // sesuai bahasa aktif.
  const [storedWorkspace] = useState(() => loadStoredWorkspace());
  const storedVoice = (value: string, fallback: string) =>
    PREBUILT_VOICES.some((voice) => voice.name === value) ? value : fallback;
  const storedStyle = (value: string, fallback: string) =>
    value.trim().length > 0 ? value : fallback;

  const [transcript, setTranscript] = useState<string>(
    storedWorkspace?.transcript ?? SAMPLE_TRANSCRIPTS[locale]
  );
  // Konfigurasi speaker disimpan sebagai array generik — nambah speaker
  // ke-4 nanti tinggal tambah satu entri di sini.
  const [speakers, setSpeakers] = useState<SpeakerConfig[]>([
    {
      speaker: 'Speaker 1',
      voiceName: storedVoice(storedWorkspace?.speaker1Voice ?? '', DEFAULT_SPEAKER_1_VOICE),
      defaultStyle: storedStyle(storedWorkspace?.speaker1Style ?? '', DEFAULT_SPEAKER_1_STYLE),
    },
    {
      speaker: 'Speaker 2',
      voiceName: storedVoice(storedWorkspace?.speaker2Voice ?? '', DEFAULT_SPEAKER_2_VOICE),
      defaultStyle: storedStyle(storedWorkspace?.speaker2Style ?? '', DEFAULT_SPEAKER_2_STYLE),
    },
    {
      speaker: 'Speaker 3',
      voiceName: storedVoice(storedWorkspace?.speaker3Voice ?? '', DEFAULT_SPEAKER_3_VOICE),
      defaultStyle: storedStyle(storedWorkspace?.speaker3Style ?? '', DEFAULT_SPEAKER_3_STYLE),
    },
  ]);
  const [customStyles, setCustomStyles] = useState<Record<string, string>>({});

  const handleSpeakerVoiceChange = (speaker: SpeakerId, voice: string) => {
    setSpeakers((prev) =>
      prev.map((s) => (s.speaker === speaker ? { ...s, voiceName: voice } : s))
    );
  };

  const handleSpeakerStyleChange = (speaker: SpeakerId, style: string) => {
    setSpeakers((prev) =>
      prev.map((s) => (s.speaker === speaker ? { ...s, defaultStyle: style } : s))
    );
  };

  const [apiKey, setApiKey] = useState<string>(() => loadStoredApiKey());
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [lastTurnCount, setLastTurnCount] = useState<number | null>(null);

  // AbortController + timer untuk request generate yang sedang berjalan —
  // tombol Batal dan timeout 120 detik sama-sama meng-abort fetch ini.
  const generateAbortRef = useRef<AbortController | null>(null);
  const generateTimeoutRef = useRef<number | null>(null);
  const abortReasonRef = useRef<'user' | 'timeout' | null>(null);

  // Bersihkan timer generate yang tertinggal bila komponen dilepas
  // di tengah request (mis. navigasi) — jangan biarkan abort jalan liar.
  useEffect(() => {
    return () => {
      if (generateTimeoutRef.current !== null) {
        window.clearTimeout(generateTimeoutRef.current);
      }
      generateAbortRef.current?.abort();
    };
  }, []);

  const hasApiKey = apiKey.trim().length > 0;
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  // Autosave workspace (debounce 400 ms) supaya naskah tidak hilang
  // saat halaman di-refresh.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const bySpeaker = new Map(speakers.map((s) => [s.speaker, s]));
      saveStoredWorkspace({
        transcript,
        speaker1Voice: bySpeaker.get('Speaker 1')?.voiceName ?? '',
        speaker2Voice: bySpeaker.get('Speaker 2')?.voiceName ?? '',
        speaker3Voice: bySpeaker.get('Speaker 3')?.voiceName ?? '',
        speaker1Style: bySpeaker.get('Speaker 1')?.defaultStyle ?? '',
        speaker2Style: bySpeaker.get('Speaker 2')?.defaultStyle ?? '',
        speaker3Style: bySpeaker.get('Speaker 3')?.defaultStyle ?? '',
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [transcript, speakers]);

  const parsedTurns = useMemo(
    () => parseTranscript(transcript, customStyles),
    [transcript, customStyles]
  );

  // Jumlah speaker berbeda yang dipakai — judul hasil audio menyesuaikan:
  // naskah 1 speaker digenerate lewat mode single-voice, bukan multi-speaker.
  const usedSpeakerCount = useMemo(
    () => new Set(parsedTurns.map((turn) => turn.speaker)).size,
    [parsedTurns]
  );

  // Clean up object URLs to prevent memory leaks
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  const insertAtCursor = (snippet: string) => {
    setActiveTab('editor');
    const textarea = textareaRef.current;

    if (!textarea) {
      setTranscript((prev) => (prev ? `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${snippet}` : snippet));
      return;
    }

    const start = textarea.selectionStart ?? transcript.length;
    const end = textarea.selectionEnd ?? transcript.length;
    const before = transcript.slice(0, start);
    const after = transcript.slice(end);
    const needsLeadingSpace = before.length > 0 && !/[\s\n]$/.test(before);
    const needsTrailingSpace = after.length > 0 && !/^[\s\n]/.test(after);
    const inserted = `${needsLeadingSpace ? ' ' : ''}${snippet}${needsTrailingSpace ? ' ' : ''}`;
    const nextValue = `${before}${inserted}${after}`;
    setTranscript(nextValue);

    requestAnimationFrame(() => {
      textarea.focus();
      const nextCursor = start + inserted.length;
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleInsertVocalTag = (tag: string) => {
    insertAtCursor(tag);
  };

  const handleInsertSpeakerLabel = (speaker: SpeakerId) => {
    const prefix = transcript.trim().length === 0 ? `${speaker}: ` : `\n${speaker}: `;
    setActiveTab('editor');
    const textarea = textareaRef.current;
    if (!textarea) {
      setTranscript((prev) => `${prev}${prefix}`);
      return;
    }
    const start = textarea.selectionStart ?? transcript.length;
    const end = textarea.selectionEnd ?? transcript.length;
    const nextValue = `${transcript.slice(0, start)}${prefix}${transcript.slice(end)}`;
    setTranscript(nextValue);

    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + prefix.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const handleLoadSample = () => {
    setTranscript(SAMPLE_TRANSCRIPTS[locale]);
    setCustomStyles({});
    setErrorMessage(null);
  };

  // Memakai template: isi transkrip + pengaturan speaker dari template,
  // buang style per baris lama (ID turn berubah mengikuti isi baru),
  // lalu kembali ke tab editor supaya hasilnya langsung terlihat.
  const handleApplyTemplate = (template: ResolvedTemplate) => {
    const applied = applyTemplate(template);
    setTranscript(applied.transcript);
    setSpeakers(applied.speakers);
    setCustomStyles({});
    setErrorMessage(null);
    setActiveTab('editor');
  };

  const handleClear = () => {
    setTranscript('');
    setCustomStyles({});
    setErrorMessage(null);
  };

  const handleUpdateTurnStyle = (turnId: string, style: string) => {
    setCustomStyles((prev) => ({
      ...prev,
      [turnId]: style,
    }));
  };

  const handleResetTurnStyle = (turnId: string) => {
    setCustomStyles((prev) => {
      const next = { ...prev };
      delete next[turnId];
      return next;
    });
  };

  const handleApiKeyChange = (nextKey: string) => {
    setApiKey(nextKey);
    saveStoredApiKey(nextKey);
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const handleClearApiKey = () => {
    setApiKey('');
    clearStoredApiKey();
    setErrorMessage(null);
  };

  const handleGenerateAudio = async () => {
    setErrorMessage(null);

    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setErrorMessage(t('errorNoApiKey'));
      return;
    }

    // Batas naskah: tolak dengan pesan jelas, jangan diam-diam memotong.
    const limitError = getTranscriptLimitError(transcript, locale);
    if (limitError) {
      setErrorMessage(limitError);
      return;
    }

    const { payload, error } = buildTtsRequestPayload({
      turns: parsedTurns,
      speakers,
      locale,
    });

    if (error || !payload) {
      setErrorMessage(error ?? t('errorInvalidInput'));
      return;
    }

    const controller = new AbortController();
    generateAbortRef.current = controller;
    abortReasonRef.current = null;
    generateTimeoutRef.current = window.setTimeout(() => {
      abortReasonRef.current = 'timeout';
      controller.abort();
    }, GENERATE_TIMEOUT_MS);

    setIsGenerating(true);

    try {
      const result = await requestGenerateAudio(payload, trimmedKey, controller.signal, locale);

      const blob = base64ToAudioBlob(result.audioBase64, result.mimeType);
      const nextUrl = URL.createObjectURL(blob);

      setAudioUrl((prevUrl) => {
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        return nextUrl;
      });
      setLastTurnCount(result.turnCount);
      // Di layar kecil, hasil audio ada di bawah lipatan — gulir halus
      // ke panel preview supaya user langsung melihatnya.
      if (window.innerWidth < 1024) {
        requestAnimationFrame(() => {
          previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMessage(
          abortReasonRef.current === 'timeout'
            ? t('errorTimeout')
            : t('errorCancelled')
        );
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : t('errorConnection');
        setErrorMessage(msg);
      }
    } finally {
      if (generateTimeoutRef.current !== null) {
        window.clearTimeout(generateTimeoutRef.current);
        generateTimeoutRef.current = null;
      }
      if (generateAbortRef.current === controller) {
        generateAbortRef.current = null;
      }
      setIsGenerating(false);
    }
  };

  const handleCancelGenerate = () => {
    abortReasonRef.current = 'user';
    generateAbortRef.current?.abort();
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Responsive Top Header Bar with Gemini API Key Settings */}
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#0B0F17]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-6">
          <div className="flex items-center justify-between gap-4 shrink-0">
            <a
              href="/"
              className="flex items-center gap-2.5 shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <img
                src="/logo.webp"
                alt={t('logoAlt')}
                width={36}
                height={36}
                className="w-9 h-9 rounded-lg ring-1 ring-white/10 shrink-0"
              />
              <span className="text-lg font-display font-bold tracking-tight text-slate-100 whitespace-nowrap">
                Dialoq Studio
              </span>
              <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-300 bg-amber-400/10 border border-amber-400/30 rounded">
                BETA
              </span>
            </a>

            <div className="flex items-center gap-2 shrink-0">
              <LanguageSwitcher className="md:hidden" />
              <button
                type="button"
                onClick={handleLoadSample}
                aria-label={t('loadSample')}
                className="md:hidden min-h-[44px] px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                {t('loadSampleShort')}
              </button>
            </div>
          </div>

          <ApiKeyBar
            apiKey={apiKey}
            onApiKeyChange={handleApiKeyChange}
            onClearApiKey={handleClearApiKey}
          />

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={handleLoadSample}
              className="min-h-[38px] px-4 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {t('loadSample')}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="mb-6 flex flex-col gap-1.5">
          <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-100 text-balance">
            {t('heroTitle')}
          </h1>
          <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
            {t('heroSubtitle')}
          </p>
        </div>

        <div className="flex flex-col lg:flex-row items-start gap-6">
          <SpeakerSettingsPanel
            speakers={speakers}
            apiKey={apiKey}
            onSpeakerVoiceChange={handleSpeakerVoiceChange}
            onSpeakerStyleChange={handleSpeakerStyleChange}
            onInsertSpeakerLabel={handleInsertSpeakerLabel}
          />

          <div className="flex-1 w-full min-w-0 flex flex-col gap-6 order-first lg:order-none">
            <DialogTemplatePicker
              transcript={transcript}
              speakers={speakers}
              onApplyTemplate={handleApplyTemplate}
            />

            {/* Workspace Tabs & Content Container */}
            <section
              aria-label={t('workspaceAria')}
              className="bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-5"
            >
              <div
                role="tablist"
                aria-label={t('tablistAria')}
                className="inline-flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'editor'}
                  onClick={() => setActiveTab('editor')}
                  className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'editor'
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t('tabEditor')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'turns'}
                  onClick={() => setActiveTab('turns')}
                  className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                    activeTab === 'turns'
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t('tabTurns', { count: parsedTurns.length })}
                </button>
              </div>

              {activeTab === 'editor' ? (
                <TranscriptEditor
                  transcript={transcript}
                  onChange={setTranscript}
                  onClear={handleClear}
                  parsedCount={parsedTurns.length}
                  textareaRef={textareaRef}
                  onInsertVocalTag={handleInsertVocalTag}
                />
              ) : (
                <ParsedTurnsPanel
                  turns={parsedTurns}
                  speakers={speakers}
                  onUpdateTurnStyle={handleUpdateTurnStyle}
                  onResetTurnStyle={handleResetTurnStyle}
                  onSwitchToEditor={() => setActiveTab('editor')}
                  onLoadSample={handleLoadSample}
                />
              )}
            </section>

            <div ref={previewRef} className="scroll-mt-24">
              <AudioPreviewBar
                isGenerating={isGenerating}
                canGenerate={parsedTurns.length > 0 && !getTranscriptLimitError(transcript, locale)}
                hasApiKey={hasApiKey}
                audioUrl={audioUrl}
                errorMessage={errorMessage}
                lastTurnCount={lastTurnCount}
                speakerCount={usedSpeakerCount}
                turns={parsedTurns}
                speakers={speakers}
                apiKey={apiKey}
                onGenerate={handleGenerateAudio}
                onCancel={handleCancelGenerate}
              />
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-800/90 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-xs text-slate-500">
          <span>
            {t('footerVersion')}
          </span>
          <span className="flex items-center gap-3">
            <span>{t('footerPrivacy')}</span>
            <a
              href="https://github.com/kurokichi-dev/dialoq-studio-gemini"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
            >
              GitHub
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}

/**
 * Root component — LocaleProvider membungkus AppShell supaya seluruh UI
 * (termasuk switcher bahasa di header) memakai locale yang sama.
 */
export default function App() {
  return (
    <LocaleProvider>
      <AppShell />
    </LocaleProvider>
  );
}
