import api from '../../utils/axios.js';

/**
 * Agent Service client backed by Gateway /api/agent/* endpoints.
 */
export const agentService = {
  /**
   * Send a user prompt to the LangGraph multi-agent router (/api/agent/chat).
   * Backend automatically saves the user message and routes across agents.
   * Returns the AI response text.
   */
  async sendPrompt(prompt, conversationId) {
    const response = await api.post(
      '/api/agent/chat',
      {
        prompt,
        conversationId,
      },
      {
        timeout: 30000,
      }
    );

    const data = response.data;
    if (typeof data === 'string') {
      return data;
    }
    if (data && typeof data === 'object') {
      return data.aiResponse || data.response || data.message || JSON.stringify(data);
    }
    return '';
  },
};

export default agentService;
