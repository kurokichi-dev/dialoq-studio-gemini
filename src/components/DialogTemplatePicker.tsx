import { Check, LayoutTemplate, Save, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCustomTemplateFromWorkspace,
  BUILTIN_TEMPLATES,
  deleteCustomTemplate,
  loadCustomTemplates,
  resolveBuiltinTemplate,
  resolveCustomTemplates,
  saveCustomTemplate,
  type ResolvedTemplate,
} from '../utils/dialogTemplates';
import { useI18n } from '../utils/i18nContext';
import type { SpeakerConfig } from '../utils/transcriptParser';

interface DialogTemplatePickerProps {
  transcript: string;
  speakers: SpeakerConfig[];
  onApplyTemplate: (template: ResolvedTemplate) => void;
}

/**
 * Pemilih template dialog — tombol ringkas di area naskah yang membuka
 * drawer kanan, bukan blok permanen. Template bawaan (nama mengikuti
 * locale) dan template simpanan pengguna (localStorage) tampil sebagai
 * daftar berkelompok; "Pakai Template" mengisi transkrip + pengaturan
 * speaker lalu menutup drawer. Dialog saat ini bisa disimpan sebagai
 * template baru lewat kolom nama; template bawaan tidak bisa dihapus.
 */
export function DialogTemplatePicker({
  transcript,
  speakers,
  onApplyTemplate,
}: DialogTemplatePickerProps) {
  const { t, locale } = useI18n();
  const [customTemplates, setCustomTemplates] = useState(() =>
    loadCustomTemplates()
  );
  const [selectedId, setSelectedId] = useState('');
  const [saveName, setSaveName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const closeDrawer = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  // Drawer terbuka: fokus ke tombol tutup, Escape menutup dan
  // mengembalikan fokus ke tombol Template.
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Daftar gabungan: bawaan (nama diterjemahkan) + simpanan (nama apa adanya).
  const templates = useMemo<ResolvedTemplate[]>(
    () => [
      ...BUILTIN_TEMPLATES.map((template) =>
        resolveBuiltinTemplate(template, locale, (key) => t(key))
      ),
      ...resolveCustomTemplates(customTemplates),
    ],
    [customTemplates, locale, t]
  );

  const selected = templates.find((template) => template.id === selectedId);

  const handleApply = () => {
    if (!selected) return;
    // applyTemplate murni — pemanggil mengisi editor + mereset style turn.
    onApplyTemplate(selected);
    setNotice(t('templateApplied', { name: selected.name }));
    closeDrawer();
  };

  const handleSave = () => {
    if (!transcript.trim()) {
      setNotice(t('templateTranscriptRequired'));
      return;
    }
    const result = saveCustomTemplate(
      buildCustomTemplateFromWorkspace({
        name: saveName,
        transcript,
        speakers,
      })
    );
    if (!result.ok) {
      if (result.error === 'empty-name') {
        setNotice(t('templateNameRequired'));
      } else if (result.error === 'limit-reached') {
        setNotice(t('templateLimitReached', { max: 20 }));
      } else {
        setNotice(t('templateTranscriptRequired'));
      }
      return;
    }
    setCustomTemplates(result.templates);
    const savedName = saveName.trim();
    setSaveName('');
    setSelectedId(result.templates[result.templates.length - 1].id);
    setNotice(t('templateSaved', { name: savedName }));
  };

  const handleDelete = () => {
    if (!selected || selected.builtin) return;
    const deletedName = selected.name;
    const remaining = deleteCustomTemplate(selected.id);
    setCustomTemplates(remaining);
    setSelectedId('');
    setNotice(t('templateDeleted', { name: deletedName }));
  };

  const groups: Array<{ label: string; items: ResolvedTemplate[] }> = [
    {
      label: t('templateBuiltInGroup'),
      items: templates.filter((template) => template.builtin),
    },
    ...(customTemplates.length > 0
      ? [
          {
            label: t('templateCustomGroup'),
            items: templates.filter((template) => !template.builtin),
          },
        ]
      : []),
  ];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-2 min-h-11 px-3.5 rounded-full text-xs font-medium text-room-200 bg-room-900 hover:bg-room-800 border border-room-700/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
      >
        <LayoutTemplate
          className="w-4 h-4 text-violet-300"
          aria-hidden="true"
        />
        {t('templatesButton')}
        <span
          className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-room-800 border border-room-700 text-[10px] font-mono text-room-300"
          aria-hidden="true"
        >
          {templates.length}
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-room-950/70"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={t('templateSectionTitle')}
            className="absolute right-0 top-0 h-full w-[min(94vw,400px)] bg-rail border-l border-room-800 shadow-2xl shadow-black/60 flex flex-col min-h-0"
          >
            <div className="flex items-start gap-3 px-5 py-4 border-b border-room-800 shrink-0">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-violet-400/15 border border-violet-300/40 shrink-0">
                <LayoutTemplate
                  className="w-4 h-4 text-violet-300"
                  aria-hidden="true"
                />
              </span>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-semibold text-room-50 tracking-tight">
                  {t('templateSectionTitle')}
                </h2>
                <p className="mt-0.5 text-xs text-room-400 leading-relaxed">
                  {t('templateSectionDesc')}
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={closeDrawer}
                aria-label={t('closePanel')}
                className="inline-flex items-center justify-center min-h-11 min-w-11 -mt-1 -mr-2 text-room-400 hover:text-room-100 hover:bg-room-800 rounded-full transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                <X className="w-4.5 h-4.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-6">
              <div
                role="group"
                aria-label={t('templateSelectLabel')}
                className="space-y-5"
              >
                {groups.map((group) => (
                  <section key={group.label} aria-label={group.label}>
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-room-500">
                      {group.label}
                    </h3>
                    <ul className="mt-2.5 space-y-2">
                      {group.items.map((template) => {
                        const isSelected = template.id === selectedId;
                        return (
                          <li key={template.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(template.id);
                                setNotice(null);
                              }}
                              aria-pressed={isSelected}
                              className={`w-full text-left min-h-11 px-3.5 py-3 rounded-xl border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 ${
                                isSelected
                                  ? 'bg-violet-400/15 border-violet-300/60'
                                  : 'bg-room-900/70 border-room-800 hover:border-room-700 hover:bg-room-900'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <span className="flex-1 min-w-0 text-sm font-medium text-room-100 truncate">
                                  {template.name}
                                </span>
                                {isSelected && (
                                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-violet-300 text-room-950 shrink-0">
                                    <Check
                                      className="w-3 h-3"
                                      aria-hidden="true"
                                    />
                                  </span>
                                )}
                              </span>
                              <span className="mt-1 block text-xs text-room-400 leading-relaxed line-clamp-2 whitespace-pre-line">
                                {template.transcript}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>

              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={handleApply}
                  disabled={!selected}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-11 px-4 text-xs font-semibold text-room-950 bg-violet-300 hover:bg-violet-200 disabled:bg-room-800 disabled:text-room-500 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                >
                  {t('templateApply')}
                </button>
                {selected && !selected.builtin && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="inline-flex items-center justify-center gap-2 min-h-11 px-4 text-xs font-semibold text-rose-200 bg-room-900 hover:bg-room-800 border border-room-700 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('templateDelete')}
                  </button>
                )}
              </div>

              <div className="pt-5 border-t border-room-800 space-y-2.5">
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder={t('templateSaveNamePlaceholder')}
                  aria-label={t('templateSaveNamePlaceholder')}
                  className="w-full min-w-0 min-h-11 px-3.5 py-2 text-sm bg-room-950 text-room-100 placeholder:text-room-500 border border-room-700/80 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus:border-violet-300 transition-colors"
                />
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!transcript.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 text-xs font-semibold text-room-100 bg-room-800 hover:bg-room-700 border border-room-700 disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('templateSave')}
                </button>
              </div>

              {notice && (
                <p
                  role="status"
                  className="text-xs text-room-300 leading-relaxed bg-room-900 border border-room-800 rounded-xl px-3.5 py-3"
                >
                  {notice}
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
