import api from '../../utils/axios.js';

/**
 * Chat Service client backed by Gateway /api/chat/* endpoints.
 */
export const chatService = {
  /**
   * Create a new conversation for the authenticated user.
   * Backend: GET /api/chat/create-conversation
   */
  async createConversation() {
    const response = await api.get('/api/chat/create-conversation');
    return response.data;
  },

  /**
   * Fetch all conversations for the authenticated user.
   * Backend: GET /api/chat/get-conversation
   */
  async getConversations() {
    const response = await api.get('/api/chat/get-conversation');
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * Update a conversation title.
   * Backend: POST /api/chat/update-conversation { id, title }
   */
  async updateConversation(id, title) {
    const response = await api.post('/api/chat/update-conversation', { id, title });
    return response.data;
  },

  /**
   * Persist a single message in a conversation.
   * Backend: POST /api/chat/save-message { conversationId, role, content }
   */
  async saveMessage(conversationId, role, content) {
    const response = await api.post('/api/chat/save-message', {
      conversationId,
      role,
      content,
    });
    return response.data;
  },

  /**
   * Fetch all messages belonging to a conversation.
   * Backend: GET /api/chat/get-messages/:conversationId
   */
  async getMessages(conversationId) {
    const response = await api.get(`/api/chat/get-messages/${conversationId}`);
    const list = Array.isArray(response.data) ? response.data : [];
    // Normalize chronological order (oldest -> newest) regardless of backend sort direction
    return [...list].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return ta - tb;
    });
  },

  /**
   * Delete a conversation thread and all of its messages.
   * Backend: DELETE /api/chat/delete-conversation/:conversationId
   */
  async deleteConversation(conversationId) {
    const response = await api.delete(`/api/chat/delete-conversation/${conversationId}`);
    return response.data;
  },

  /**
   * Delete a single message from a conversation thread.
   * Backend: DELETE /api/chat/delete-message/:messageId
   */
  async deleteMessage(messageId) {
    const response = await api.delete(`/api/chat/delete-message/${messageId}`);
    return response.data;
  },
};

export default chatService;
