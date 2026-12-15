import api from '../../utils/axios.js';

/**
 * Agent Service client backed by Gateway /api/agent/* endpoints.
 */
export const agentService = {
  /**
   * Send a user prompt to the LangGraph multi-agent router (/api/agent/chat).
   * When agent === 'auto', backend router decides; otherwise passes the chosen agent.
   * Returns { answer, images, artifacts }.
   */
  async sendPrompt(prompt, conversationId, agent = 'auto', options = {}) {
    const payload = {
      prompt,
      conversationId,
      agent,
    };
    if (options?.slideCount) {
      payload.slideCount = options.slideCount;
    }
    if (options?.pptStyle) {
      payload.pptStyle = options.pptStyle;
    }

    const response = await api.post('/api/agent/chat', payload, {
      timeout: 90000,
    });

    const data = response.data;
    if (typeof data === 'string') {
      return { answer: data, images: [], artifacts: [] };
    }
    if (data && typeof data === 'object') {
      const answer =
        data.answer ??
        data.aiResponse ??
        data.response ??
        data.message ??
        '';
      const images = Array.isArray(data.images) ? data.images : [];
      const rawArtifacts = Array.isArray(data.artifacts) ? data.artifacts : [];
      const artifacts = rawArtifacts.map((art) => ({
        ...art,
        files: Array.isArray(art?.files)
          ? art.files
          : Array.isArray(art?.Files)
          ? art.Files
          : [],
      }));
      return { answer, images, artifacts };
    }
    return { answer: '', images: [], artifacts: [] };
  },
};

export default agentService;
