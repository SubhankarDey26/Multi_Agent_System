import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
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
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const STARTER_PROMPTS = [
  {
    icon: MessageSquare,
    title: 'Explain a concept',
    prompt: 'Explain how Redis session authentication works in microservices.',
  },
  {
    icon: Code2,
    title: 'Write or debug code',
    prompt: 'Write a clean React custom hook for debouncing API search requests.',
  },
];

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

const CodeBlock = ({ inline, className, children, ...props }) => {
  const [copied, setCopied] = useState(false);
  const codeText = String(children || '').replace(/\n$/, '');

  if (inline) {
    return (
      <code
        className="px-1.5 py-0.5 rounded bg-[#0B0D12] text-[#56CFE1] text-[12px] font-mono border border-[#232B3E]"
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
    <div className="my-3 rounded-xl overflow-hidden border border-[#232B3E] bg-[#0B0D12]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#121620] border-b border-[#232B3E] text-[11px] text-[#94A3B8]">
        <span className="font-mono uppercase tracking-wider">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 hover:text-[#F1F5F9] transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono text-[#E2E8F0] leading-relaxed">
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    </div>
  );
};

export const ChatWorkspace = () => {
  const {
    currentConversationId,
    messagesMap,
    isLoadingMessages,
    isSending,
    chatError,
    fetchMessages,
    sendAgentPrompt,
    showToast,
    user,
  } = useAppStore();

  const messages = currentConversationId
    ? messagesMap[currentConversationId] || []
    : [];

  const [inputValue, setInputValue] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const scrollRef = useRef(null);

  // Fetch messages from Chat Service whenever active conversation changes
  useEffect(() => {
    if (currentConversationId) {
      fetchMessages(currentConversationId).catch((err) => {
        console.warn('Fetch messages note:', err);
      });
    }
  }, [currentConversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll to latest message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, isSending]);

  const submitPrompt = async (promptText) => {
    const trimmed = promptText.trim();
    if (!trimmed || isSending) return;

    setInputValue('');
    try {
      await sendAgentPrompt(trimmed, currentConversationId);
    } catch (err) {
      showToast(
        err?.message || 'Failed to get response from Cortex AI Agent.',
        'error'
      );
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

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] relative bg-[#0B0D12] overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[#8B7CFF]/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Messages Canvas */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
        {isLoadingMessages && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-[#94A3B8] gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#8B7CFF]" />
            <span>Loading conversation...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="max-w-2xl mx-auto flex flex-col items-center justify-center text-center pt-10 sm:pt-16 pb-8">
            <div className="w-14 h-14 rounded-2xl bg-[#181D2A] border border-[#232B3E] flex items-center justify-center text-[#8B7CFF] shadow-[0_0_24px_rgba(139,124,255,0.2)] mb-5">
              <Sparkles className="w-7 h-7" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9] mb-2">
              Welcome, {user?.name || 'Operator'}
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8] max-w-md mb-8">
              Ask a question or write code. Your prompt is routed automatically by the LangGraph multi-agent system.
            </p>

            {/* Quick Start Prompts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
              {STARTER_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => submitPrompt(item.prompt)}
                    disabled={isSending}
                    className="p-4 rounded-2xl bg-[#121620] hover:bg-[#181D2A] border border-[#232B3E] hover:border-[#8B7CFF]/40 text-left transition-all group disabled:opacity-50"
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
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.map((msg, idx) => {
              const msgKey = msg._id || msg.id || `msg-${idx}`;
              const isUser = msg.role === 'user';

              return (
                <div
                  key={msgKey}
                  className={`flex gap-3 text-xs sm:text-sm ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 rounded-lg bg-[#181D2A] border border-[#8B7CFF]/30 flex items-center justify-center text-[#8B7CFF] shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[80%] rounded-2xl px-4 py-3 leading-relaxed group relative ${
                      isUser
                        ? 'bg-[#8B7CFF] text-[#0B0D12] font-medium rounded-tr-sm shadow-md'
                        : 'bg-[#181D2A] border border-[#232B3E] text-[#F1F5F9] rounded-tl-sm'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <div className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-ul:my-2 prose-ol:my-2 prose-headings:text-[#F1F5F9] prose-a:text-[#56CFE1]">
                        <ReactMarkdown
                          components={{
                            code: CodeBlock,
                          }}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    )}

                    <div
                      className={`flex items-center gap-2 mt-1.5 text-[10px] ${
                        isUser
                          ? 'text-black/60 justify-end'
                          : 'text-[#94A3B8]/60 justify-between'
                      }`}
                    >
                      <span>{formatTimestamp(msg.createdAt || msg.timestamp)}</span>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msgKey, msg.content)}
                          className="opacity-0 group-hover:opacity-100 flex items-center gap-1 text-[#94A3B8] hover:text-[#F1F5F9] transition-opacity"
                          title="Copy response"
                        >
                          {copiedId === msgKey ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {isUser && (
                    <div className="w-7 h-7 rounded-lg bg-[#8B7CFF]/20 border border-[#8B7CFF]/40 flex items-center justify-center text-[#8B7CFF] shrink-0 mt-0.5 overflow-hidden">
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
              <div className="flex gap-3 text-xs sm:text-sm justify-start">
                <div className="w-7 h-7 rounded-lg bg-[#181D2A] border border-[#8B7CFF]/30 flex items-center justify-center text-[#8B7CFF] shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="rounded-2xl rounded-tl-sm px-4 py-3 bg-[#181D2A] border border-[#232B3E] text-[#94A3B8] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B7CFF]" />
                  <span>Cortex AI is thinking…</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error Notice */}
      {chatError && (
        <div className="px-4 sm:px-6 pb-2">
          <div className="max-w-3xl mx-auto p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{chatError}</span>
          </div>
        </div>
      )}

      {/* Input Composer */}
      <div className="p-4 sm:p-6 border-t border-[#232B3E] bg-[#0E1118]/80 backdrop-blur-md">
        <form
          onSubmit={handleSend}
          className="max-w-3xl mx-auto relative rounded-2xl bg-[#121620] border border-[#232B3E] focus-within:border-[#8B7CFF]/60 shadow-lg transition-all"
        >
          <textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder="Message Cortex AI..."
            rows={2}
            disabled={isSending}
            className="w-full px-4 pt-3.5 pb-12 bg-transparent text-xs sm:text-sm text-[#F1F5F9] placeholder:text-[#94A3B8]/50 focus:outline-none resize-none disabled:opacity-60"
          />

          <div className="absolute bottom-2.5 right-3 flex items-center gap-2">
            <span className="text-[10px] text-[#94A3B8]/50 hidden sm:inline">
              Enter to send · Shift+Enter for new line
            </span>
            <button
              type="submit"
              disabled={!inputValue.trim() || isSending}
              className="p-2 rounded-xl bg-[#8B7CFF] hover:bg-[#7C6BF0] text-[#0B0D12] transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-md"
              title="Send Prompt"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChatWorkspace;
