import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import chatService from '../../services/chatService';
import agentService from '../../services/agentService';

const TASK_ID_KEY = 'cortex_current_task_id';
const MESSAGES_MAP_KEY = 'cortex_messages_map';
const PDF_CONTEXT_KEY = 'cortex_pdf_context_map';
const RATE_LIMITS_KEY = 'cortex_rate_limits';

const getInitialTaskId = () => {
  return localStorage.getItem(TASK_ID_KEY) || null;
};

const getInitialMessages = () => {
  try {
    const saved = localStorage.getItem(MESSAGES_MAP_KEY);
    if (saved) return JSON.parse(saved);
  } catch (err) {
    console.warn('Failed to parse cortex_messages_map from localStorage:', err);
  }
  return {};
};

const getInitialPdfContext = () => {
  try {
    const saved = localStorage.getItem(PDF_CONTEXT_KEY);
    if (saved) return JSON.parse(saved);
  } catch (err) {
    console.warn('Failed to parse cortex_pdf_context_map from localStorage:', err);
  }
  return {};
};

const persistPdfContext = (pdfMap) => {
  try {
    localStorage.setItem(PDF_CONTEXT_KEY, JSON.stringify(pdfMap));
  } catch (err) {
    console.warn('Failed to persist PDF context to localStorage:', err);
  }
};

const getInitialRateLimits = () => {
  try {
    const saved = localStorage.getItem(RATE_LIMITS_KEY);
    if (!saved) return {};
    const parsed = JSON.parse(saved);
    const now = Date.now();
    const active = {};
    for (const [key, val] of Object.entries(parsed || {})) {
      if (val?.unblockAt && val.unblockAt > now) {
        active[key] = val;
      }
    }
    return active;
  } catch {
    return {};
  }
};

const persistRateLimits = (limitsMap) => {
  try {
    localStorage.setItem(RATE_LIMITS_KEY, JSON.stringify(limitsMap));
  } catch (err) {
    console.warn('Failed to persist rate limits:', err);
  }
};

const persistMessagesMap = (messagesMap) => {
  try {
    localStorage.setItem(MESSAGES_MAP_KEY, JSON.stringify(messagesMap));
  } catch (err) {
    console.warn('Failed to persist messages to localStorage:', err);
  }
};

/**
 * Fetch all conversations for the signed-in user from Chat Service.
 */
export const fetchConversations = createAsyncThunk(
  'chat/fetchConversations',
  async (_, { rejectWithValue }) => {
    try {
      const conversations = await chatService.getConversations();
      return conversations;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

/**
 * Create a new conversation in Chat Service.
 */
export const createNewConversation = createAsyncThunk(
  'chat/createNewConversation',
  async (_, { rejectWithValue }) => {
    try {
      const conversation = await chatService.createConversation();
      return conversation;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

/**
 * Rename an existing conversation.
 */
export const renameConversation = createAsyncThunk(
  'chat/renameConversation',
  async ({ id, title }, { rejectWithValue }) => {
    try {
      await chatService.updateConversation(id, title);
      return { id, title };
    } catch (err) {
      return rejectWithValue({
        id,
        title,
        error: err.response?.data?.message || err.message,
      });
    }
  }
);

/**
 * Fetch messages for a specific conversation.
 */
export const fetchMessages = createAsyncThunk(
  'chat/fetchMessages',
  async (conversationId, { rejectWithValue }) => {
    try {
      const messages = await chatService.getMessages(conversationId);
      return { conversationId, messages };
    } catch (err) {
      return rejectWithValue({
        conversationId,
        error: err.response?.data?.message || err.message,
      });
    }
  }
);

const isMongoObjectId = (val) => /^[0-9a-fA-F]{24}$/.test(String(val || ''));

/**
 * Delete a conversation thread and all of its messages from DB and cache.
 */
export const deleteConversation = createAsyncThunk(
  'chat/deleteConversation',
  async (conversationId, { rejectWithValue }) => {
    try {
      if (isMongoObjectId(conversationId)) {
        try {
          await chatService.deleteConversation(conversationId);
        } catch (err) {
          if (err.response?.status !== 404) {
            throw err;
          }
        }
        agentService.clearMemory(conversationId).catch(() => {});
      }
      return { conversationId };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Failed to delete conversation');
    }
  }
);

/**
 * Delete an individual message from a thread in DB and UI state.
 */
export const deleteMessage = createAsyncThunk(
  'chat/deleteMessage',
  async ({ conversationId, messageKey, dbId }, { rejectWithValue }) => {
    try {
      const targetDbId = isMongoObjectId(dbId)
        ? dbId
        : isMongoObjectId(messageKey)
        ? messageKey
        : null;

      if (targetDbId) {
        try {
          await chatService.deleteMessage(targetDbId);
        } catch (err) {
          if (err.response?.status !== 404) {
            throw err;
          }
        }
        agentService.clearMemory(conversationId).catch(() => {});
      }

      return { conversationId, messageKey, dbId: targetDbId };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Failed to delete message');
    }
  }
);

/**
 * Send a prompt to the Agent Service (/api/agent/chat).
 * Ensures a conversation exists first, adds optimistic user message,
 * invokes LangGraph router/agents, appends assistant response,
 * and saves assistant message + auto-title cleanly.
 */
export const sendAgentPrompt = createAsyncThunk(
  'chat/sendAgentPrompt',
  async (
    { prompt, conversationId, agent, slideCount, pptStyle, file, imagePreviewUrl, usePdfRag },
    { dispatch, getState, rejectWithValue }
  ) => {
    let activeConvId = conversationId;
    const chatState = getState().chat;
    const selectedAgent = agent || chatState.activeAgent || 'auto';
    const selectedSlideCount = slideCount || chatState.pptSlideCount || 5;
    const selectedPptStyle = pptStyle || chatState.pptStyle || 'professional';

    const isPdfFile = Boolean(
      file &&
        (file.type === 'application/pdf' ||
          String(file.name || '').toLowerCase().endsWith('.pdf'))
    );
    const isImageFile = Boolean(file && !isPdfFile);

    const displayPrompt =
      prompt && prompt.trim()
        ? prompt.trim()
        : isPdfFile
        ? `Summarize and analyze PDF: ${file.name}`
        : isImageFile
        ? `Analyze uploaded image: ${file.name}`
        : '';

    try {
      // 1. Ensure a backend conversation exists before invoking agent
      if (!activeConvId) {
        const created = await dispatch(createNewConversation()).unwrap();
        activeConvId = created._id;
      }

      // 2. Append user message immediately for responsive UI
      const userMessage = {
        id: `user-${Date.now()}`,
        conversationId: activeConvId,
        role: 'user',
        content: displayPrompt,
        uploadedImage: isImageFile
          ? {
              name: file.name,
              previewUrl: imagePreviewUrl || null,
            }
          : null,
        uploadedPdf: isPdfFile
          ? {
              name: file.name,
            }
          : null,
        agent: selectedAgent,
        createdAt: new Date().toISOString(),
      };
      dispatch(addMessage({ conversationId: activeConvId, message: userMessage }));

      const hasIndexedPdf =
        (chatState.pdfFilesByConversation?.[activeConvId]?.length || 0) > 0;
      const shouldUsePdfRag =
        !file &&
        Boolean(usePdfRag ?? chatState.usePdfRagContext) &&
        hasIndexedPdf &&
        (selectedAgent === 'auto' || selectedAgent === 'pdf');

      // 3. Call backend Agent Service (/api/agent/chat)
      const {
        answer,
        images,
        artifacts,
        userMessageId,
        assistantMessageId,
      } = await agentService.sendPrompt(
        prompt || '',
        activeConvId,
        selectedAgent,
        {
          ...(selectedAgent === 'ppt'
            ? { slideCount: selectedSlideCount, pptStyle: selectedPptStyle }
            : {}),
          ...(file ? { file } : {}),
          ...(shouldUsePdfRag ? { usePdfRag: true } : {}),
        }
      );

      if (userMessageId) {
        dispatch(
          assignMessageDbId({
            conversationId: activeConvId,
            tempId: userMessage.id,
            dbId: userMessageId,
          })
        );
      }

      if (isPdfFile && file?.name) {
        dispatch(
          registerConversationPdf({
            conversationId: activeConvId,
            filename: file.name,
          })
        );
      }

      const normalizedArtifacts = Array.isArray(artifacts)
        ? artifacts.filter((a) => Array.isArray(a?.files) && a.files.length > 0)
        : [];

      const assistantMessage = {
        ...(assistantMessageId ? { _id: assistantMessageId } : {}),
        id: assistantMessageId || `assistant-${Date.now()}`,
        conversationId: activeConvId,
        role: 'assistant',
        content: answer || 'No response received from agent.',
        images: Array.isArray(images) ? images : [],
        artifacts: normalizedArtifacts,
        agent: selectedAgent,
        createdAt: new Date().toISOString(),
      };
      dispatch(addMessage({ conversationId: activeConvId, message: assistantMessage }));

      // Show Artifact Panel only when artifacts (CODE_GENERATION) are returned; hide otherwise
      dispatch(
        setActiveArtifact(
          normalizedArtifacts.length > 0 ? normalizedArtifacts[0] : null
        )
      );

      // 4. Auto-title conversation on first prompt if still "New Chat"
      const currentConv = getState().chat.conversations.find((c) => c._id === activeConvId);
      if (currentConv && (!currentConv.title || currentConv.title === 'New Chat')) {
        const titleSource = displayPrompt || 'Image Analysis';
        const autoTitle =
          titleSource.length > 42 ? `${titleSource.slice(0, 42).trim()}...` : titleSource;
        dispatch(updateConversationTitleLocal({ id: activeConvId, title: autoTitle }));
        try {
          await chatService.updateConversation(activeConvId, autoTitle);
        } catch {
          // Ignore if backend update-conversation route is not yet fixed
        }
      }

      return { conversationId: activeConvId, assistantMessage };
    } catch (err) {
      // Remove optimistic unsent user message when backend rejected the request (e.g. 429 rate limit)
      if (err.response?.status === 429) {
        dispatch(removeLastMessage({ conversationId: activeConvId, messageId: `user-` }));
        const data = err.response?.data || {};
        const headerRetry = Number(err.response?.headers?.['retry-after']);
        const retryAfterSeconds = Math.max(
          1,
          Number(data.retryAfterSeconds) || (Number.isFinite(headerRetry) ? headerRetry : 60)
        );
        const limitedAgent = String(data.agent || selectedAgent || 'chat').trim().toLowerCase();
        const limitValue = Number(data.limit) || null;
        const rateLimitInfo = {
          agentKey: limitedAgent,
          agentLabel: data.agent || limitedAgent,
          requestedMode: selectedAgent,
          limit: limitValue,
          retryAfterSeconds,
          unblockAt: Date.now() + retryAfterSeconds * 1000,
        };
        dispatch(setAgentRateLimit(rateLimitInfo));
        return rejectWithValue({
          conversationId: activeConvId,
          status: 429,
          rateLimit: rateLimitInfo,
          message: `Rate limit reached for ${rateLimitInfo.agentLabel}. Try again in ${retryAfterSeconds}s.`,
        });
      }

      const errorMsg =
        err.code === 'ECONNABORTED'
          ? 'Agent Service timed out without responding. Please try again.'
          : err.response?.data?.message ||
            err.message ||
            'Failed to get response from Cortex AI Agent.';
      return rejectWithValue({
        conversationId: activeConvId,
        message: errorMsg,
      });
    }
  }
);

const initialState = {
  conversations: [],
  currentConversationId: getInitialTaskId(),
  activeAgent: 'auto',
  pptSlideCount: 5,
  pptStyle: 'professional',
  activeArtifact: null,
  pdfFilesByConversation: getInitialPdfContext(),
  usePdfRagContext: true,
  rateLimitsByAgent: getInitialRateLimits(),
  messagesMap: getInitialMessages(),
  isLoadingConversations: false,
  isLoadingMessages: false,
  isSending: false,
  error: null,
};

export const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setActiveAgent: (state, action) => {
      state.activeAgent = action.payload || 'auto';
    },
    setPptSlideCount: (state, action) => {
      const n = Number(action.payload);
      state.pptSlideCount = Number.isFinite(n) ? Math.min(6, Math.max(1, n)) : 5;
    },
    setPptStyle: (state, action) => {
      state.pptStyle = action.payload || 'professional';
    },
    setUsePdfRagContext: (state, action) => {
      state.usePdfRagContext = Boolean(action.payload);
    },
    registerConversationPdf: (state, action) => {
      const { conversationId, filename } = action.payload || {};
      if (!conversationId || !filename) return;
      const existing = state.pdfFilesByConversation[conversationId] || [];
      if (!existing.includes(filename)) {
        state.pdfFilesByConversation[conversationId] = [...existing, filename];
        persistPdfContext(state.pdfFilesByConversation);
      }
      state.usePdfRagContext = true;
    },
    setActiveArtifact: (state, action) => {
      state.activeArtifact = action.payload || null;
    },
    closeArtifactPanel: (state) => {
      state.activeArtifact = null;
    },
    setCurrentConversationId: (state, action) => {
      state.currentConversationId = action.payload;
      state.activeArtifact = null;
      if (action.payload) {
        localStorage.setItem(TASK_ID_KEY, action.payload);
      } else {
        localStorage.removeItem(TASK_ID_KEY);
      }
    },
    addMessage: (state, action) => {
      const { conversationId, message } = action.payload;
      if (!conversationId) return;
      if (!state.messagesMap[conversationId]) {
        state.messagesMap[conversationId] = [];
      }
      state.messagesMap[conversationId].push(message);
      persistMessagesMap(state.messagesMap);
    },
    assignMessageDbId: (state, action) => {
      const { conversationId, tempId, dbId } = action.payload || {};
      if (!conversationId || !tempId || !dbId) return;
      const list = state.messagesMap[conversationId];
      if (!Array.isArray(list)) return;
      const target = list.find((m) => m.id === tempId);
      if (target) {
        target._id = dbId;
        persistMessagesMap(state.messagesMap);
      }
    },
    updateConversationTitleLocal: (state, action) => {
      const { id, title } = action.payload;
      const conv = state.conversations.find((c) => c._id === id);
      if (conv) {
        conv.title = title;
        conv.updatedAt = new Date().toISOString();
      }
    },
    setAgentRateLimit: (state, action) => {
      const info = action.payload;
      if (!info?.agentKey) return;
      state.rateLimitsByAgent[info.agentKey] = info;
      persistRateLimits(state.rateLimitsByAgent);
    },
    clearAgentRateLimit: (state, action) => {
      const agentKey = action.payload;
      if (agentKey) {
        delete state.rateLimitsByAgent[agentKey];
      } else {
        state.rateLimitsByAgent = {};
      }
      persistRateLimits(state.rateLimitsByAgent);
    },
    removeLastMessage: (state, action) => {
      const { conversationId } = action.payload || {};
      if (!conversationId || !Array.isArray(state.messagesMap[conversationId])) return;
      const list = state.messagesMap[conversationId];
      if (list.length > 0 && list[list.length - 1]?.role === 'user') {
        list.pop();
        persistMessagesMap(state.messagesMap);
      }
    },
    clearMessages: (state, action) => {
      const conversationId = action.payload;
      if (conversationId) {
        state.messagesMap[conversationId] = [];
      } else {
        state.messagesMap = {};
      }
      persistMessagesMap(state.messagesMap);
    },
    resetChatState: (state) => {
      state.conversations = [];
      state.currentConversationId = null;
      state.activeArtifact = null;
      state.pdfFilesByConversation = {};
      state.usePdfRagContext = true;
      state.rateLimitsByAgent = {};
      state.messagesMap = {};
      state.isLoadingConversations = false;
      state.isLoadingMessages = false;
      state.isSending = false;
      state.error = null;
      localStorage.removeItem(TASK_ID_KEY);
      localStorage.removeItem(MESSAGES_MAP_KEY);
      localStorage.removeItem(PDF_CONTEXT_KEY);
      localStorage.removeItem(RATE_LIMITS_KEY);
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchConversations
      .addCase(fetchConversations.pending, (state) => {
        state.isLoadingConversations = true;
        state.error = null;
      })
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.isLoadingConversations = false;
        state.conversations = action.payload;
        if (action.payload.length > 0) {
          const exists = action.payload.some(
            (c) => c._id === state.currentConversationId
          );
          if (!exists) {
            state.currentConversationId = action.payload[0]._id;
            localStorage.setItem(TASK_ID_KEY, action.payload[0]._id);
          }
        }
      })
      .addCase(fetchConversations.rejected, (state, action) => {
        state.isLoadingConversations = false;
        state.error = action.payload;
      })
      // createNewConversation
      .addCase(createNewConversation.fulfilled, (state, action) => {
        const conv = action.payload;
        if (conv?._id) {
          state.conversations = [
            conv,
            ...state.conversations.filter((c) => c._id !== conv._id),
          ];
          state.currentConversationId = conv._id;
          state.activeArtifact = null;
          localStorage.setItem(TASK_ID_KEY, conv._id);
          if (!state.messagesMap[conv._id]) {
            state.messagesMap[conv._id] = [];
            persistMessagesMap(state.messagesMap);
          }
        }
      })
      // renameConversation
      .addCase(renameConversation.fulfilled, (state, action) => {
        const { id, title } = action.payload;
        const conv = state.conversations.find((c) => c._id === id);
        if (conv) {
          conv.title = title;
        }
      })
      .addCase(renameConversation.rejected, (state, action) => {
        // Still reflect rename locally if backend route fails
        if (action.payload?.id) {
          const conv = state.conversations.find((c) => c._id === action.payload.id);
          if (conv) {
            conv.title = action.payload.title;
          }
        }
      })
      // fetchMessages
      .addCase(fetchMessages.pending, (state) => {
        state.isLoadingMessages = true;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.isLoadingMessages = false;
        const { conversationId, messages } = action.payload;
        // Only overwrite local cache if backend returned messages or we had none
        if (messages.length > 0 || !state.messagesMap[conversationId]) {
          state.messagesMap[conversationId] = messages;
          persistMessagesMap(state.messagesMap);
        }
      })
      .addCase(fetchMessages.rejected, (state) => {
        state.isLoadingMessages = false;
      })
      // sendAgentPrompt
      .addCase(sendAgentPrompt.pending, (state) => {
        state.isSending = true;
        state.error = null;
      })
      .addCase(sendAgentPrompt.fulfilled, (state) => {
        state.isSending = false;
      })
      .addCase(sendAgentPrompt.rejected, (state, action) => {
        state.isSending = false;
        // 429 rate limits have their own dedicated live countdown banner
        state.error =
          action.payload?.status === 429
            ? null
            : action.payload?.message || 'Failed to send prompt';
      })
      // deleteConversation
      .addCase(deleteConversation.fulfilled, (state, action) => {
        const { conversationId } = action.payload;
        state.conversations = state.conversations.filter((c) => c._id !== conversationId);

        if (state.messagesMap[conversationId]) {
          delete state.messagesMap[conversationId];
          persistMessagesMap(state.messagesMap);
        }

        if (state.pdfFilesByConversation[conversationId]) {
          delete state.pdfFilesByConversation[conversationId];
          persistPdfContext(state.pdfFilesByConversation);
        }

        if (state.currentConversationId === conversationId) {
          const nextId = state.conversations[0]?._id || null;
          state.currentConversationId = nextId;
          state.activeArtifact = null;
          if (nextId) {
            localStorage.setItem(TASK_ID_KEY, nextId);
          } else {
            localStorage.removeItem(TASK_ID_KEY);
          }
        }
      })
      // deleteMessage
      .addCase(deleteMessage.fulfilled, (state, action) => {
        const { conversationId, messageKey, dbId } = action.payload;
        const list = state.messagesMap[conversationId];
        if (!Array.isArray(list)) return;

        const removed = list.find(
          (m) =>
            (m._id && (m._id === dbId || m._id === messageKey)) ||
            (m.id && m.id === messageKey)
        );

        state.messagesMap[conversationId] = list.filter((m) => m !== removed);
        persistMessagesMap(state.messagesMap);

        if (
          removed?.artifacts?.length &&
          state.activeArtifact &&
          removed.artifacts.some((art) => art.id === state.activeArtifact.id)
        ) {
          state.activeArtifact = null;
        }
      });
  },
});

export const {
  setActiveAgent,
  setPptSlideCount,
  setPptStyle,
  setUsePdfRagContext,
  registerConversationPdf,
  setAgentRateLimit,
  clearAgentRateLimit,
  removeLastMessage,
  setActiveArtifact,
  closeArtifactPanel,
  setCurrentConversationId,
  addMessage,
  assignMessageDbId,
  updateConversationTitleLocal,
  clearMessages,
  resetChatState,
} = chatSlice.actions;

export default chatSlice.reducer;
