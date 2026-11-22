import { useState } from 'react';

interface Props {
  bibtex: string;
  locale: 'zh' | 'en';
}

export default function BibtexCopy({ bibtex, locale }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const isZh = locale === 'zh';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(bibtex);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setOpen(true);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[var(--hairline-strong)] bg-[var(--surface)] font-mono text-xs text-[var(--ink)] hover:border-[var(--accent)] transition-colors"
        >
          <span>BibTeX</span>
          <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-subtle)] font-mono text-xs text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)] transition-colors"
        >
          {copied ? (isZh ? '✓ 已复制 BibTeX' : '✓ BibTeX Copied') : isZh ? '复制引用' : 'Copy Citation'}
        </button>
      </div>

      {open && (
        <pre className="p-4 rounded-xl border border-[var(--hairline)] bg-[#141517] text-[#E5E7EB] font-mono text-xs leading-relaxed overflow-x-auto">
          <code>{bibtex}</code>
        </pre>
      )}
    </div>
  );
}
