import { LayoutTemplate, Save, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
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
 * Pemilih template dialog — di atas editor transkrip. Template bawaan
 * (nama mengikuti locale) dan template simpanan pengguna (localStorage)
 * tampil dalam satu dropdown berkelompok; "Pakai Template" mengisi
 * transkrip + pengaturan speaker. Dialog saat ini bisa disimpan sebagai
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

  return (
    <section
      aria-label={t('templateSectionTitle')}
      className="bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <LayoutTemplate
          className="w-4 h-4 text-sky-400 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            {t('templateSectionTitle')}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
            {t('templateSectionDesc')}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 min-w-0">
          <label htmlFor="dialog-template-select" className="sr-only">
            {t('templateSelectLabel')}
          </label>
          <select
            id="dialog-template-select"
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setNotice(null);
            }}
            className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
          >
            <option value="">{t('templateSelectPlaceholder')}</option>
            <optgroup label={t('templateBuiltInGroup')}>
              {templates
                .filter((template) => template.builtin)
                .map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
            </optgroup>
            {customTemplates.length > 0 && (
              <optgroup label={t('templateCustomGroup')}>
                {templates
                  .filter((template) => !template.builtin)
                  .map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
        </div>
        <button
          type="button"
          onClick={handleApply}
          disabled={!selected}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t('templateApply')}
        </button>
        {selected && !selected.builtin && (
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-rose-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            {t('templateDelete')}
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={saveName}
          onChange={(e) => setSaveName(e.target.value)}
          placeholder={t('templateSaveNamePlaceholder')}
          aria-label={t('templateSaveNamePlaceholder')}
          className="flex-1 min-w-0 min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 placeholder:text-slate-500 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={!transcript.trim()}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          {t('templateSave')}
        </button>
      </div>

      {notice && (
        <p role="status" className="text-xs text-slate-400 leading-relaxed">
          {notice}
        </p>
      )}
    </section>
  );
}
