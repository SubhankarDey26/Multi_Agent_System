import { useState, useMemo } from 'react';
import {
  Code2,
  Eye,
  X,
  Copy,
  Check,
  Download,
  Maximize2,
  Minimize2,
  RotateCw,
  FileCode2,
  Smartphone,
  Monitor,
  Layers,
} from 'lucide-react';
import { buildPreviewHtml, isPreviewableArtifact } from './artifactUtils';

function downloadTextFile(filename, content) {
  const blob = new Blob([content || ''], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ArtifactPanel = ({ artifact, onClose }) => {
  const files = useMemo(
    () => (Array.isArray(artifact?.files) ? artifact.files : []),
    [artifact]
  );

  const canPreview = useMemo(() => isPreviewableArtifact(files), [files]);
  const hasHtml = useMemo(
    () => files.some((f) => f.name?.toLowerCase().endsWith('.html')),
    [files]
  );

  const [viewMode, setViewMode] = useState(canPreview ? 'preview' : 'code');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [viewportMode, setViewportMode] = useState('desktop');
  const [previewKey, setPreviewKey] = useState(0);

  const effectiveViewMode = canPreview ? viewMode : 'code';

  const previewHtml = useMemo(
    () => (canPreview ? buildPreviewHtml(files) : ''),
    [canPreview, files]
  );

  if (!artifact || files.length === 0) return null;

  const activeFile = files[selectedFileIndex] || files[0];
  const codeLines = String(activeFile?.content || '').split('\n');

  const handleCopyFile = () => {
    navigator.clipboard?.writeText(activeFile?.content || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadBundle = () => {
    if (canPreview && hasHtml && previewHtml) {
      downloadTextFile('cortex-project.html', previewHtml);
    } else if (activeFile) {
      downloadTextFile(activeFile.name || 'artifact.txt', activeFile.content);
    }
  };

  return (
    <aside
      className={`${
        isExpanded
          ? 'fixed inset-0 z-50 w-full h-full'
          : 'fixed inset-0 z-50 lg:static lg:z-auto lg:w-[48%] xl:w-[52%] lg:max-w-[780px] h-full'
      } flex flex-col bg-[#0E1118] border-l border-[#232B3E] shadow-2xl min-h-0`}
    >
      {/* Top Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-[#232B3E] bg-[#11141B]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#8B7CFF]/15 border border-[#8B7CFF]/35 flex items-center justify-center text-[#8B7CFF] shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-semibold text-[#F1F5F9] truncate">
                {canPreview ? `${artifact.type || 'Project'} Artifact` : 'Code Artifact'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#181D2A] text-[#94A3B8] border border-[#232B3E] shrink-0">
                {files.length} {files.length === 1 ? 'file' : 'files'}
              </span>
            </div>
            <p className="text-[10px] text-[#94A3B8] truncate">
              {canPreview ? 'Interactive Preview & Source Code' : 'Source Code Viewer'}
            </p>
          </div>
        </div>

        {/* Mode Switcher + Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {canPreview ? (
            <div className="flex items-center p-0.5 rounded-xl bg-[#181D2A] border border-[#232B3E]">
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  effectiveViewMode === 'preview'
                    ? 'bg-[#8B7CFF] text-[#0B0D12] shadow-sm'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
                title="Live Preview"
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('code')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  effectiveViewMode === 'code'
                    ? 'bg-[#8B7CFF] text-[#0B0D12] shadow-sm'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
                title="View Source Code"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Code</span>
              </button>
            </div>
          ) : (
            <span className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#181D2A] border border-[#232B3E] text-xs font-medium text-[#60A5FA]">
              <Code2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Code</span>
            </span>
          )}

          <button
            type="button"
            onClick={handleDownloadBundle}
            className="p-2 rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#181D2A] border border-transparent hover:border-[#232B3E] transition-colors cursor-pointer"
            title={canPreview && hasHtml ? 'Download bundled HTML' : 'Download file'}
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="hidden lg:flex p-2 rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#181D2A] border border-transparent hover:border-[#232B3E] transition-colors cursor-pointer"
            title={isExpanded ? 'Exit Fullscreen' : 'Expand Panel'}
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#94A3B8] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
            title="Close Artifact Panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      {effectiveViewMode === 'preview' ? (
        <div className="flex-1 flex flex-col min-h-0 bg-[#0B0D12]">
          {/* Preview Sub-toolbar */}
          <div className="shrink-0 flex items-center justify-between px-4 py-2 border-b border-[#232B3E] bg-[#121620]">
            <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Sandbox Preview</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewportMode('desktop')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewportMode === 'desktop'
                    ? 'bg-[#181D2A] text-[#8B7CFF]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
                title="Desktop viewport"
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewportMode('mobile')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewportMode === 'mobile'
                    ? 'bg-[#181D2A] text-[#8B7CFF]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
                title="Mobile viewport"
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewKey((k) => k + 1)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#181D2A] transition-colors cursor-pointer"
                title="Reload preview"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Sandboxed Iframe */}
          <div className="flex-1 min-h-0 p-3 sm:p-4 flex justify-center overflow-auto bg-[#080A0E]">
            <div
              className={`h-full rounded-xl overflow-hidden border border-[#232B3E] bg-white shadow-2xl transition-all duration-200 ${
                viewportMode === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
              }`}
            >
              <iframe
                key={previewKey}
                title="Cortex AI Live Project Preview"
                sandbox="allow-scripts allow-modals"
                srcDoc={previewHtml}
                className="w-full h-full border-0 bg-white"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 bg-[#0B0D12]">
          {/* File Tabs + Actions */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-[#232B3E] bg-[#121620]">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {files.map((file, idx) => {
                const isSelected = idx === selectedFileIndex;
                return (
                  <button
                    key={`${file.name}-${idx}`}
                    type="button"
                    onClick={() => setSelectedFileIndex(idx)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#181D2A] text-[#F1F5F9] border-[#8B7CFF]/50'
                        : 'text-[#94A3B8] border-transparent hover:text-[#F1F5F9] hover:bg-[#181D2A]/60'
                    }`}
                  >
                    <FileCode2
                      className={`w-3.5 h-3.5 ${
                        isSelected ? 'text-[#8B7CFF]' : 'text-[#94A3B8]'
                      }`}
                    />
                    <span>{file.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(activeFile?.name || 'code.txt', activeFile?.content)
                }
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#181D2A] transition-colors cursor-pointer"
                title={`Download ${activeFile?.name}`}
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Save</span>
              </button>
              <button
                type="button"
                onClick={handleCopyFile}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#181D2A] transition-colors cursor-pointer"
                title={`Copy ${activeFile?.name}`}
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
          </div>

          {/* Code Viewer */}
          <div className="flex-1 min-h-0 overflow-auto p-4 font-mono text-xs sm:text-[13px] leading-relaxed">
            <table className="w-full border-collapse">
              <tbody>
                {codeLines.map((line, i) => (
                  <tr key={i} className="hover:bg-[#181D2A]/40">
                    <td className="select-none pr-4 text-right text-[#64748B] w-10 align-top">
                      {i + 1}
                    </td>
                    <td className="text-[#E2E8F0] whitespace-pre">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </aside>
  );
};

export default ArtifactPanel;
