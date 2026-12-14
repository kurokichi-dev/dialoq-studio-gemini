import { AudioLines, ChevronDown, CircleHelp, FileText, FolderOpen, Github, Mic, Users, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiKeyBar } from './components/ApiKeyBar';
import { AudioPreviewBar } from './components/AudioPreviewBar';
import { DialogTemplatePicker } from './components/DialogTemplatePicker';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { OnboardingDialog } from './components/OnboardingDialog';
import { ProjectsDrawer, type ProjectsDrawerTab } from './components/ProjectsDrawer';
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
import {
  applyFinishingToWav,
  wavDurationSeconds,
  type FinishingSettings,
} from './utils/audioFinishing';
import {
  addHistoryEntry,
  deleteResume,
  loadResume,
  saveResume,
  type ResumeRecord,
} from './utils/audioStore';
import {
  defaultProjectData,
  duplicateProject,
  loadProjects,
  newProject,
  saveProjects,
  type ProjectData,
} from './utils/projects';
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
  getTranscriptLimitError,
  parseTranscript,
  type SpeakerConfig,
  type SpeakerId,
} from './utils/transcriptParser';

type WorkspaceTab = 'editor' | 'turns';
type MobileView = 'script' | 'voices' | 'audio';

interface GenerateResumeState {
  fingerprint: string;
  completed: Array<Uint8Array | null>;
  failedIndex: number;
  total: number;
}

const ONBOARDING_STORAGE_KEY = 'dialoq_onboarding_done_v1';

// loadProjects hanya sekali per muat halaman: initializer useState boleh
// dipanggil dua kali oleh StrictMode di dev, dan panggilan kedua akan
// membaca proyek yang baru saja ditulis panggilan pertama sebagai
// 'stored' — pengguna baru lalu tidak pernah melihat onboarding.
let initialProjectsCache: ReturnType<typeof loadProjects> | null = null;
function loadInitialProjects(options: Parameters<typeof loadProjects>[0]) {
  initialProjectsCache ??= loadProjects(options);
  return initialProjectsCache;
}

function onboardingAlreadyDone(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function AppShell() {
  const { t, locale } = useI18n();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('editor');
  const [mobileView, setMobileView] = useState<MobileView>('script');
  // Proyek adalah satu-satunya sumber kebenaran naskah/pemeran/speed/
  // finishing. Workspace v0.1.3 dimigrasi otomatis oleh loadProjects
  // (key lamanya dibiarkan utuh); pengguna baru mulai dari naskah contoh.
  const [initialProjects] = useState(() =>
    loadInitialProjects({
      sampleTranscript: SAMPLE_TRANSCRIPTS[locale],
      migratedName: t('projectMigrated'),
      untitledName: t('projectUntitled'),
    })
  );
  const [projectsState, setProjectsState] = useState(initialProjects.state);
  const activeProject =
    projectsState.projects.find((project) => project.id === projectsState.activeId) ??
    projectsState.projects[0];
  const { transcript, speakers, speed, finishing } = activeProject.data;

  const updateActiveData = (update: (data: ProjectData) => ProjectData) => {
    setProjectsState((prev) => ({
      ...prev,
      projects: prev.projects.map((project) =>
        project.id === prev.activeId
          ? { ...project, updatedAt: Date.now(), data: update(project.data) }
          : project
      ),
    }));
  };
  const setTranscript = (value: string | ((prev: string) => string)) =>
    updateActiveData((data) => ({
      ...data,
      transcript: typeof value === 'function' ? value(data.transcript) : value,
    }));
  const setSpeakers = (
    value: SpeakerConfig[] | ((prev: SpeakerConfig[]) => SpeakerConfig[])
  ) =>
    updateActiveData((data) => ({
      ...data,
      speakers: typeof value === 'function' ? value(data.speakers) : value,
    }));
  const setSpeed = (next: number) => updateActiveData((data) => ({ ...data, speed: next }));
  const setFinishing = (next: FinishingSettings) =>
    updateActiveData((data) => ({ ...data, finishing: next }));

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
  const [isProcessingSpeed, setIsProcessingSpeed] = useState(false);
  const [generateProgress, setGenerateProgress] = useState<{ current: number; total: number } | null>(null);
  const [resumeState, setResumeState] = useState<GenerateResumeState | null>(null);
  const [completedFingerprint, setCompletedFingerprint] = useState<string | null>(null);
  const [lastTurnCount, setLastTurnCount] = useState<number | null>(null);
  const [drawerTab, setDrawerTab] = useState<ProjectsDrawerTab | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [persistedResume, setPersistedResume] = useState<ResumeRecord | null>(null);
  // Onboarding hanya untuk pengguna yang benar-benar baru: belum ada
  // proyek/workspace lama, belum ada API key, dan belum pernah ditutup.
  const [onboardingOpen, setOnboardingOpen] = useState(
    () =>
      initialProjects.source === 'new' &&
      apiKey.trim().length === 0 &&
      !onboardingAlreadyDone()
  );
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

  // Autosave semua proyek (debounce 400 ms). Key workspace lama
  // (dialoq_workspace_v1) sengaja tidak dihapus atau diubah.
  useEffect(() => {
    const timer = window.setTimeout(() => saveProjects(projectsState), 400);
    return () => window.clearTimeout(timer);
  }, [projectsState]);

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

  // Titik lanjut proyek aktif dimuat dari IndexedDB tiap proyek dibuka,
  // jadi chunk yang selesai tahan refresh maupun ganti proyek.
  useEffect(() => {
    let cancelled = false;
    setPersistedResume(null);
    void loadResume(activeProject.id).then((record) => {
      if (!cancelled) setPersistedResume(record);
    });
    return () => { cancelled = true; };
  }, [activeProject.id]);

  // Resume hanya sah untuk naskah/voice/style yang persis sama. Record
  // yang fingerprint-nya tidak lagi cocok (naskah diedit, voice diganti),
  // kosong, atau sudah lengkap tidak ditawarkan dan dibersihkan.
  useEffect(() => {
    if (isGenerating) return;
    const fingerprint = generationPlan?.fingerprint ?? '';
    if (persistedResume && persistedResume.projectId === activeProject.id) {
      const done = persistedResume.completed.filter(Boolean).length;
      if (
        fingerprint &&
        persistedResume.fingerprint === fingerprint &&
        done > 0 &&
        done < persistedResume.total
      ) {
        setResumeState((prev) =>
          prev?.completed === persistedResume.completed
            ? prev
            : {
                fingerprint,
                completed: persistedResume.completed,
                failedIndex: Math.min(
                  Math.max(persistedResume.failedIndex, 0),
                  persistedResume.total - 1
                ),
                total: persistedResume.total,
              }
        );
      } else {
        void deleteResume(persistedResume.projectId);
        setPersistedResume(null);
        setResumeState(null);
      }
      return;
    }
    if (resumeState && resumeState.fingerprint !== fingerprint) {
      // Termasuk record tanpa chunk selesai (batal/gagal di bagian 1)
      // yang sengaja tidak dipegang sebagai persistedResume.
      void deleteResume(activeProject.id);
      setResumeState(null);
    }
  }, [persistedResume, generationPlan, isGenerating, activeProject.id, resumeState]);

  // Pipeline audio lokal: mentah -> speed -> finishing, untuk preview,
  // download, riwayat, dan export per turn. Speed (WSOLA) mengubah peak
  // dan tepi audio, jadi finishing jalan terakhir: normalisasi mengunci
  // level akhir, trim memotong hening di tepi yang sebenarnya, dan fade
  // menutup ujung yang sebenarnya. Semua dari audio mentah di memori —
  // mengubah slider/sakelar tidak pernah memanggil API.
  useEffect(() => {
    if (!rawAudio) {
      setAudioUrl(null);
      setIsProcessingSpeed(false);
      return;
    }
    const needsProcessing =
      speed !== 1 || finishing.normalize || finishing.trimSilence || finishing.fade;
    setIsProcessingSpeed(needsProcessing);
    const timer = window.setTimeout(() => {
      try {
        const bytes = applyFinishingToWav(applySpeedToWav(rawAudio, speed), finishing);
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
    }, needsProcessing ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [rawAudio, speed, finishing, t]);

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

  // --- Proyek ---------------------------------------------------------
  // Ganti proyek membersihkan sesi (style per baris, error, audio di
  // memori); resume proyek tujuan dimuat efek IndexedDB di atas.
  const clearSession = () => {
    setCustomStyles({});
    setErrorMessage(null);
    setNoticeMessage(null);
    setRawAudio(null);
    setCompletedFingerprint(null);
    setLastTurnCount(null);
    setResumeState(null);
    setPersistedResume(null);
    setActiveTab('editor');
  };

  const uniqueProjectName = (base: string) => {
    const names = new Set(projectsState.projects.map((project) => project.name));
    if (!names.has(base)) return base;
    let n = 2;
    while (names.has(`${base} ${n}`)) n++;
    return `${base} ${n}`;
  };

  const handleOpenProject = (id: string) => {
    if (id === activeProject.id || isGenerating) return;
    clearSession();
    setProjectsState((prev) => ({ ...prev, activeId: id }));
  };

  const handleNewProject = () => {
    if (isGenerating) return;
    const project = newProject(uniqueProjectName(t('projectUntitled')), defaultProjectData(''));
    clearSession();
    setProjectsState((prev) => ({
      ...prev,
      activeId: project.id,
      projects: [...prev.projects, project],
    }));
    setMobileView('script');
  };

  const handleRenameProject = (id: string, name: string) => {
    setProjectsState((prev) => ({
      ...prev,
      projects: prev.projects.map((project) =>
        project.id === id ? { ...project, name, updatedAt: Date.now() } : project
      ),
    }));
  };

  const handleDuplicateProject = (id: string) => {
    const source = projectsState.projects.find((project) => project.id === id);
    if (!source || isGenerating) return;
    const copy = duplicateProject(
      source,
      uniqueProjectName(t('projectCopyName', { name: source.name }))
    );
    setProjectsState((prev) => ({ ...prev, projects: [...prev.projects, copy] }));
  };

  const handleImportProject = (name: string, data: ProjectData) => {
    if (isGenerating) return;
    const project = newProject(name.trim() || t('projectUntitled'), data);
    clearSession();
    setProjectsState((prev) => ({
      ...prev,
      activeId: project.id,
      projects: [...prev.projects, project],
    }));
    setMobileView('script');
  };

  const handleDeleteProject = (id: string) => {
    if (isGenerating) return;
    void deleteResume(id);
    const remaining = projectsState.projects.filter((project) => project.id !== id);
    if (id === activeProject.id) clearSession();
    if (remaining.length === 0) {
      // Proyek terakhir: gantinya proyek kosong baru, ruang tidak pernah kosong.
      const replacement = newProject(t('projectUntitled'), defaultProjectData(''));
      setProjectsState({ version: 1, activeId: replacement.id, projects: [replacement] });
      return;
    }
    setProjectsState((prev) => ({
      ...prev,
      projects: remaining,
      activeId: prev.activeId === id ? remaining[0].id : prev.activeId,
    }));
  };

  const handleDiscardResume = () => {
    void deleteResume(activeProject.id);
    setPersistedResume(null);
    setResumeState(null);
  };

  const closeOnboarding = () => {
    setOnboardingOpen(false);
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // Privacy mode: panduan tetap bisa dibuka dari tombol bantuan.
    }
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
    // Proyek dan pengaturan dikunci saat mulai: riwayat dan resume harus
    // menunjuk proyek yang benar-benar digenerate.
    const project = activeProject;
    setNoticeMessage(null);
    if (!resume) {
      // Generate dari nol menimpa titik lanjut lama.
      setResumeState(null);
      setPersistedResume(null);
      void deleteResume(project.id);
    }
    cancelRequestedRef.current = false;
    setIsGenerating(true);

    try {
      const parts = await generateChunksSequentially({
        items: payloads,
        completed,
        onProgress: (current, total) => setGenerateProgress({ current, total }),
        // Tiap chunk sukses langsung disimpan: refresh di tengah generate
        // tidak membuang bagian yang sudah dibayar API.
        onChunkComplete: (index, completedChunks) => {
          const next = completedChunks.findIndex((chunk) => !chunk);
          void saveResume({
            projectId: project.id,
            fingerprint,
            total: payloads.length,
            failedIndex: next === -1 ? index : next,
            completed: completedChunks,
            updatedAt: Date.now(),
          });
        },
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
        setPersistedResume(null);
        void deleteResume(project.id);
        setErrorMessage(t('errorAudioProcess'));
        return;
      }
      setRawAudio(joined);
      setCompletedFingerprint(fingerprint);
      setLastTurnCount(parsedTurns.length);
      setResumeState(null);
      setPersistedResume(null);
      void deleteResume(project.id);
      // Riwayat menyimpan audio terproses (speed + finishing saat ini).
      // Gagal menyimpan tidak menggagalkan generate — cukup pemberitahuan.
      try {
        const processed = applyFinishingToWav(applySpeedToWav(joined, speed), finishing);
        const entry = await addHistoryEntry({
          projectId: project.id,
          projectName: project.name,
          createdAt: Date.now(),
          durationSeconds: wavDurationSeconds(processed),
          speed,
          finishing: { ...finishing },
          turnCount: parsedTurns.length,
          audio: processed,
        });
        if (entry) setHistoryVersion((version) => version + 1);
        else setNoticeMessage(t('historyStorageFailed'));
      } catch {
        setNoticeMessage(t('historyStorageFailed'));
      }
      if (window.innerWidth < 1024) setMobileView('audio');
    } catch (err: unknown) {
      if (err instanceof ChunkedGenerationError) {
        // Gagal maupun batal oleh pengguna: bagian yang selesai disimpan
        // dan tetap bisa dilanjutkan (atau dibuang lewat tombol di deck).
        const record: ResumeRecord = {
          projectId: project.id,
          fingerprint,
          total: payloads.length,
          failedIndex: err.chunkIndex,
          completed: err.completed,
          updatedAt: Date.now(),
        };
        void saveResume(record);
        setPersistedResume(
          err.completed.some(Boolean) ? record : null
        );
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
        <div className="h-full px-2.5 sm:px-5 flex items-center gap-1.5 sm:gap-4">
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
          <span className="hidden lg:inline text-[11px] font-mono text-room-400">v1.0.0</span>

          <div className="flex-1" />

          <ApiKeyBar
            apiKey={apiKey}
            onApiKeyChange={handleApiKeyChange}
            onClearApiKey={handleClearApiKey}
          />
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setOnboardingOpen(true)}
            aria-label={t('onboardingHelpAria')}
            title={t('onboardingHelpAria')}
            aria-haspopup="dialog"
            className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-room-800 text-room-300 transition-colors hover:border-room-600 hover:text-amber-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <CircleHelp className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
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
            <div className="min-h-14 shrink-0 px-3 sm:px-5 py-2 flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2 border-b border-room-800/80">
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

              <button
                type="button"
                onClick={() => setDrawerTab('projects')}
                aria-haspopup="dialog"
                aria-label={t('projectOpenButtonAria', { name: activeProject.name })}
                title={activeProject.name}
                className="inline-flex min-h-11 min-w-0 max-w-[42vw] cursor-pointer items-center gap-2 rounded-full border border-room-700/80 bg-room-900 px-3.5 text-xs font-semibold text-room-100 transition-colors hover:bg-room-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 sm:max-w-[210px]"
              >
                <FolderOpen className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span className="min-w-0 truncate">{activeProject.name}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-room-400" aria-hidden="true" />
              </button>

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
                <span className="hidden sm:inline lg:hidden">{t('loadSampleShort')}</span>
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
            finishing={finishing}
            onFinishingChange={setFinishing}
            onDiscardResume={handleDiscardResume}
            onOpenHistory={() => setDrawerTab('history')}
            noticeMessage={noticeMessage}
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

      {drawerTab && (
        <ProjectsDrawer
          tab={drawerTab}
          onTabChange={setDrawerTab}
          projects={projectsState.projects}
          activeId={activeProject.id}
          busy={isGenerating}
          historyVersion={historyVersion}
          onClose={() => setDrawerTab(null)}
          onOpen={handleOpenProject}
          onNew={handleNewProject}
          onRename={handleRenameProject}
          onDuplicate={handleDuplicateProject}
          onDelete={handleDeleteProject}
          onImport={handleImportProject}
        />
      )}
      {onboardingOpen && <OnboardingDialog onClose={closeOnboarding} />}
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
