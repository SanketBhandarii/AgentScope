import { useState } from 'react';
import { Upload } from 'lucide-react';
import { message } from './auditApi';

export function DocumentField({
  title,
  hint,
  value,
  change,
  rows,
  onPending,
}: {
  title: string;
  hint: string;
  value: string;
  change: (text: string) => void;
  rows: number;
  onPending: (busy: boolean) => void;
}) {
  const [preview, setPreview] = useState('');
  const [filename, setFilename] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function read(file: File) {
    setError('');
    setBusy(true);
    onPending(true);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Choose a file up to 5 MB.');
      const kind = file.name.split('.').pop()?.toLowerCase() ?? '';
      const result = await fetch(
        '/api/backend/workspace/documents/preview?kind=' + encodeURIComponent(kind),
        {
          method: 'POST',
          body: file,
          headers: { 'Content-Type': 'application/octet-stream' },
        },
      );
      const data = await result.json();
      if (!result.ok || !data.text) throw new Error(data.detail || 'Unable to read document.');
      setFilename(file.name);
      setPreview(data.text);
    } catch (e) {
      onPending(false);
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  function finish(text?: string) {
    if (text !== undefined) change(text);
    setPreview('');
    onPending(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={title.replaceAll(' ', '-')} className="text-sm font-semibold">
          {title}
        </label>
        {!preview && (
          <label className="relative flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 focus-within:ring-2">
            <Upload size={14} />
            {busy ? 'Reading…' : 'Upload file'}
            <input
              aria-label={'Upload ' + title}
              type="file"
              disabled={busy}
              accept=".txt,.md,.pdf,.docx"
              className="absolute inset-0 w-full opacity-0 cursor-pointer"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void read(file);
              }}
            />
          </label>
        )}
      </div>
      <p className="text-xs text-stone-600">{hint}</p>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {preview && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 space-y-2 text-sm">
          <strong className="break-all">{filename}</strong>
          <p>Check the extracted text before updating this field.</p>
          <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-words bg-white p-3 text-xs">
            {preview}
          </pre>
          <div className="flex gap-3 flex-wrap">
            <button
              type="button"
              className="font-semibold text-blue-800"
              onClick={() => finish(preview)}
            >
              {value.trim() ? 'Replace text' : 'Use text'}
            </button>
            {value.trim() && (
              <button
                type="button"
                className="font-semibold text-blue-800"
                onClick={() => finish(value.trimEnd() + '\n\n' + preview)}
              >
                Append to existing text
              </button>
            )}
            <button type="button" onClick={() => finish()}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <textarea
        id={title.replaceAll(' ', '-')}
        rows={rows}
        value={value}
        onChange={(e) => change(e.target.value)}
        className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] p-3 text-sm focus:border-blue-500 focus:outline-none"
      />
    </div>
  );
}
