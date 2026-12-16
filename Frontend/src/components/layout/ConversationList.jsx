import { useState, useMemo } from 'react';
import { MessageSquare, Pencil, Check, X, Loader2, Trash2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

function groupConversationsByDate(conversations) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfLast7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const groups = {
    Today: [],
    Yesterday: [],
    'Previous 7 days': [],
    Older: [],
  };

  for (const conv of conversations) {
    const ts = new Date(conv.updatedAt || conv.createdAt || Date.now()).getTime();
    if (ts >= startOfToday) {
      groups.Today.push(conv);
    } else if (ts >= startOfYesterday) {
      groups.Yesterday.push(conv);
    } else if (ts >= startOfLast7Days) {
      groups['Previous 7 days'].push(conv);
    } else {
      groups.Older.push(conv);
    }
  }

  return Object.entries(groups).filter(([, items]) => items.length > 0);
}

export const ConversationList = ({ onSelectConversation }) => {
  const {
    conversations,
    currentConversationId,
    isLoadingConversations,
    renameConversation,
    deleteConversation,
    requestConfirm,
    showToast,
  } = useAppStore();

  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const grouped = useMemo(
    () => groupConversationsByDate(conversations),
    [conversations]
  );

  const startEditing = (e, conv) => {
    e.stopPropagation();
    setEditingId(conv._id);
    setDraftTitle(conv.title || 'New Chat');
  };

  const cancelEditing = (e) => {
    e?.stopPropagation();
    setEditingId(null);
    setDraftTitle('');
  };

  const submitRename = async (e, id) => {
    e?.stopPropagation();
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      cancelEditing();
      return;
    }
    try {
      await renameConversation(id, trimmed);
    } catch {
      showToast('Conversation title updated locally', 'info');
    } finally {
      setEditingId(null);
    }
  };

  const handleDeleteClick = (e, conv) => {
    e.stopPropagation();
    if (!conv?._id || deletingId === conv._id) return;

    requestConfirm({
      title: 'Delete Conversation?',
      message: `"${conv.title || 'New Chat'}" and all messages inside it will be permanently deleted from the database.`,
      confirmText: 'Delete Thread',
      onConfirm: async () => {
        setDeletingId(conv._id);
        try {
          await deleteConversation(conv._id);
          showToast('Conversation deleted', 'success');
        } catch (err) {
          showToast(err || 'Failed to delete conversation', 'error');
        } finally {
          setDeletingId(null);
        }
      },
    });
  };

  if (isLoadingConversations && conversations.length === 0) {
    return (
      <div className="flex items-center gap-2 px-3 py-4 text-xs text-[#94A3B8]">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B7CFF]" />
        <span>Loading chats...</span>
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="px-3 py-4 text-[11px] text-[#94A3B8]/70">
        No conversations yet. Click &ldquo;New Chat&rdquo; or send a prompt to start.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {grouped.map(([label, items]) => (
        <div key={label} className="flex flex-col gap-1">
          <span className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]/60">
            {label}
          </span>
          {items.map((conv) => {
            const isActive = conv._id === currentConversationId;
            const isEditing = editingId === conv._id;

            return (
              <div
                key={conv._id}
                onClick={() => !isEditing && onSelectConversation(conv._id)}
                className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition-all ${
                  isActive
                    ? 'bg-[#181D2A] text-[#F1F5F9] border border-[#8B7CFF]/35 shadow-sm'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#181D2A]/60 border border-transparent'
                }`}
                title={conv.title || 'New Chat'}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <MessageSquare
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-[#8B7CFF]' : 'text-[#94A3B8]/70'
                    }`}
                  />

                  {isEditing ? (
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitRename(e, conv._id);
                        if (e.key === 'Escape') cancelEditing(e);
                      }}
                      autoFocus
                      className="w-full bg-[#0B0D12] border border-[#8B7CFF]/60 rounded px-1.5 py-0.5 text-xs text-[#F1F5F9] focus:outline-none"
                    />
                  ) : (
                    <span className="truncate">{conv.title || 'New Chat'}</span>
                  )}
                </div>

                {isEditing ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => submitRename(e, conv._id)}
                      className="p-0.5 text-emerald-400 hover:text-emerald-300"
                      title="Save"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className="p-0.5 text-[#94A3B8] hover:text-red-400"
                      title="Cancel"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-0.5 shrink-0 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => startEditing(e, conv)}
                      className="p-1 rounded text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#232B3E] transition-colors cursor-pointer"
                      title="Rename conversation"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteClick(e, conv)}
                      disabled={deletingId === conv._id}
                      className="p-1 rounded text-[#94A3B8] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
                      title="Delete conversation"
                    >
                      {deletingId === conv._id ? (
                        <Loader2 className="w-3 h-3 animate-spin text-red-400" />
                      ) : (
                        <Trash2 className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export default ConversationList;
