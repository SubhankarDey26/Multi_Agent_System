import api from '../../utils/axios.js';

/**
 * Agent Service client backed by Gateway /api/agent/* endpoints.
 */
export const agentService = {
  /**
   * Send a user prompt to the LangGraph multi-agent router (/api/agent/chat).
   * When agent === 'auto', backend router decides; otherwise passes the chosen agent.
   * Returns the AI response text.
   */
  async sendPrompt(prompt, conversationId, agent = 'auto') {
    const response = await api.post(
      '/api/agent/chat',
      {
        prompt,
        conversationId,
        agent,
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
