import api from '../../utils/axios.js';

/**
 * Agent Service client backed by Gateway /api/agent/* endpoints.
 */
export const agentService = {
  /**
   * Send a user prompt to the LangGraph multi-agent router (/api/agent/chat).
   * When agent === 'auto', backend router decides; otherwise passes the chosen agent.
   * Returns { answer, images }.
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
      return { answer: data, images: [] };
    }
    if (data && typeof data === 'object') {
      const answer =
        data.answer ??
        data.aiResponse ??
        data.response ??
        data.message ??
        '';
      const images = Array.isArray(data.images) ? data.images : [];
      return { answer, images };
    }
    return { answer: '', images: [] };
  },
};

export default agentService;
