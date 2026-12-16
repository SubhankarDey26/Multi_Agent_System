import { useEffect, useCallback } from 'react';
import { Provider } from 'react-redux';
import { store } from './store';
import { useAppDispatch, useAppSelector } from './hooks';
import {
  verifySession,
  loginWithGoogle as loginWithGoogleThunk,
  processGoogleRedirect,
  logoutUser as logoutUserThunk,
  setUser,
  clearUser,
} from './slices/authSlice';
import {
  toggleTheme as toggleThemeAction,
  setTheme as setThemeAction,
  toggleSidebarCollapse as toggleSidebarCollapseAction,
  setSidebarCollapsed as setSidebarCollapsedAction,
  setMobileSidebarOpen as setMobileSidebarOpenAction,
  showToast as showToastAction,
  hideToast as hideToastAction,
  openConfirm as openConfirmAction,
  closeConfirm as closeConfirmAction,
} from './slices/uiSlice';
import {
  setActiveAgent as setActiveAgentAction,
  setPptSlideCount as setPptSlideCountAction,
  setPptStyle as setPptStyleAction,
  setUsePdfRagContext as setUsePdfRagContextAction,
  clearAgentRateLimit as clearAgentRateLimitAction,
  setActiveArtifact as setActiveArtifactAction,
  closeArtifactPanel as closeArtifactPanelAction,
  setCurrentConversationId as setCurrentConversationIdAction,
  addMessage as addMessageAction,
  clearMessages as clearMessagesAction,
  resetChatState as resetChatStateAction,
  fetchConversations as fetchConversationsThunk,
  createNewConversation as createNewConversationThunk,
  renameConversation as renameConversationThunk,
  deleteConversation as deleteConversationThunk,
  fetchMessages as fetchMessagesThunk,
  deleteMessage as deleteMessageThunk,
  sendAgentPrompt as sendAgentPromptThunk,
} from './slices/chatSlice';
import authService from '../services/authService';

/**
 * AppInitializer runs inside Redux Provider to sync theme and verify session on boot.
 */
const AppInitializer = ({ children }) => {
  const dispatch = useAppDispatch();
  const theme = useAppSelector((state) => state.ui.theme);

  // Sync theme class to html/document element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
  }, [theme]);

  // Verify backend session (/api/me) on boot without clearing cached user prematurely
  useEffect(() => {
    dispatch(verifySession());
  }, [dispatch]);

  return children;
};

/**
 * AppStoreProvider wraps application with Redux Provider.
 */
export const AppStoreProvider = ({ children }) => {
  return (
    <Provider store={store}>
      <AppInitializer>{children}</AppInitializer>
    </Provider>
  );
};

/**
 * useAppStore hook provides unified access to Redux state and actions.
 */
export const useAppStore = () => {
  const dispatch = useAppDispatch();

  // Auth selectors
  const user = useAppSelector((state) => state.auth.user);
  const isAuthLoading = useAppSelector((state) => state.auth.isAuthLoading);
  const authError = useAppSelector((state) => state.auth.error);

  // UI selectors
  const theme = useAppSelector((state) => state.ui.theme);
  const isSidebarCollapsed = useAppSelector((state) => state.ui.isSidebarCollapsed);
  const mobileSidebarOpen = useAppSelector((state) => state.ui.mobileSidebarOpen);
  const toast = useAppSelector((state) => state.ui.toast);
  const confirmState = useAppSelector((state) => state.ui.confirmState);

  // Chat selectors
  const conversations = useAppSelector((state) => state.chat.conversations);
  const currentConversationId = useAppSelector((state) => state.chat.currentConversationId);
  const activeAgent = useAppSelector((state) => state.chat.activeAgent);
  const pptSlideCount = useAppSelector((state) => state.chat.pptSlideCount);
  const pptStyle = useAppSelector((state) => state.chat.pptStyle);
  const pdfFilesByConversation = useAppSelector((state) => state.chat.pdfFilesByConversation);
  const usePdfRagContext = useAppSelector((state) => state.chat.usePdfRagContext);
  const rateLimitsByAgent = useAppSelector((state) => state.chat.rateLimitsByAgent);
  const activeArtifact = useAppSelector((state) => state.chat.activeArtifact);
  const messagesMap = useAppSelector((state) => state.chat.messagesMap);
  const isLoadingConversations = useAppSelector((state) => state.chat.isLoadingConversations);
  const isLoadingMessages = useAppSelector((state) => state.chat.isLoadingMessages);
  const isSending = useAppSelector((state) => state.chat.isSending);
  const chatError = useAppSelector((state) => state.chat.error);

  // Auth Actions
  const loginUser = useCallback(
    (userData) => {
      dispatch(setUser(userData));
    },
    [dispatch]
  );

  const loginWithGoogle = useCallback(async () => {
    return await dispatch(loginWithGoogleThunk()).unwrap();
  }, [dispatch]);

  const handleGoogleRedirect = useCallback(async () => {
    return await dispatch(processGoogleRedirect()).unwrap();
  }, [dispatch]);

  const logoutUser = useCallback(async () => {
    try {
      await dispatch(logoutUserThunk()).unwrap();
    } catch (err) {
      console.warn('Logout warning:', err);
      dispatch(clearUser());
    } finally {
      dispatch(resetChatStateAction());
    }
    return true;
  }, [dispatch]);

  const refreshUser = useCallback(async () => {
    return await dispatch(verifySession()).unwrap();
  }, [dispatch]);

  // UI Actions
  const toggleTheme = useCallback(() => {
    dispatch(toggleThemeAction());
  }, [dispatch]);

  const setTheme = useCallback(
    (newTheme) => {
      dispatch(setThemeAction(newTheme));
    },
    [dispatch]
  );

  const toggleSidebarCollapse = useCallback(() => {
    dispatch(toggleSidebarCollapseAction());
  }, [dispatch]);

  const setSidebarCollapsed = useCallback(
    (collapsed) => {
      dispatch(setSidebarCollapsedAction(collapsed));
    },
    [dispatch]
  );

  const setMobileSidebarOpen = useCallback(
    (open) => {
      dispatch(setMobileSidebarOpenAction(open));
    },
    [dispatch]
  );

  const showToast = useCallback(
    (message, type = 'info', duration = 3000) => {
      dispatch(showToastAction({ message, type }));
      setTimeout(() => {
        dispatch(hideToastAction());
      }, duration);
    },
    [dispatch]
  );

  const requestConfirm = useCallback(
    ({ title, message, confirmText = 'Confirm', onConfirm }) => {
      dispatch(
        openConfirmAction({
          title,
          message,
          confirmText,
          onConfirm: () => {
            onConfirm?.();
            dispatch(closeConfirmAction());
          },
          onCancel: () => {
            dispatch(closeConfirmAction());
          },
        })
      );
    },
    [dispatch]
  );

  // Chat & Agent Actions
  const setActiveAgent = useCallback(
    (agent) => {
      dispatch(setActiveAgentAction(agent));
    },
    [dispatch]
  );

  const setPptSlideCount = useCallback(
    (count) => {
      dispatch(setPptSlideCountAction(count));
    },
    [dispatch]
  );

  const setPptStyle = useCallback(
    (style) => {
      dispatch(setPptStyleAction(style));
    },
    [dispatch]
  );

  const setUsePdfRagContext = useCallback(
    (enabled) => {
      dispatch(setUsePdfRagContextAction(enabled));
    },
    [dispatch]
  );

  const clearAgentRateLimit = useCallback(
    (agentKey) => {
      dispatch(clearAgentRateLimitAction(agentKey));
    },
    [dispatch]
  );

  const setActiveArtifact = useCallback(
    (artifact) => {
      dispatch(setActiveArtifactAction(artifact));
    },
    [dispatch]
  );

  const closeArtifactPanel = useCallback(() => {
    dispatch(closeArtifactPanelAction());
  }, [dispatch]);

  const setCurrentConversationId = useCallback(
    (id) => {
      dispatch(setCurrentConversationIdAction(id));
    },
    [dispatch]
  );

  const fetchConversations = useCallback(async () => {
    return await dispatch(fetchConversationsThunk()).unwrap();
  }, [dispatch]);

  const createNewConversation = useCallback(async () => {
    return await dispatch(createNewConversationThunk()).unwrap();
  }, [dispatch]);

  const renameConversation = useCallback(
    async (id, title) => {
      return await dispatch(renameConversationThunk({ id, title })).unwrap();
    },
    [dispatch]
  );

  const deleteConversation = useCallback(
    async (conversationId) => {
      return await dispatch(deleteConversationThunk(conversationId)).unwrap();
    },
    [dispatch]
  );

  const fetchMessages = useCallback(
    async (conversationId) => {
      return await dispatch(fetchMessagesThunk(conversationId)).unwrap();
    },
    [dispatch]
  );

  const deleteMessage = useCallback(
    async (conversationId, messageKey, dbId) => {
      return await dispatch(
        deleteMessageThunk({ conversationId, messageKey, dbId })
      ).unwrap();
    },
    [dispatch]
  );

  const sendAgentPrompt = useCallback(
    async (prompt, conversationId, agent, options = {}) => {
      return await dispatch(
        sendAgentPromptThunk({
          prompt,
          conversationId,
          agent,
          slideCount: options.slideCount,
          pptStyle: options.pptStyle,
          file: options.file,
          imagePreviewUrl: options.imagePreviewUrl,
          usePdfRag: options.usePdfRag,
        })
      ).unwrap();
    },
    [dispatch]
  );

  const addMessage = useCallback(
    (conversationId, message) => {
      dispatch(addMessageAction({ conversationId, message }));
    },
    [dispatch]
  );

  const clearMessages = useCallback(
    (conversationId) => {
      dispatch(clearMessagesAction(conversationId));
    },
    [dispatch]
  );

  return {
    // State
    user,
    isAuthLoading,
    authError,
    theme,
    isSidebarCollapsed,
    mobileSidebarOpen,
    toast,
    confirmState,
    conversations,
    currentConversationId,
    activeAgent,
    pptSlideCount,
    pptStyle,
    pdfFilesByConversation,
    usePdfRagContext,
    rateLimitsByAgent,
    activeArtifact,
    messagesMap,
    isLoadingConversations,
    isLoadingMessages,
    isSending,
    chatError,

    // Auth Actions
    loginUser,
    loginWithGoogle,
    handleGoogleRedirect,
    logoutUser,
    refreshUser,
    getCurrentUser: () => authService.getCurrentUser(),

    // UI Actions
    toggleTheme,
    setTheme,
    toggleSidebarCollapse,
    setSidebarCollapsed,
    setMobileSidebarOpen,
    showToast,
    requestConfirm,

    // Chat & Agent Actions
    setActiveAgent,
    setPptSlideCount,
    setPptStyle,
    setUsePdfRagContext,
    clearAgentRateLimit,
    setActiveArtifact,
    closeArtifactPanel,
    setCurrentConversationId,
    fetchConversations,
    createNewConversation,
    renameConversation,
    deleteConversation,
    fetchMessages,
    deleteMessage,
    sendAgentPrompt,
    addMessage,
    clearMessages,

    dispatch,
  };
};

export default useAppStore;
