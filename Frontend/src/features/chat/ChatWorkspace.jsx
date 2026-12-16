import { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Bot,
  User,
  Send,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  Code2,
  MessageSquare,
  ArrowDown,
  Zap,
  FileText,
  Presentation,
  Image as ImageIcon,
  Globe,
  Layers,
  ExternalLink,
  ImagePlus,
  FileUp,
  Paperclip,
  Database,
  X,
  Clock,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import MarkdownRenderer from '../../components/chat/MarkdownRenderer';
import ArtifactPanel from '../../components/chat/ArtifactPanel';
import { isPreviewableArtifact } from '../../components/chat/artifactUtils';

const AGENT_MODES = [
  { id: 'auto', label: 'Auto', icon: Zap, description: 'Router picks the best agent' },
  { id: 'chat', label: 'Chat', icon: MessageSquare, description: 'General conversation & Q&A' },
  { id: 'coding', label: 'Coding', icon: Code2, description: 'Code generation & debugging' },
  { id: 'pdf', label: 'PDF', icon: FileText, description: 'PDF generation & document context' },
  { id: 'ppt', label: 'PPT', icon: Presentation, description: 'Presentation slide decks' },
  { id: 'vision', label: 'Image', icon: ImageIcon, description: 'Image generation & visuals' },
  { id: 'search', label: 'Search', icon: Globe, description: 'Live web search & lookups' },
];

const MODE_TO_RATE_KEYS = {
  chat: ['chat'],
  coding: ['coding'],
  pdf: ['pdf', 'pdfrag'],
  ppt: ['ppt'],
  vision: ['vision', 'imageanalyzer'],
  search: ['search'],
};

const formatCountdown = (seconds) => {
  const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
};

const getRemainingSeconds = (entry, nowMs) => {
  if (!entry?.unblockAt) return 0;
  const totalWindowMs = Math.max(1, Number(entry.retryAfterSeconds) || 60) * 1000;
  const startedAt = entry.unblockAt - totalWindowMs;
  const effectiveNow = Math.max(nowMs, startedAt);
  return Math.max(0, Math.ceil((entry.unblockAt - effectiveNow) / 1000));
};

const resolveTargetRateLimitKey = ({
  activeAgent,
  attachedFile,
  usePdfRagContext,
  hasIndexedPdf,
}) => {
  if (attachedFile?.kind === 'pdf') return 'pdfrag';
  if ((activeAgent === 'pdf' || activeAgent === 'auto') && usePdfRagContext && hasIndexedPdf) {
    return 'pdfrag';
  }
  if (attachedFile?.kind === 'image') return 'imageanalyzer';
  if (activeAgent && activeAgent !== 'auto') return activeAgent;
  return null;
};

const PPT_SLIDE_COUNTS = [1, 2, 3, 4, 5, 6];

const PPT_STYLES = [
  { id: 'professional', label: 'Professional', dot: 'bg-blue-500' },
  { id: 'modern', label: 'Modern', dot: 'bg-violet-400' },
  { id: 'minimal', label: 'Minimal', dot: 'bg-amber-400' },
  { id: 'creative', label: 'Creative', dot: 'bg-rose-500' },
  { id: 'executive', label: 'Executive', dot: 'bg-emerald-500' },
];

const STARTER_PROMPTS = [
  {
    icon: MessageSquare,
    agent: 'auto',
    title: 'Explain a concept',
    prompt: 'Explain how Redis session authentication works in microservices.',
  },
  {
    icon: Code2,
    agent: 'coding',
    title: 'Write or debug code',
    prompt: 'Write a clean React custom hook for debouncing API search requests.',
  },
  {
    icon: FileText,
    agent: 'pdf',
    title: 'Generate a PDF',
    prompt: 'Create a structured PDF guide on Microservices Architecture best practices.',
  },
  {
    icon: Presentation,
    agent: 'ppt',
    title: 'Create a PPT',
    prompt: 'Create a presentation on Cloud-Native Microservices Architecture.',
  },
];

const AGENT_PLACEHOLDERS = {
  auto: 'Ask Anything...',
  chat: 'Message Chat Agent...',
  coding: 'Ask a coding question or describe a project to build...',
  pdf: 'Describe a PDF to generate, or upload a PDF to ask questions...',
  ppt: 'Describe the presentation deck you want to create...',
  vision: 'Describe an image to generate, or attach an image to analyze...',
  search: 'Search the web for current information...',
};

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimestamp(ts) {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return String(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const SearchImageCard = ({ item, index }) => {
  const [failed, setFailed] = useState(false);
  const imgUrl = typeof item === 'string' ? item : item?.url;
  const description = typeof item === 'object' ? item?.description : '';

  if (!imgUrl || failed) return null;

  return (
    <a
      href={imgUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={description || `Visual ${index + 1}`}
      title={description || 'Open image'}
      className="block rounded-xl overflow-hidden border border-[#232B3E] bg-[#0B0D12] hover:border-[#60A5FA]/70 transition-all aspect-video group/img"
    >
      <img
        src={imgUrl}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-300"
      />
    </a>
  );
};

export const ChatWorkspace = () => {
  const {
    currentConversationId,
    activeAgent,
    setActiveAgent,
    pptSlideCount,
    setPptSlideCount,
    pptStyle,
    setPptStyle,
    pdfFilesByConversation,
    usePdfRagContext,
    setUsePdfRagContext,
    activeArtifact,
    setActiveArtifact,
    closeArtifactPanel,
    messagesMap,
    isLoadingMessages,
    isSending,
    chatError,
    rateLimitsByAgent,
    clearAgentRateLimit,
    fetchMessages,
    deleteMessage,
    sendAgentPrompt,
    requestConfirm,
    showToast,
    user,
  } = useAppStore();

  const activeMode = AGENT_MODES.find((m) => m.id === activeAgent) || AGENT_MODES[0];

  const messages = currentConversationId
    ? messagesMap[currentConversationId] || []
    : [];

  const [inputValue, setInputValue] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [deletingMsgKey, setDeletingMsgKey] = useState(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [attachedFile, setAttachedFile] = useState(null);
  const [sendingKind, setSendingKind] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const scrollRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const supportsImageUpload = activeAgent === 'auto' || activeAgent === 'vision';
  const supportsPdfUpload = activeAgent === 'auto' || activeAgent === 'pdf';
  const supportsAnyUpload = supportsImageUpload || supportsPdfUpload;

  const indexedPdfs = currentConversationId
    ? pdfFilesByConversation[currentConversationId] || []
    : [];
  const hasIndexedPdf = indexedPdfs.length > 0;
  const hasAnyRateLimit = Object.keys(rateLimitsByAgent || {}).length > 0;

  useEffect(() => {
    if (!hasAnyRateLimit) return undefined;

    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      Object.entries(rateLimitsByAgent || {}).forEach(([key, info]) => {
        if (!info?.unblockAt || info.unblockAt <= current) {
          clearAgentRateLimit(key);
        }
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [hasAnyRateLimit, rateLimitsByAgent, clearAgentRateLimit]);

  const activeCooldowns = Object.values(rateLimitsByAgent || {})
    .map((entry) => ({
      ...entry,
      remainingSeconds: getRemainingSeconds(entry, nowMs),
    }))
    .filter((entry) => entry.remainingSeconds > 0);

  const targetRateKey = resolveTargetRateLimitKey({
    activeAgent,
    attachedFile,
    usePdfRagContext,
    hasIndexedPdf,
  });

  const targetCooldownEntry = targetRateKey
    ? activeCooldowns.find((entry) => entry.agentKey === targetRateKey) || null
    : null;
  const targetCooldownSeconds = targetCooldownEntry?.remainingSeconds || 0;

  // Show either the cooldown blocking the selected agent, or the latest active cooldown (e.g. hit via Auto)
  const bannerCooldown =
    targetCooldownEntry ||
    activeCooldowns.find((entry) => entry.requestedMode === activeAgent) ||
    activeCooldowns[0] ||
    null;
  const acceptedFileTypes =
    activeAgent === 'auto'
      ? 'image/*,.pdf,application/pdf'
      : activeAgent === 'vision'
      ? 'image/*'
      : activeAgent === 'pdf'
      ? '.pdf,application/pdf'
      : '';

  // Fetch messages from Chat Service whenever active conversation changes
  useEffect(() => {
    if (currentConversationId) {
      fetchMessages(currentConversationId).catch(() => {});
    }
  }, [currentConversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  const scrollToBottom = (behavior = 'smooth') => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior,
      });
    }
  };

  // Auto-scroll to latest message
  useEffect(() => {
    scrollToBottom('smooth');
  }, [messages.length, isSending]);

  // Auto-resize composer textarea cleanly up to max height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [inputValue]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  };

  const clearAttachedFile = (revoke = true) => {
    setAttachedFile((prev) => {
      if (revoke && prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSelectAgent = (modeId) => {
    setActiveAgent(modeId);
    setAttachedFile((prev) => {
      if (!prev) return null;
      const allowImage = modeId === 'auto' || modeId === 'vision';
      const allowPdf = modeId === 'auto' || modeId === 'pdf';
      const keep =
        (prev.kind === 'image' && allowImage) || (prev.kind === 'pdf' && allowPdf);
      if (!keep && prev.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return keep ? prev : null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAttachFile = (file) => {
    if (!file || !supportsAnyUpload) return;

    const mime = String(file.type || '').toLowerCase();
    const isPdf =
      mime === 'application/pdf' ||
      String(file.name || '').toLowerCase().endsWith('.pdf');
    const isImage = mime.startsWith('image/');

    if (!isPdf && !isImage) {
      showToast('Only images and PDF files are supported.', 'error');
      return;
    }
    if (isPdf && !supportsPdfUpload) {
      showToast('PDF upload is available in Auto or PDF mode.', 'error');
      return;
    }
    if (isImage && !supportsImageUpload) {
      showToast('Image upload is available in Auto or Image mode.', 'error');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('File size must be 20 MB or less.', 'error');
      return;
    }

    const previewUrl = isImage ? URL.createObjectURL(file) : null;
    setAttachedFile((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return {
        kind: isPdf ? 'pdf' : 'image',
        file,
        previewUrl,
        name: file.name,
        sizeLabel: formatFileSize(file.size),
      };
    });
  };

  const isAttachmentAllowedFor = (agentId, attachment) => {
    if (!attachment?.file) return false;
    if (attachment.kind === 'pdf') return agentId === 'auto' || agentId === 'pdf';
    if (attachment.kind === 'image') return agentId === 'auto' || agentId === 'vision';
    return false;
  };

  const submitPrompt = async (promptText, overrideAgent) => {
    const trimmed = String(promptText || '').trim();
    const targetAgent = overrideAgent || activeAgent;
    const canSendAttachment = isAttachmentAllowedFor(targetAgent, attachedFile);

    if ((!trimmed && !canSendAttachment) || isSending) return;

    const effectiveTargetRateKey = resolveTargetRateLimitKey({
      activeAgent: targetAgent,
      attachedFile,
      usePdfRagContext,
      hasIndexedPdf,
    });
    const effectiveCooldown = effectiveTargetRateKey
      ? activeCooldowns.find((entry) => entry.agentKey === effectiveTargetRateKey)
      : null;

    if (effectiveCooldown && effectiveCooldown.remainingSeconds > 0) {
      showToast(
        `${effectiveCooldown.agentLabel} is cooling down. Available in ${formatCountdown(
          effectiveCooldown.remainingSeconds
        )}.`,
        'info'
      );
      return;
    }

    if (overrideAgent) {
      handleSelectAgent(overrideAgent);
    }

    const filePayload = canSendAttachment ? attachedFile : null;
    const queryExistingPdf =
      !filePayload &&
      hasIndexedPdf &&
      usePdfRagContext &&
      (targetAgent === 'auto' || targetAgent === 'pdf');

    setInputValue('');
    if (filePayload) {
      // Keep previewUrl alive for the rendered user message bubble; clear attachment UI
      clearAttachedFile(false);
    }

    setSendingKind(
      filePayload?.kind === 'pdf'
        ? 'pdf-upload'
        : filePayload?.kind === 'image'
        ? 'image'
        : queryExistingPdf
        ? 'pdf-query'
        : null
    );

    try {
      await sendAgentPrompt(trimmed, currentConversationId, targetAgent, {
        ...(targetAgent === 'ppt' ? { slideCount: pptSlideCount, pptStyle } : {}),
        ...(filePayload
          ? { file: filePayload.file, imagePreviewUrl: filePayload.previewUrl }
          : {}),
        ...(queryExistingPdf ? { usePdfRag: true } : {}),
      });
    } catch (err) {
      if (err?.status === 429) {
        if (trimmed) {
          setInputValue((prev) => prev || trimmed);
        }
      } else {
        showToast(
          err?.message || 'Failed to get response from Cortex AI Agent.',
          'error'
        );
      }
    } finally {
      setSendingKind(null);
    }
  };

  const handleSend = (e) => {
    e?.preventDefault();
    submitPrompt(inputValue);
  };

  const handleCopyMessage = (msgId, content) => {
    navigator.clipboard?.writeText(content || '');
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleDeleteMessage = (msgKey, msg) => {
    if (!currentConversationId || deletingMsgKey === msgKey) return;

    requestConfirm({
      title: 'Delete Message?',
      message: 'This message will be permanently deleted from this thread and the database.',
      confirmText: 'Delete Message',
      onConfirm: async () => {
        setDeletingMsgKey(msgKey);
        try {
          await deleteMessage(currentConversationId, msgKey, msg._id);
          showToast('Message deleted', 'success');
        } catch (err) {
          showToast(err || 'Failed to delete message', 'error');
        } finally {
          setDeletingMsgKey(null);
        }
      },
    });
  };

  const hasArtifactOpen = Boolean(
    activeArtifact && Array.isArray(activeArtifact.files) && activeArtifact.files.length > 0
  );

  return (
    <div className="flex-1 flex flex-row h-full min-h-0 relative bg-[#0B0D12] overflow-hidden">
      {/* Left: Chat Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0 relative overflow-hidden">
        {/* Background ambient lighting */}
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[#8B7CFF]/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Scrollable Content & Messages Area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-6 space-y-6"
      >
        {isLoadingMessages && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-[#94A3B8] gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#8B7CFF]" />
            <span>Loading conversation...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="max-w-2xl mx-auto flex flex-col items-center justify-center text-center pt-8 sm:pt-16 pb-8">
            <div className="w-14 h-14 rounded-2xl bg-[#181D2A] border border-[#232B3E] flex items-center justify-center text-[#8B7CFF] shadow-[0_0_24px_rgba(139,124,255,0.2)] mb-5">
              <Sparkles className="w-7 h-7" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9] mb-2">
              Welcome, {user?.name || 'Operator'}
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8] max-w-md mb-8">
              Ask a question or choose a specialist agent below. In Auto mode, the LangGraph router selects the best agent automatically.
            </p>

            {/* Quick Start Prompts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full max-w-3xl">
              {STARTER_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => submitPrompt(item.prompt, item.agent)}
                    disabled={isSending}
                    className="p-4 rounded-2xl bg-[#121620] hover:bg-[#181D2A] border border-[#232B3E] hover:border-[#8B7CFF]/40 text-left transition-all group disabled:opacity-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F9] mb-1.5">
                      <Icon className="w-4 h-4 text-[#8B7CFF] group-hover:scale-105 transition-transform" />
                      <span>{item.title}</span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] line-clamp-2">
                      {item.prompt}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-6 pb-4">
            {messages.map((msg, idx) => {
              const msgKey = msg._id || msg.id || `msg-${idx}`;
              const isUser = msg.role === 'user';

              return (
                <div
                  key={msgKey}
                  className={`flex gap-3.5 text-sm sm:text-[15px] ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-lg bg-[#181D2A] border border-[#8B7CFF]/30 flex items-center justify-center text-[#8B7CFF] shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[88%] sm:max-w-[84%] rounded-2xl px-5 py-3.5 leading-relaxed group relative ${
                      isUser
                        ? 'bg-[#8B7CFF] text-[#0B0D12] font-medium rounded-tr-sm shadow-md'
                        : 'bg-[#181D2A] border border-[#232B3E] text-[#F1F5F9] rounded-tl-sm'
                    }`}
                  >
                    {isUser ? (
                      <div className="space-y-2">
                        {msg.uploadedImage?.previewUrl ? (
                          <img
                            src={msg.uploadedImage.previewUrl}
                            alt={msg.uploadedImage.name || 'Uploaded image'}
                            className="max-h-56 w-auto rounded-xl border border-black/15 object-contain bg-black/10"
                          />
                        ) : msg.uploadedImage?.name ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/15 text-xs">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>{msg.uploadedImage.name}</span>
                          </div>
                        ) : null}
                        {msg.uploadedPdf?.name && (
                          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/20 border border-black/15 text-xs">
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[240px]">{msg.uploadedPdf.name}</span>
                            <span className="text-[10px] opacity-75 font-mono">PDF RAG</span>
                          </div>
                        )}
                        {msg.content && <p className="whitespace-pre-wrap">{msg.content}</p>}
                      </div>
                    ) : (
                      <div className="space-y-3.5">
                        {Array.isArray(msg.images) && msg.images.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {msg.images.map((imgItem, imgIdx) => (
                              <SearchImageCard
                                key={`${msgKey}-img-${imgIdx}`}
                                item={imgItem}
                                index={imgIdx}
                              />
                            ))}
                          </div>
                        )}
                        <MarkdownRenderer content={msg.content} />
                        {Array.isArray(msg.artifacts) &&
                          msg.artifacts
                            .filter((art) => Array.isArray(art?.files) && art.files.length > 0)
                            .map((art, artIdx) => {
                              const isCurrentArtifact =
                                hasArtifactOpen && activeArtifact?.id === art.id;
                              const isWebPreview = isPreviewableArtifact(art.files);
                              return (
                                <button
                                  key={`${msgKey}-art-${art.id || artIdx}`}
                                  type="button"
                                  onClick={() => setActiveArtifact(art)}
                                  className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                    isCurrentArtifact
                                      ? 'bg-[#8B7CFF]/15 border-[#8B7CFF]/60 shadow-[0_0_16px_rgba(139,124,255,0.18)]'
                                      : 'bg-[#121620] hover:bg-[#1E2434] border-[#232B3E] hover:border-[#8B7CFF]/50'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-9 h-9 rounded-lg bg-[#8B7CFF]/15 border border-[#8B7CFF]/30 flex items-center justify-center text-[#8B7CFF] shrink-0">
                                      {isWebPreview ? (
                                        <Layers className="w-4 h-4" />
                                      ) : (
                                        <Code2 className="w-4 h-4" />
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs sm:text-sm font-semibold text-[#F1F5F9] truncate">
                                          {isWebPreview
                                            ? `${art.type || 'Project'} Preview`
                                            : 'Generated Code'}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#181D2A] text-[#94A3B8] border border-[#232B3E]">
                                          {art.files.length}{' '}
                                          {art.files.length === 1 ? 'file' : 'files'}
                                        </span>
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                        {art.files.slice(0, 4).map((f, fIdx) => (
                                          <span
                                            key={`${f.name}-${fIdx}`}
                                            className="text-[10px] font-mono text-[#60A5FA]"
                                          >
                                            {f.name}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  </div>

                                  <span className="flex items-center gap-1 text-xs font-medium text-[#8B7CFF] shrink-0">
                                    <span>{isCurrentArtifact ? 'Viewing' : 'Open'}</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </span>
                                </button>
                              );
                            })}
                      </div>
                    )}

                    <div
                      className={`flex items-center gap-2 mt-2 text-[10px] ${
                        isUser
                          ? 'text-black/60 justify-end'
                          : 'text-[#94A3B8]/70 justify-between'
                      }`}
                    >
                      <span>{formatTimestamp(msg.createdAt || msg.timestamp)}</span>
                      <div className="flex items-center gap-1.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        {!isUser && (
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msgKey, msg.content)}
                            className="p-0.5 rounded text-[#94A3B8] hover:text-[#F1F5F9] transition-colors cursor-pointer"
                            title="Copy response"
                          >
                            {copiedId === msgKey ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msgKey, msg)}
                          disabled={deletingMsgKey === msgKey}
                          className={`p-0.5 rounded transition-colors cursor-pointer disabled:opacity-50 ${
                            isUser
                              ? 'text-black/60 hover:text-red-900 hover:bg-black/10'
                              : 'text-[#94A3B8] hover:text-red-400 hover:bg-red-500/10'
                          }`}
                          title="Delete message"
                        >
                          {deletingMsgKey === msgKey ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-lg bg-[#8B7CFF]/20 border border-[#8B7CFF]/40 flex items-center justify-center text-[#8B7CFF] shrink-0 mt-0.5 overflow-hidden">
                      {user?.photoURL || user?.avatar ? (
                        <img
                          src={user.photoURL || user.avatar}
                          alt={user.name || 'User'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4" />
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex gap-3.5 text-sm sm:text-[15px] justify-start">
                <div className="w-8 h-8 rounded-lg bg-[#181D2A] border border-[#8B7CFF]/30 flex items-center justify-center text-[#8B7CFF] shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="rounded-2xl rounded-tl-sm px-5 py-3.5 bg-[#181D2A] border border-[#232B3E] text-[#94A3B8] flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#8B7CFF]" />
                  <span>
                    {sendingKind === 'image'
                      ? 'Analyzing image with Gemini…'
                      : sendingKind === 'pdf-upload'
                      ? 'Indexing PDF into Zilliz & answering…'
                      : sendingKind === 'pdf-query'
                      ? 'Searching PDF knowledge base in Zilliz…'
                      : activeAgent === 'vision'
                      ? 'Generating image & uploading to S3…'
                      : activeAgent === 'pdf'
                      ? 'Generating PDF & uploading to S3…'
                      : activeAgent === 'ppt'
                      ? `Generating ${pptSlideCount}-slide ${pptStyle} PPT & uploading to S3…`
                      : 'Cortex AI is thinking…'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Scroll-to-Bottom Button */}
      {showScrollBottom && messages.length > 0 && (
        <div className="relative z-20 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="pointer-events-auto -mt-12 mb-2 px-3 py-1.5 rounded-full bg-[#181D2A]/95 hover:bg-[#232B3E] border border-[#232B3E] hover:border-[#8B7CFF]/50 text-[#F1F5F9] shadow-lg flex items-center gap-1.5 text-xs transition-all backdrop-blur-md"
            title="Scroll to latest message"
          >
            <ArrowDown className="w-3.5 h-3.5 text-[#8B7CFF]" />
            <span>Jump to latest</span>
          </button>
        </div>
      )}

      {/* Sticky Bottom Chat Composer Area */}
      <div className="shrink-0 sticky bottom-0 z-20 border-t border-[#232B3E] bg-[#0E1118]/90 backdrop-blur-md px-4 sm:px-6 pt-2.5 pb-3.5 sm:py-3.5">
        {bannerCooldown && (
          <div className="max-w-4xl mx-auto mb-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-200 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                <div className="min-w-0">
                  <span className="font-semibold text-amber-300">
                    {bannerCooldown.agentLabel} rate limit reached
                  </span>
                  {bannerCooldown.limit ? (
                    <span className="text-amber-200/75">
                      {' '}
                      ({bannerCooldown.limit} requests/min)
                    </span>
                  ) : null}
                  {activeCooldowns.length > 1 && (
                    <span className="ml-2 text-[11px] text-amber-200/65">
                      +{activeCooldowns.length - 1} other{' '}
                      {activeCooldowns.length - 1 === 1 ? 'agent' : 'agents'} cooling down
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-amber-200/80">Available in</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/35 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                  {formatCountdown(bannerCooldown.remainingSeconds)}
                </span>
              </div>
            </div>
            <div className="mt-2 h-1 w-full rounded-full bg-amber-950/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-1000 ease-linear"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(
                      0,
                      (bannerCooldown.remainingSeconds /
                        Math.max(1, Number(bannerCooldown.retryAfterSeconds) || 60)) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {chatError && (
          <div className="max-w-4xl mx-auto mb-2.5 p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{chatError}</span>
          </div>
        )}

        <form
          onSubmit={handleSend}
          onDragOver={(e) => {
            if (supportsAnyUpload) e.preventDefault();
          }}
          onDrop={(e) => {
            if (!supportsAnyUpload) return;
            e.preventDefault();
            const droppedFile = e.dataTransfer?.files?.[0];
            if (droppedFile) handleAttachFile(droppedFile);
          }}
          className="max-w-4xl mx-auto relative rounded-2xl bg-[#121620] border border-[#232B3E] focus-within:border-[#8B7CFF]/60 shadow-lg transition-all"
        >
          {/* Agent Selector Pills */}
          <div className="flex items-center gap-2 overflow-x-auto px-3.5 pt-3 pb-1.5 border-b border-[#232B3E]/60">
            {AGENT_MODES.map((mode) => {
              const Icon = mode.icon;
              const isSelected = activeAgent === mode.id;
              const modeRateKeys = MODE_TO_RATE_KEYS[mode.id] || [];
              const pillCooldown = activeCooldowns
                .filter((entry) => modeRateKeys.includes(entry.agentKey))
                .sort((a, b) => a.remainingSeconds - b.remainingSeconds)[0];
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleSelectAgent(mode.id)}
                  disabled={isSending}
                  title={
                    pillCooldown
                      ? `${pillCooldown.agentLabel} rate-limited — available in ${formatCountdown(
                          pillCooldown.remainingSeconds
                        )}`
                      : mode.description
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all shrink-0 border cursor-pointer disabled:opacity-60 ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#7C5CFF] to-[#9B6DFF] text-white border-[#8B7CFF] shadow-[0_0_16px_rgba(139,124,255,0.4)]'
                      : pillCooldown
                      ? 'bg-amber-500/10 text-amber-300 border-amber-500/35 hover:border-amber-400/60'
                      : 'bg-[#181D2A] text-[#94A3B8] border-[#232B3E] hover:text-[#F1F5F9] hover:border-[#374361]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{mode.label}</span>
                  {pillCooldown && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-black/25 text-[10px] font-mono tabular-nums text-amber-200">
                      {formatCountdown(pillCooldown.remainingSeconds)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* PPT Options Bar (Slides: max 6 & Presentation Style) */}
          {activeAgent === 'ppt' && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 border-b border-[#232B3E]/60 bg-[#0E1118]/70 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="text-[#94A3B8] font-medium mr-0.5">Slides (max 6):</span>
                {PPT_SLIDE_COUNTS.map((count) => {
                  const active = pptSlideCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setPptSlideCount(count)}
                      disabled={isSending}
                      className={`w-6 h-6 rounded-lg font-mono font-semibold transition-all cursor-pointer border ${
                        active
                          ? 'bg-[#8B7CFF] text-[#0B0D12] border-[#8B7CFF] shadow-sm'
                          : 'bg-[#181D2A] text-[#94A3B8] border-[#232B3E] hover:text-[#F1F5F9] hover:border-[#374361]'
                      }`}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[#94A3B8] font-medium mr-0.5 shrink-0">Style:</span>
                {PPT_STYLES.map((styleOpt) => {
                  const active = pptStyle === styleOpt.id;
                  return (
                    <button
                      key={styleOpt.id}
                      type="button"
                      onClick={() => setPptStyle(styleOpt.id)}
                      disabled={isSending}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer border shrink-0 ${
                        active
                          ? 'bg-[#1E2538] text-[#F1F5F9] border-[#8B7CFF]/60'
                          : 'bg-[#181D2A] text-[#94A3B8] border-[#232B3E] hover:text-[#F1F5F9]'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${styleOpt.dot}`} />
                      <span>{styleOpt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Uploaded File Preview Chip (Image in Auto/Image, PDF in Auto/PDF) */}
          {supportsAnyUpload && attachedFile && (
            <div className="px-4 pt-3">
              <div className="inline-flex items-center gap-3 p-2 pr-3 rounded-xl bg-[#181D2A] border border-[#8B7CFF]/40 max-w-full">
                {attachedFile.kind === 'image' ? (
                  <img
                    src={attachedFile.previewUrl}
                    alt={attachedFile.name}
                    className="w-11 h-11 rounded-lg object-cover border border-[#232B3E] shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F1F5F9] truncate max-w-[220px]">
                    {attachedFile.name}
                  </p>
                  <p className="text-[10px] text-[#94A3B8]">
                    {attachedFile.sizeLabel} •{' '}
                    {attachedFile.kind === 'pdf'
                      ? 'PDF RAG (Zilliz + Groq)'
                      : 'Image Analyzer (Gemini)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => clearAttachedFile(true)}
                  disabled={isSending}
                  className="p-1 rounded-lg text-[#94A3B8] hover:text-red-400 hover:bg-[#121620] transition-colors cursor-pointer"
                  title="Remove attachment"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onPaste={(e) => {
              if (!supportsImageUpload) return;
              const items = e.clipboardData?.items;
              if (!items) return;
              for (const item of items) {
                if (item.type.startsWith('image/')) {
                  const pastedFile = item.getAsFile();
                  if (pastedFile) {
                    e.preventDefault();
                    handleAttachFile(pastedFile);
                    break;
                  }
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder={
              attachedFile?.kind === 'pdf'
                ? 'Ask any question about this PDF...'
                : attachedFile?.kind === 'image'
                ? 'Ask a question about this image...'
                : supportsPdfUpload && hasIndexedPdf && usePdfRagContext
                ? `Ask any question about ${indexedPdfs[indexedPdfs.length - 1]}...`
                : AGENT_PLACEHOLDERS[activeMode.id] || `Message ${activeMode.label} Agent...`
            }
            rows={1}
            disabled={isSending}
            className="w-full min-h-[44px] max-h-[160px] px-4 pt-3 pb-2 bg-transparent text-xs sm:text-sm text-[#F1F5F9] placeholder:text-[#94A3B8]/50 focus:outline-none resize-none disabled:opacity-60"
          />

          {/* Bottom Composer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {supportsAnyUpload && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={acceptedFileTypes}
                    onChange={(e) => {
                      const picked = e.target.files?.[0];
                      if (picked) handleAttachFile(picked);
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSending}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#181D2A] hover:bg-[#232B3E] text-[#94A3B8] hover:text-[#F1F5F9] border border-[#232B3E] hover:border-[#8B7CFF]/40 text-xs font-medium transition-all cursor-pointer disabled:opacity-50"
                    title={
                      activeAgent === 'auto'
                        ? 'Upload an Image or PDF'
                        : activeAgent === 'pdf'
                        ? 'Upload a PDF for Q&A (RAG)'
                        : 'Upload an image for Gemini Image Analyzer'
                    }
                  >
                    {activeAgent === 'auto' ? (
                      <Paperclip className="w-3.5 h-3.5 text-[#8B7CFF]" />
                    ) : activeAgent === 'pdf' ? (
                      <FileUp className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5 text-[#8B7CFF]" />
                    )}
                    <span className="hidden sm:inline">
                      {activeAgent === 'auto'
                        ? 'Attach Image / PDF'
                        : activeAgent === 'pdf'
                        ? 'Upload PDF'
                        : 'Upload Image'}
                    </span>
                  </button>
                </>
              )}

              {supportsPdfUpload && hasIndexedPdf && !attachedFile && (
                <button
                  type="button"
                  onClick={() => setUsePdfRagContext(!usePdfRagContext)}
                  disabled={isSending}
                  title="Toggle querying your uploaded PDF(s) in this conversation"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition-all cursor-pointer ${
                    usePdfRagContext
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-[#181D2A] text-[#94A3B8] border-[#232B3E] hover:text-[#F1F5F9]'
                  }`}
                >
                  <Database className="w-3 h-3" />
                  <span className="truncate max-w-[170px]">
                    PDF Q&amp;A: {usePdfRagContext ? indexedPdfs[indexedPdfs.length - 1] : 'Off'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <span className="text-[10px] text-[#94A3B8]/50 hidden sm:inline">
                Enter to send · Shift+Enter for new line
              </span>
              <button
                type="submit"
                disabled={
                  (!inputValue.trim() && !isAttachmentAllowedFor(activeAgent, attachedFile)) ||
                  isSending ||
                  targetCooldownSeconds > 0
                }
                className={`p-2 rounded-xl transition-all disabled:cursor-not-allowed shadow-md cursor-pointer flex items-center gap-1.5 ${
                  targetCooldownSeconds > 0
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35 opacity-80 px-2.5'
                    : 'bg-[#8B7CFF] hover:bg-[#7C6BF0] text-[#0B0D12] disabled:opacity-30'
                }`}
                title={
                  targetCooldownSeconds > 0
                    ? `${targetCooldownEntry?.agentLabel || 'Agent'} cooling down — available in ${formatCountdown(
                        targetCooldownSeconds
                      )}`
                    : 'Send Prompt'
                }
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : targetCooldownSeconds > 0 ? (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span className="text-[11px] font-mono font-semibold tabular-nums">
                      {formatCountdown(targetCooldownSeconds)}
                    </span>
                  </>
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
      </div>

      {/* Right: Conditional Artifact Panel (shown only when CODE_GENERATION produces artifacts) */}
      {hasArtifactOpen && (
        <ArtifactPanel
          key={activeArtifact.id || 'artifact'}
          artifact={activeArtifact}
          onClose={closeArtifactPanel}
        />
      )}
    </div>
  );
};

export default ChatWorkspace;
