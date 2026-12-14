import {
  Check,
  Copy,
  Download,
  FolderOpen,
  History,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  deleteHistoryEntry,
  getHistoryAudio,
  listHistory,
  type HistoryMeta,
} from '../utils/audioStore';
import { formatTime } from '../utils/audioUtils';
import { useI18n } from '../utils/i18nContext';
import {
  parseProjectImport,
  serializeProject,
  type DialoqProject,
  type ProjectData,
} from '../utils/projects';
import { ConfirmDialog } from './ConfirmDialog';
import { useFocusTrap } from './useFocusTrap';

export type ProjectsDrawerTab = 'projects' | 'history';

interface ProjectsDrawerProps {
  tab: ProjectsDrawerTab;
  onTabChange: (tab: ProjectsDrawerTab) => void;
  projects: DialoqProject[];
  activeId: string;
  /** Generate berjalan: ganti/ubah proyek dikunci, ekspor & riwayat tetap boleh. */
  busy: boolean;
  /** Naik tiap hasil baru masuk riwayat, supaya daftar segar tanpa polling. */
  historyVersion: number;
  onClose: () => void;
  onOpen: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onImport: (name: string, data: ProjectData) => void;
}

/** Nama file aman dari nama proyek: tanpa pemisah path/karakter kontrol. */
function sanitizeFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '');
  return cleaned || 'dialoq';
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const iconButton =
  'inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-room-400 transition-colors hover:bg-room-800 hover:text-room-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300';

/**
 * Drawer kanan Proyek | Riwayat — rak naskah dan hasil rekaman Ruang
 * Rekaman. Satu drawer dua tab supaya header/deck tidak penuh tombol;
 * di mobile terjangkau dari tombol proyek di atas editor dan tombol
 * Riwayat di deck.
 */
export function ProjectsDrawer({
  tab,
  onTabChange,
  projects,
  activeId,
  busy,
  historyVersion,
  onClose,
  onOpen,
  onNew,
  onRename,
  onDuplicate,
  onDelete,
  onImport,
}: ProjectsDrawerProps) {
  const { t, locale } = useI18n();
  const panelRef = useRef<HTMLElement | null>(null);
  useFocusTrap(true, panelRef, onClose);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmProject, setConfirmProject] = useState<DialoqProject | null>(null);
  const [confirmEntry, setConfirmEntry] = useState<HistoryMeta | null>(null);
  const [entries, setEntries] = useState<HistoryMeta[]>([]);
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const playingUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (tab !== 'history') return;
    let cancelled = false;
    void listHistory().then((list) => {
      if (!cancelled) setEntries(list);
    });
    return () => { cancelled = true; };
  }, [tab, historyVersion]);

  useEffect(() => () => {
    if (playingUrlRef.current) URL.revokeObjectURL(playingUrlRef.current);
  }, []);

  const dateFormat = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const formatSpeed = (speed: number) =>
    `${locale === 'id' ? speed.toFixed(2).replace('.', ',') : speed.toFixed(2)}x`;
  const formatSize = (bytes: number) => {
    const value = bytes >= 1024 * 1024 ? bytes / (1024 * 1024) : bytes / 1024;
    const unit = bytes >= 1024 * 1024 ? 'MB' : 'KB';
    const text = value.toFixed(value >= 10 ? 0 : 1);
    return `${locale === 'id' ? text.replace('.', ',') : text} ${unit}`;
  };

  const commitRename = (id: string) => {
    const name = draftName.trim();
    if (name) onRename(id, name);
    setEditingId(null);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    let text = '';
    try {
      text = await file.text();
    } catch {
      setError(t('projectImportInvalid'));
      return;
    }
    const parsed = parseProjectImport(text);
    if (!parsed) {
      setError(t('projectImportInvalid'));
      return;
    }
    onImport(parsed.name, parsed.data);
    onClose();
  };

  const handlePlay = async (entry: HistoryMeta) => {
    setError(null);
    const bytes = await getHistoryAudio(entry.id);
    if (!bytes) {
      setError(t('historyAudioMissing'));
      return;
    }
    if (playingUrlRef.current) URL.revokeObjectURL(playingUrlRef.current);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/wav' }));
    playingUrlRef.current = url;
    setPlaying({ id: entry.id, url });
  };

  const handleDownloadEntry = async (entry: HistoryMeta) => {
    setError(null);
    const bytes = await getHistoryAudio(entry.id);
    if (!bytes) {
      setError(t('historyAudioMissing'));
      return;
    }
    downloadBlob(
      new Blob([bytes as BlobPart], { type: 'audio/wav' }),
      `${sanitizeFileName(entry.projectName)}.wav`
    );
  };

  const tabs: Array<{ id: ProjectsDrawerTab; label: string; Icon: typeof FolderOpen }> = [
    { id: 'projects', label: t('projectsTab'), Icon: FolderOpen },
    { id: 'history', label: t('historyTab'), Icon: History },
  ];

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-room-950/70" onClick={onClose} aria-hidden="true" />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={tab === 'projects' ? t('projectsTitle') : t('historyTitle')}
        tabIndex={-1}
        className="absolute right-0 top-0 flex h-full min-h-0 w-[min(94vw,420px)] flex-col border-l border-room-800 bg-rail shadow-2xl shadow-black/60"
      >
        <div className="shrink-0 border-b border-room-800 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold tracking-tight text-room-50">
                {tab === 'projects' ? t('projectsTitle') : t('historyTitle')}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-room-400">
                {tab === 'projects' ? t('projectsDesc') : t('historyDesc')}
              </p>
            </div>
            <button
              type="button"
              data-autofocus
              onClick={onClose}
              aria-label={t('closePanel')}
              className="-mr-2 -mt-1 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-room-400 transition-colors hover:bg-room-800 hover:text-room-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
          <div
            role="tablist"
            aria-label={`${t('projectsTab')} / ${t('historyTab')}`}
            className="mt-3 grid grid-cols-2 gap-1 rounded-lg border border-room-800 bg-room-950 p-1"
          >
            {tabs.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => { onTabChange(id); setError(null); }}
                className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 ${
                  tab === id ? 'bg-violet-400 text-white' : 'text-room-300 hover:text-room-50'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <p role="alert" className="mb-3 rounded-xl border border-rose-800/70 bg-rose-950/40 px-3.5 py-3 text-xs leading-relaxed text-rose-200">
              {error}
            </p>
          )}

          {tab === 'projects' ? (
            <>
              {busy && (
                <p role="status" className="mb-3 rounded-xl border border-amber-800/50 bg-amber-950/30 px-3.5 py-3 text-xs leading-relaxed text-amber-200">
                  {t('projectBusyHint')}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => { onNew(); onClose(); }}
                  className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 text-xs font-bold text-room-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-room-800 disabled:text-room-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t('projectNew')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-room-700 bg-room-800 px-4 text-xs font-semibold text-room-100 transition-colors hover:bg-room-700 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {t('projectImport')}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  aria-label={t('projectImport')}
                  className="hidden"
                  onChange={(e) => {
                    void handleImportFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              <ul className="mt-4 space-y-2">
                {projects.map((project) => {
                  const isActive = project.id === activeId;
                  return (
                    <li
                      key={project.id}
                      className={`rounded-xl border px-3.5 py-3 ${
                        isActive ? 'border-violet-300/60 bg-violet-400/10' : 'border-room-800 bg-room-900/70'
                      }`}
                    >
                      {editingId === project.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            data-local-escape
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(project.id);
                              if (e.key === 'Escape') { e.stopPropagation(); setEditingId(null); }
                            }}
                            aria-label={t('projectNameLabel')}
                            className="min-h-11 w-full min-w-0 flex-1 rounded-lg border border-room-700 bg-room-950 px-3 text-sm text-room-100 focus:border-violet-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                          />
                          <button type="button" onClick={() => commitRename(project.id)} aria-label={t('projectSaveName')} title={t('projectSaveName')} className={iconButton}>
                            <Check className="h-4 w-4 text-cyan-200" aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => setEditingId(null)} aria-label={t('cancel')} title={t('cancel')} className={iconButton}>
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${isActive ? 'bg-amber-300' : 'bg-room-700'}`} />
                            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-room-100">{project.name}</p>
                            {isActive && (
                              <span className="shrink-0 rounded-full border border-amber-400/50 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                {t('projectActive')}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 pl-4 text-[11px] tabular-nums text-room-500">
                            {t('projectUpdated', { date: dateFormat.format(project.updatedAt) })}
                          </p>
                          <div className="mt-1.5 flex items-center gap-0.5 pl-2">
                            {!isActive && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => { onOpen(project.id); onClose(); }}
                                className="mr-1.5 inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-violet-300 px-3.5 text-xs font-bold text-room-950 transition-colors hover:bg-violet-200 disabled:cursor-not-allowed disabled:bg-room-800 disabled:text-room-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                              >
                                {t('projectOpen')}
                              </button>
                            )}
                            <button type="button" disabled={busy} onClick={() => { setEditingId(project.id); setDraftName(project.name); }} aria-label={`${t('projectRename')}: ${project.name}`} title={t('projectRename')} className={iconButton}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button type="button" disabled={busy} onClick={() => onDuplicate(project.id)} aria-label={`${t('projectDuplicate')}: ${project.name}`} title={t('projectDuplicate')} className={iconButton}>
                              <Copy className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadBlob(
                                  new Blob([serializeProject(project)], { type: 'application/json' }),
                                  `${sanitizeFileName(project.name)}.dialoq.json`
                                )
                              }
                              aria-label={`${t('projectExport')}: ${project.name}`}
                              title={t('projectExport')}
                              className={iconButton}
                            >
                              <Download className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <span className="flex-1" />
                            <button type="button" disabled={busy} onClick={() => setConfirmProject(project)} aria-label={`${t('projectDelete')}: ${project.name}`} title={t('projectDelete')} className={`${iconButton} hover:text-rose-300`}>
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-room-700/80 px-4 py-8 text-center">
              <History className="mx-auto h-6 w-6 text-room-500" aria-hidden="true" />
              <p className="mt-3 text-sm leading-relaxed text-room-400">{t('historyEmpty')}</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {entries.map((entry) => (
                <li key={entry.id} className="rounded-xl border border-room-800 bg-room-900/70 px-3.5 py-3">
                  <p className="truncate text-sm font-semibold text-room-100">{entry.projectName}</p>
                  <p className="mt-1 text-[11px] leading-relaxed tabular-nums text-room-400">
                    {dateFormat.format(entry.createdAt)} · {formatTime(entry.durationSeconds)} ·{' '}
                    {formatSpeed(entry.speed)} · {formatSize(entry.sizeBytes)} ·{' '}
                    {t('historyTurns', { count: entry.turnCount })}
                    {entry.mode
                      ? ` · ${entry.mode === 'consistent' ? t('modeConsistent') : t('modeEfficient')}`
                      : ''}
                  </p>
                  {playing?.id === entry.id && (
                    // Pemutar bawaan browser: kontrol keyboard/screen-reader utuh.
                    <audio controls autoPlay src={playing.url} aria-label={`${t('historyPlay')}: ${entry.projectName}`} className="mt-2.5 h-11 w-full" />
                  )}
                  <div className="mt-1.5 flex items-center gap-0.5">
                    <button type="button" onClick={() => void handlePlay(entry)} aria-label={`${t('historyPlay')}: ${entry.projectName}`} title={t('historyPlay')} className={iconButton}>
                      <Play className="h-4 w-4 text-violet-300" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => void handleDownloadEntry(entry)} aria-label={`${t('historyDownload')}: ${entry.projectName}`} title={t('historyDownload')} className={iconButton}>
                      <Download className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="flex-1" />
                    <button type="button" onClick={() => setConfirmEntry(entry)} aria-label={`${t('historyDelete')}: ${entry.projectName}`} title={t('historyDelete')} className={`${iconButton} hover:text-rose-300`}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {confirmProject && (
        <ConfirmDialog
          title={t('projectDeleteTitle')}
          description={t('projectDeleteDesc', { name: confirmProject.name })}
          confirmLabel={t('projectDelete')}
          onClose={() => setConfirmProject(null)}
          onConfirm={() => {
            onDelete(confirmProject.id);
            setConfirmProject(null);
          }}
        />
      )}
      {confirmEntry && (
        <ConfirmDialog
          title={t('historyDeleteTitle')}
          description={t('historyDeleteDesc', { name: confirmEntry.projectName })}
          confirmLabel={t('historyDelete')}
          onClose={() => setConfirmEntry(null)}
          onConfirm={() => {
            const id = confirmEntry.id;
            setConfirmEntry(null);
            setEntries((prev) => prev.filter((entry) => entry.id !== id));
            if (playing?.id === id) setPlaying(null);
            void deleteHistoryEntry(id);
          }}
        />
      )}
    </div>
  );
}
