import { useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Copy,
  Check,
  ExternalLink,
  Download,
  ImageOff,
  FileText,
  Presentation,
  Eye,
  EyeOff,
} from 'lucide-react';

/**
 * Normalizes LLM / backend Markdown output before parsing:
 * - Strips accidental uniform template-literal indentation (4+ spaces that would trigger code blocks)
 * - Fixes `[Label] (url)` spacing into valid `[Label](url)` Markdown links
 * - Splits single-line collapsed GFM table rows (`| col | |---| | row |`) onto separate lines
 * - Ensures a blank line precedes tables so remark-gfm always parses them
 */
function normalizeMarkdown(raw) {
  if (!raw || typeof raw !== 'string') return '';

  // Preserve fenced code blocks untouched
  const segments = raw.split(/(```[\s\S]*?```)/g);

  return segments
    .map((segment, index) => {
      if (index % 2 === 1) return segment;

      const lines = segment.split('\n');

      // Find minimum indentation across non-empty lines so backend template literals dedent cleanly
      const nonEmptyIndents = lines
        .filter((l) => l.trim().length > 0)
        .map((l) => l.match(/^[ \t]*/)[0].length);
      const minIndent = nonEmptyIndents.length > 0 ? Math.min(...nonEmptyIndents) : 0;

      const normalizedLines = lines.map((line) => {
        let out = minIndent > 0 ? line.slice(minIndent) : line;

        // If a single line still has >=4 leading spaces (e.g. first line unindented, rest indented in a template string)
        // and isn't a nested list item, trim leading spaces before Markdown syntax (![, [, #, |, etc.)
        if (/^[ \t]{4,}/.test(out) && !/^[ \t]+(?:[-*+]|\d+\.)\s/.test(out)) {
          out = out.trimStart();
        }

        // Fix space between link text and URL: `[DownloadImage] (https://...)` -> `[DownloadImage](https://...)`
        out = out.replace(/(!?\[[^\]]+\])\s+\((https?:\/\/[^)\s]+)\)/g, '$1($2)');

        // Split collapsed single-line GFM tables
        if (/\|[ \t]+\|[-: ]+\|/.test(out) || (/^\s*\|/.test(out) && /\|\s+\|/.test(out))) {
          out = out.replace(/\|[ \t]+\|/g, '|\n|');
        }

        return out;
      });

      return normalizedLines
        .join('\n')
        .replace(/([^\n])\n(\|[^\n]+\|\n\|[-:| ]+\|)/g, '$1\n\n$2');
    })
    .join('');
}

const MarkdownImage = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);

  if (!src) return null;

  if (failed) {
    return (
      <div className="my-3 flex items-center gap-2.5 px-4 py-3 rounded-xl border border-[#232B3E] bg-[#0E121B] text-xs text-[#94A3B8]">
        <ImageOff className="w-4 h-4 text-amber-400 shrink-0" />
        <span>Image unavailable or pre-signed S3 link has expired.</span>
      </div>
    );
  }

  return (
    <div className="my-3 rounded-2xl overflow-hidden border border-[#232B3E] bg-[#0B0D12] shadow-lg max-w-lg group/s3img">
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className="block relative overflow-hidden bg-[#080A0E]"
        title="Open full-size image"
      >
        <img
          src={src}
          alt={alt || 'Generated image'}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-auto max-h-[420px] object-contain mx-auto transition-transform duration-300 group-hover/s3img:scale-[1.01]"
        />
      </a>
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#121620] border-t border-[#232B3E] text-[11px] text-[#94A3B8]">
        <span className="truncate">{alt || 'Generated Image'}</span>
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#60A5FA] hover:text-[#93C5FD] transition-colors font-medium"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Open</span>
          </a>
          <a
            href={src}
            download="generated-image.png"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#60A5FA] hover:text-[#93C5FD] transition-colors font-medium"
          >
            <Download className="w-3 h-3" />
            <span>Download</span>
          </a>
        </div>
      </div>
    </div>
  );
};

const DOCUMENT_CARD_META = {
  pdf: {
    Icon: FileText,
    iconBg: 'bg-rose-500/15 border-rose-500/30 text-rose-400',
    title: 'Generated PDF Document',
    badge: 'PDF',
    previewLabel: 'PDF Document Preview',
    downloadName: 'document.pdf',
    defaultDownloadText: 'Download PDF',
    getPreviewSrc: (href) => href,
  },
  ppt: {
    Icon: Presentation,
    iconBg: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    title: 'Generated PowerPoint Deck',
    badge: 'PPTX',
    previewLabel: 'PowerPoint Slide Preview (Office Web Viewer)',
    downloadName: 'presentation.pptx',
    defaultDownloadText: 'Download PPT',
    getPreviewSrc: (href) =>
      `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(href)}`,
  },
};

const MarkdownDocumentCard = ({ kind, href, label }) => {
  const [showPreview, setShowPreview] = useState(false);
  const meta = DOCUMENT_CARD_META[kind] || DOCUMENT_CARD_META.pdf;
  const { Icon } = meta;

  return (
    <div className="my-3 rounded-2xl overflow-hidden border border-[#232B3E] bg-[#121620] shadow-lg max-w-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBg}`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-semibold text-[#F1F5F9] truncate">
                {meta.title}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                {meta.badge}
              </span>
            </div>
            <p className="text-[11px] text-[#94A3B8] truncate">
              Stored on S3 • Pre-signed link valid for 24 hours
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPreview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#181D2A] hover:bg-[#232B3E] text-[#F1F5F9] border border-[#232B3E] text-xs font-medium transition-colors cursor-pointer"
          >
            {showPreview ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-[#94A3B8]" />
                <span>Hide</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-[#8B7CFF]" />
                <span>Preview</span>
              </>
            )}
          </button>

          <a
            href={href}
            download={meta.downloadName}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2563EB]/20 hover:bg-[#2563EB]/30 text-[#60A5FA] hover:text-[#93C5FD] border border-[#3B82F6]/40 text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{label || meta.defaultDownloadText}</span>
          </a>
        </div>
      </div>

      {showPreview && (
        <div className="border-t border-[#232B3E] bg-[#080A0E]">
          <div className="flex items-center justify-between px-3.5 py-2 bg-[#0E1118] border-b border-[#232B3E] text-[11px] text-[#94A3B8]">
            <span>{meta.previewLabel}</span>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#60A5FA] hover:text-[#93C5FD] font-medium"
            >
              <span>Open in new tab</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <iframe
            title={meta.previewLabel}
            src={meta.getPreviewSrc(href)}
            className="w-full h-[420px] border-0 bg-[#11141B]"
          />
        </div>
      )}
    </div>
  );
};

const CodeBlock = ({ className, children, ...props }) => {
  const [copied, setCopied] = useState(false);
  const codeText = String(children || '').replace(/\n$/, '');
  const isBlock = Boolean(className) || String(children || '').includes('\n');

  if (!isBlock) {
    return (
      <code
        className="px-1.5 py-0.5 rounded-md bg-[#0B0D12] text-[#60A5FA] text-[13px] font-mono border border-[#232B3E]"
        {...props}
      >
        {children}
      </code>
    );
  }

  const handleCopy = () => {
    navigator.clipboard?.writeText(codeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const langMatch = /language-(\w+)/.exec(className || '');
  const lang = langMatch ? langMatch[1] : 'code';

  return (
    <div className="my-3.5 rounded-xl overflow-hidden border border-[#232B3E] bg-[#0B0D12] shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#121620] border-b border-[#232B3E] text-[11px] text-[#94A3B8]">
        <span className="font-mono uppercase tracking-wider text-[#94A3B8]">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 hover:text-[#F1F5F9] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] font-mono text-[#E2E8F0] leading-relaxed">
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    </div>
  );
};

const MARKDOWN_COMPONENTS = {
  // Unwrap <pre> so CodeBlock controls its own container styling cleanly
  pre: ({ children }) => <>{children}</>,
  code: CodeBlock,
  img: MarkdownImage,
  h1: ({ children }) => (
    <h1 className="text-lg sm:text-xl font-bold text-[#F8FAFC] mt-4 mb-2.5 pb-1.5 border-b border-[#232B3E] first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-base sm:text-lg font-semibold text-[#F8FAFC] mt-4 mb-2 first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-sm sm:text-base font-semibold text-[#E2E8F0] mt-3 mb-1.5 first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <div className="my-2 leading-[1.7] text-[#E2E8F0] first:mt-0 last:mb-0">
      {children}
    </div>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-[#F8FAFC]">{children}</strong>
  ),
  em: ({ children }) => (
    <em className="italic text-[#CBD5E1]">{children}</em>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 my-2.5 space-y-1.5 text-[#E2E8F0] marker:text-[#60A5FA]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 my-2.5 space-y-1.5 text-[#E2E8F0] marker:text-[#60A5FA] marker:font-medium">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-[1.65] pl-0.5">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-[#3B82F6] bg-[#0E121B]/70 rounded-r-xl px-4 py-2.5 my-3 text-[#CBD5E1]">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-[#232B3E]" />,
  a: ({ href, children }) => {
    const labelText =
      typeof children === 'string'
        ? children
        : Array.isArray(children)
        ? children.map((c) => (typeof c === 'string' ? c : '')).join('')
        : '';
    const isPdfLink =
      Boolean(href) &&
      (/download\s*pdf/i.test(labelText) || /\.pdf(\?|$)/i.test(href));
    const isPptLink =
      Boolean(href) &&
      (/download\s*ppt/i.test(labelText) || /\.pptx?(\?|$)/i.test(href));

    if (isPdfLink) {
      return (
        <MarkdownDocumentCard
          kind="pdf"
          href={href}
          label={labelText.trim() || 'Download PDF'}
        />
      );
    }
    if (isPptLink) {
      return (
        <MarkdownDocumentCard
          kind="ppt"
          href={href}
          label={labelText.trim() || 'Download PPT'}
        />
      );
    }

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-[#60A5FA] hover:text-[#93C5FD] underline decoration-[#60A5FA]/50 hover:decoration-[#93C5FD] underline-offset-2 font-medium transition-colors break-all"
      >
        <span>{children}</span>
        <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
      </a>
    );
  },
  table: ({ children }) => (
    <div className="my-3.5 w-full overflow-x-auto rounded-xl border border-[#232B3E] bg-[#0E121B] shadow-sm">
      <table className="w-full border-collapse text-left text-xs sm:text-sm">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#141A28] border-b border-[#232B3E] text-[#F8FAFC] text-[11px] sm:text-xs uppercase tracking-wider">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-[#232B3E]/70">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="even:bg-[#111622]/60 hover:bg-[#1D2436]/60 transition-colors">
      {children}
    </tr>
  ),
  th: ({ children }) => (
    <th className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3.5 py-2.5 text-[#E2E8F0] align-top">
      {children}
    </td>
  ),
};

export const MarkdownRenderer = ({ content }) => {
  const normalized = useMemo(() => normalizeMarkdown(content), [content]);

  return (
    <div className="max-w-none break-words text-sm sm:text-[15px]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={MARKDOWN_COMPONENTS}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer;
