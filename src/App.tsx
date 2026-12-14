import { AudioLines, FileText, Github, Mic, Users, Volume2 } from 'lucide-react';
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
import { base64ToUint8Array } from './utils/audioUtils';
import { ChunkedGenerationError, generateChunksSequentially } from './utils/chunkedGeneration';
import { chunkRunFingerprint, planChunkPayloads } from './utils/chunkPlanner';
import { applySpeedToWav, concatWavBytes, normalizeSpeed } from './utils/wavAudio';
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
type MobileView = 'script' | 'voices' | 'audio';

interface GenerateResumeState {
  fingerprint: string;
  completed: Array<Uint8Array | null>;
  failedIndex: number;
  total: number;
}

function AppShell() {
  const { t, locale } = useI18n();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('editor');
  const [mobileView, setMobileView] = useState<MobileView>('script');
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
  const [rawAudio, setRawAudio] = useState<Uint8Array | null>(null);
  const [speed, setSpeed] = useState(() => normalizeSpeed(storedWorkspace?.speed));
  const [isProcessingSpeed, setIsProcessingSpeed] = useState(false);
  const [generateProgress, setGenerateProgress] = useState<{ current: number; total: number } | null>(null);
  const [resumeState, setResumeState] = useState<GenerateResumeState | null>(null);
  const [completedFingerprint, setCompletedFingerprint] = useState<string | null>(null);
  const [lastTurnCount, setLastTurnCount] = useState<number | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const cancelRequestedRef = useRef(false);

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
        speed,
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [transcript, speakers, speed]);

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

  const generationPlan = useMemo(() => {
    if (parsedTurns.length === 0) return null;
    const built = buildTtsRequestPayload({ turns: parsedTurns, speakers, locale });
    if (!built.payload) return { payloads: [], fingerprint: '', error: built.error };
    const payloads = planChunkPayloads(built.payload);
    return { payloads, fingerprint: chunkRunFingerprint(payloads), error: null };
  }, [parsedTurns, speakers, locale]);

  // Resume hanya sah untuk naskah/voice/style yang persis sama.
  useEffect(() => {
    if (resumeState && resumeState.fingerprint !== generationPlan?.fingerprint) {
      setResumeState(null);
    }
  }, [generationPlan, resumeState]);

  // Speed diproses dari audio mentah di memori; mengubah slider tidak
  // pernah memanggil Gemini lagi. Debounce singkat agar drag tetap ringan.
  useEffect(() => {
    if (!rawAudio) {
      setAudioUrl(null);
      setIsProcessingSpeed(false);
      return;
    }
    setIsProcessingSpeed(speed !== 1);
    const timer = window.setTimeout(() => {
      try {
        const bytes = applySpeedToWav(rawAudio, speed);
        const nextUrl = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/wav' }));
        const oldUrl = audioUrlRef.current;
        audioUrlRef.current = nextUrl;
        setAudioUrl(nextUrl);
        if (oldUrl) window.setTimeout(() => URL.revokeObjectURL(oldUrl), 0);
      } catch {
        setErrorMessage(t('errorAudioProcess'));
      } finally {
        setIsProcessingSpeed(false);
      }
    }, speed === 1 ? 0 : 200);
    return () => window.clearTimeout(timer);
  }, [rawAudio, speed, t]);

  useEffect(() => () => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
  }, []);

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
    setMobileView('script');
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
    setMobileView('script');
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

  const runGenerateAudio = async (resume: boolean) => {
    if (window.innerWidth < 1024) setMobileView('audio');
    setErrorMessage(null);
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setErrorMessage(t('errorNoApiKey'));
      return;
    }
    const limitError = getTranscriptLimitError(transcript, locale);
    if (limitError) {
      setErrorMessage(limitError);
      return;
    }
    if (!generationPlan || generationPlan.error || generationPlan.payloads.length === 0) {
      setErrorMessage(generationPlan?.error ?? t('errorInvalidInput'));
      return;
    }

    const { payloads, fingerprint } = generationPlan;
    const completed = resume && resumeState?.fingerprint === fingerprint
      ? resumeState.completed
      : undefined;
    cancelRequestedRef.current = false;
    setIsGenerating(true);

    try {
      const parts = await generateChunksSequentially({
        items: payloads,
        completed,
        onProgress: (current, total) => setGenerateProgress({ current, total }),
        request: async (payload) => {
          if (cancelRequestedRef.current) {
            throw new DOMException('The operation was aborted.', 'AbortError');
          }
          const controller = new AbortController();
          generateAbortRef.current = controller;
          abortReasonRef.current = null;
          // Timeout 120 detik untuk chunk ini saja, bukan total naskah.
          generateTimeoutRef.current = window.setTimeout(() => {
            abortReasonRef.current = 'timeout';
            controller.abort();
          }, GENERATE_TIMEOUT_MS);
          try {
            const result = await requestGenerateAudio(payload, trimmedKey, controller.signal, locale);
            return base64ToUint8Array(result.audioBase64);
          } finally {
            if (generateTimeoutRef.current !== null) {
              window.clearTimeout(generateTimeoutRef.current);
              generateTimeoutRef.current = null;
            }
            if (generateAbortRef.current === controller) generateAbortRef.current = null;
          }
        },
      });

      let joined: Uint8Array;
      try {
        joined = concatWavBytes(parts);
      } catch {
        setResumeState(null);
        setErrorMessage(t('errorAudioProcess'));
        return;
      }
      setRawAudio(joined);
      setCompletedFingerprint(fingerprint);
      setLastTurnCount(parsedTurns.length);
      setResumeState(null);
      if (window.innerWidth < 1024) setMobileView('audio');
    } catch (err: unknown) {
      if (err instanceof ChunkedGenerationError) {
        setResumeState({
          fingerprint,
          completed: err.completed,
          failedIndex: err.chunkIndex,
          total: payloads.length,
        });
        const original = err.originalError;
        if (original instanceof DOMException && original.name === 'AbortError') {
          setErrorMessage(abortReasonRef.current === 'timeout' ? t('errorTimeout') : t('errorCancelled'));
        } else {
          setErrorMessage(t('errorChunkFailed', {
            current: err.chunkIndex + 1,
            total: payloads.length,
            message: original instanceof Error ? original.message : t('errorConnection'),
          }));
        }
      } else {
        setErrorMessage(err instanceof Error ? err.message : t('errorConnection'));
      }
    } finally {
      setGenerateProgress(null);
      setIsGenerating(false);
    }
  };

  const handleGenerateAudio = () => void runGenerateAudio(false);
  const handleResumeGenerate = () => void runGenerateAudio(true);

  const handleCancelGenerate = () => {
    cancelRequestedRef.current = true;
    abortReasonRef.current = 'user';
    generateAbortRef.current?.abort();
  };

  const canGenerate =
    parsedTurns.length > 0 && !getTranscriptLimitError(transcript, locale);

  // Status tiap bagian auto-chunking untuk track di deck — status nyata
  // dari progres/resume, bukan waveform karangan.
  const chunkSegments = useMemo<Array<'done' | 'active' | 'failed' | 'pending'>>(() => {
    if (resumeState && !isGenerating) {
      return Array.from({ length: resumeState.total }, (_, i) =>
        resumeState.completed[i] ? 'done' : i === resumeState.failedIndex ? 'failed' : 'pending'
      );
    }
    const total = generateProgress?.total ?? generationPlan?.payloads.length ?? 0;
    if (isGenerating && generateProgress) {
      return Array.from({ length: total }, (_, i) =>
        i < generateProgress.current - 1 ? 'done' : i === generateProgress.current - 1 ? 'active' : 'pending'
      );
    }
    const finished = completedFingerprint !== null && completedFingerprint === generationPlan?.fingerprint;
    return Array.from({ length: total }, () => (finished ? 'done' as const : 'pending' as const));
  }, [resumeState, isGenerating, generateProgress, generationPlan, completedFingerprint]);

  const mobileNav: Array<{ view: MobileView; label: string; Icon: typeof FileText }> = [
    { view: 'script', label: t('scriptTab'), Icon: FileText },
    { view: 'voices', label: t('voicesTab'), Icon: Users },
    { view: 'audio', label: t('audioTab'), Icon: AudioLines },
  ];

  return (
    <div className="room-shell h-dvh text-room-100 flex flex-col overflow-hidden">
      <h1 className="sr-only">{t('heroTitle')}</h1>

      {/* Bilah atas ruang rekaman — identitas, status key, bahasa. */}
      <header className="relative z-40 h-16 shrink-0 border-b border-room-800 bg-room-950/95">
        <div className="h-full px-3 sm:px-5 flex items-center gap-2.5 sm:gap-4">
          <a
            href="/"
            className="flex items-center gap-2.5 shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <img
              src="/logo.webp"
              alt={t('logoAlt')}
              width={40}
              height={40}
              className="w-10 h-10 rounded-xl ring-1 ring-violet-300/30 shrink-0"
            />
            <span className="hidden min-[420px]:flex flex-col leading-none">
              <span className="text-[17px] font-display font-bold tracking-tight text-room-50 whitespace-nowrap">
                Dialoq Studio
              </span>
              <span className="mt-1 text-[11px] font-medium text-amber-300 whitespace-nowrap">
                {t('roomLabel')}
              </span>
            </span>
          </a>
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] font-mono text-room-400">
            v0.1.3
            <span className="px-1.5 py-0.5 text-[10px] font-sans font-bold tracking-wide text-room-950 bg-amber-300 rounded">
              BETA
            </span>
          </span>

          <div className="flex-1" />

          <ApiKeyBar
            apiKey={apiKey}
            onApiKeyChange={handleApiKeyChange}
            onClearApiKey={handleClearApiKey}
          />
          <LanguageSwitcher />
          <a
            href="https://github.com/kurokichi-dev/dialoq-studio-gemini"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            title={t('footerVersion')}
            className="hidden lg:inline-flex items-center justify-center w-10 h-10 text-room-300 hover:text-amber-200 border border-room-800 hover:border-room-600 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Github className="w-4.5 h-4.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main className="flex-1 min-h-0 flex flex-col">
        <div
          className={`${mobileView === 'audio' ? 'hidden' : 'flex'} lg:flex flex-1 min-h-0`}
        >
          {/* Rail pemeran */}
          <div
            className={`${mobileView === 'voices' ? 'flex' : 'hidden'} lg:flex w-full lg:w-[312px] xl:w-[336px] shrink-0 min-h-0 lg:border-r border-room-800 bg-rail`}
          >
            <SpeakerSettingsPanel
              speakers={speakers}
              apiKey={apiKey}
              onSpeakerVoiceChange={handleSpeakerVoiceChange}
              onSpeakerStyleChange={handleSpeakerStyleChange}
              onInsertSpeakerLabel={handleInsertSpeakerLabel}
            />
          </div>

          {/* Lembar naskah */}
          <section
            aria-label={t('workspaceAria')}
            className={`${mobileView === 'script' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 min-h-0 flex-col`}
          >
            <div className="min-h-14 shrink-0 px-3 sm:px-5 py-2 flex flex-wrap lg:flex-nowrap items-center gap-2 border-b border-room-800/80">
              <div
                role="tablist"
                aria-label={t('tablistAria')}
                className="inline-flex items-center gap-1 p-1 bg-room-950 border border-room-800 rounded-lg shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'editor'}
                  onClick={() => setActiveTab('editor')}
                  className={`min-h-[40px] px-3 sm:px-4 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'editor'
                      ? 'bg-violet-400 text-white'
                      : 'text-room-300 hover:text-room-50'
                  }`}
                >
                  {t('tabEditor')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'turns'}
                  onClick={() => setActiveTab('turns')}
                  className={`min-h-[40px] px-3 sm:px-4 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                    activeTab === 'turns'
                      ? 'bg-violet-400 text-white'
                      : 'text-room-300 hover:text-room-50'
                  }`}
                >
                  {t('tabTurns', { count: parsedTurns.length })}
                </button>
              </div>

              <div className="flex-1 hidden sm:block" />

              <DialogTemplatePicker
                transcript={transcript}
                speakers={speakers}
                onApplyTemplate={handleApplyTemplate}
              />
              <button
                type="button"
                onClick={handleLoadSample}
                aria-label={t('loadSample')}
                title={t('loadSample')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] lg:min-h-[40px] px-3 text-xs font-medium text-room-200 hover:text-amber-200 border border-room-700 hover:border-room-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span className="hidden xl:inline">{t('loadSample')}</span>
                <span className="hidden sm:inline xl:hidden">{t('loadSampleShort')}</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 p-3 sm:p-5">
              <div className="script-sheet h-full min-h-0 rounded-2xl border border-room-800 p-4 sm:p-5">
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
              </div>
            </div>

            {/* Generate tetap sejempol di mobile, tanpa pindah tab dulu. */}
            <div className="lg:hidden shrink-0 px-3 pb-3">
              <button
                type="button"
                onClick={isGenerating ? () => setMobileView('audio') : handleGenerateAudio}
                disabled={!isGenerating && (!canGenerate || !hasApiKey)}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-5 text-sm font-bold text-room-950 bg-amber-300 hover:bg-amber-200 disabled:bg-room-800 disabled:text-room-500 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
              >
                <Volume2 className="w-5 h-5" aria-hidden="true" />
                {isGenerating ? t('generating') : t('generateAudio')}
              </button>
            </div>
          </section>
        </div>

        {/* Deck transport */}
        <div
          ref={previewRef}
          className={`${mobileView === 'audio' ? 'flex-1 min-h-0' : 'hidden'} lg:block lg:flex-none lg:shrink-0`}
        >
          <AudioPreviewBar
            isGenerating={isGenerating}
            canGenerate={canGenerate}
            hasApiKey={hasApiKey}
            audioUrl={audioUrl}
            errorMessage={errorMessage}
            lastTurnCount={lastTurnCount}
            speakerCount={usedSpeakerCount}
            turns={parsedTurns}
            speakers={speakers}
            apiKey={apiKey}
            speed={speed}
            onSpeedChange={(value) => setSpeed(normalizeSpeed(value))}
            isProcessingSpeed={isProcessingSpeed}
            generateProgress={generateProgress}
            resumeInfo={resumeState ? { current: resumeState.failedIndex + 1, total: resumeState.total } : null}
            chunkSegments={chunkSegments}
            onGenerate={handleGenerateAudio}
            onResume={handleResumeGenerate}
            onCancel={handleCancelGenerate}
          />
        </div>
      </main>

      {/* Navigasi bawah mobile — benar-benar mengganti area kerja. */}
      <nav
        aria-label={t('mobileNavAria')}
        className="lg:hidden shrink-0 grid grid-cols-3 border-t border-room-800 bg-rail pb-[env(safe-area-inset-bottom)]"
      >
        {mobileNav.map(({ view, label, Icon }) => (
          <button
            key={view}
            type="button"
            aria-current={mobileView === view ? 'page' : undefined}
            onClick={() => setMobileView(view)}
            className={`relative min-h-[64px] flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
              mobileView === view ? 'text-amber-200' : 'text-room-400'
            }`}
          >
            {mobileView === view && (
              <span aria-hidden="true" className="absolute top-0 h-0.5 w-12 rounded-full bg-amber-300" />
            )}
            <Icon className="w-5 h-5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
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
