import { ExternalLink, Eye, EyeOff, KeyRound, Lock, X } from 'lucide-react';
import { useState } from 'react';

interface ApiKeyBarProps {
  apiKey: string;
  onApiKeyChange: (value: string) => void;
  onClearApiKey: () => void;
}

export function ApiKeyBar({
  apiKey,
  onApiKeyChange,
  onClearApiKey,
}: ApiKeyBarProps) {
  const [showKey, setShowKey] = useState(false);
  const hasKey = apiKey.trim().length > 0;

  return (
    <div className="flex flex-col gap-1.5 w-full md:w-auto">
      <div className="flex flex-col sm:flex-row sm:flex-nowrap sm:items-center gap-2 w-full md:w-auto">
        <div className="flex items-center gap-2 w-full sm:w-72 md:w-80 bg-[#111827] border border-slate-800 focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-400/30 rounded-lg px-2.5 min-h-[42px] transition-colors">
          <KeyRound className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <label htmlFor="gemini-api-key-input" className="sr-only">
            Gemini API Key
          </label>
          <input
            id="gemini-api-key-input"
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => onApiKeyChange(e.target.value)}
            placeholder="Gemini API Key..."
            autoComplete="off"
            spellCheck={false}
            className="w-full min-w-0 bg-transparent text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            aria-label={showKey ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] -mr-1 p-1.5 text-slate-400 hover:text-slate-200 transition-colors rounded shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {showKey ? (
              <EyeOff className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <button
            type="button"
            onClick={onClearApiKey}
            disabled={!hasKey}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 min-h-[42px] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-rose-300 disabled:text-slate-600 disabled:cursor-not-allowed bg-slate-900 hover:bg-slate-800 disabled:bg-slate-900/40 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Clear Key
          </button>

          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-1.5 text-xs font-medium text-sky-300 hover:text-sky-200 bg-slate-900/70 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            Get API Key
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      <p className="flex items-start sm:items-center gap-1.5 text-[11px] leading-tight text-slate-400">
        <Lock className="w-3 h-3 text-slate-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        <span>
          Your key is stored locally in your browser (localStorage) and sent directly to Google&apos;s API—never saved on our server.
        </span>
      </p>
    </div>
  );
}
