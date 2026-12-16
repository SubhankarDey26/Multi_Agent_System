import api from '../../utils/axios.js';

/**
 * Agent Service client backed by Gateway /api/agent/* endpoints.
 */
export const agentService = {
  /**
   * Send a user prompt (and optional uploaded image or PDF File) to /api/agent/chat.
   * - Image in 'auto' -> backend auto-routes to ImageAnalyzer; in 'vision' -> targets ImageAnalyzer
   * - PDF in 'auto' -> backend auto-routes to pdfRag; in 'pdf' -> targets pdfRag
   * - Follow-up question with usePdfRag -> targets pdfRag
   * Returns { answer, images, artifacts }.
   */
  async sendPrompt(prompt, conversationId, agent = 'auto', options = {}) {
    let response;

    if (options?.file) {
      const formData = new FormData();
      formData.append('file', options.file);
      formData.append('prompt', prompt || '');
      formData.append('conversationId', conversationId);

      const isPdfFile =
        options.file.type === 'application/pdf' ||
        String(options.file.name || '').toLowerCase().endsWith('.pdf');

      let targetAgent = agent;
      if (isPdfFile && agent === 'pdf') {
        targetAgent = 'pdfRag';
      } else if (!isPdfFile && agent === 'vision') {
        targetAgent = 'ImageAnalyzer';
      }

      formData.append('agent', targetAgent);

      response = await api.post('/api/agent/chat', formData, {
        timeout: 90000,
      });
    } else {
      const targetAgent = options?.usePdfRag ? 'pdfRag' : agent;
      const payload = {
        prompt,
        conversationId,
        agent: targetAgent,
      };
      if (options?.slideCount) {
        payload.slideCount = options.slideCount;
      }
      if (options?.pptStyle) {
        payload.pptStyle = options.pptStyle;
      }

      response = await api.post('/api/agent/chat', payload, {
        timeout: 90000,
      });
    }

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
      return {
        answer,
        images,
        artifacts,
        userMessageId: data.userMessageId || null,
        assistantMessageId: data.assistantMessageId || null,
      };
    }
    return {
      answer: '',
      images: [],
      artifacts: [],
      userMessageId: null,
      assistantMessageId: null,
    };
  },

  /**
   * Clear cached conversation memory in Redis when a thread or message is deleted.
   * Backend: DELETE /api/agent/memory/:conversationId
   */
  async clearMemory(conversationId) {
    if (!conversationId) return;
    await api.delete(`/api/agent/memory/${conversationId}`);
  },
};

export default agentService;
