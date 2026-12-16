import { getModel } from "../config/llmModel.js";
import { checkAgentLimit } from "../config/agentLimit.js";

const VALID_AGENTS = new Set([
  "chat",
  "search",
  "coding",
  "pdf",
  "ppt",
  "vision",
  "pdfrag",
  "imageanalyzer",
]);

const AGENT_CANONICAL_MAP = {
  image: "vision",
  pdfrag: "pdfRag",
  imageanalyzer: "ImageAnalyzer",
};

const applyAgentLimit = async (state, agent) => {
  const result = await checkAgentLimit(state.userId, agent.toLowerCase());
  if (!result.allowed) {
    const error = new Error(`Rate limit exceeded for ${agent}`);
    error.statusCode = 429;
    error.rateLimit = {
      agent,
      limit: result.limit,
      retryAfterSeconds: result.retryAfterSeconds,
    };
    throw error;
  }

  return {
    ...state,
    agent,
  };
};

export const router = async (state) => {
  const requested = typeof state.agent === "string" ? state.agent.trim().toLowerCase() : "auto";
  const mappedRequested = AGENT_CANONICAL_MAP[requested] || requested;

  // Bypass LLM routing when the user explicitly selected an agent
  if (requested && requested !== "auto" && VALID_AGENTS.has(requested)) {
    return applyAgentLimit(state, mappedRequested);
  }

  const mime = String(state.file?.mimetype || state.file?.mimeType || "").toLowerCase();

  if (mime === "application/pdf") {
    return applyAgentLimit(state, "pdfRag");
  }

  if (mime.startsWith("image/")) {
    return applyAgentLimit(state, "ImageAnalyzer");
  }

  const llm = await getModel("router");
  const prompt = `You are an agent router.
    Available Agents:
    -chat
    -search
    -coding
    -pdf
    -ppt
    -vision

    Rules:
    
    chat:
    ->General Conversation
    ->explanation
    ->learning
    ->Question
    
    search:
    ->current events
    ->latest information 
    ->news
    ->recent developments
    ->Internet lookups
    
    coding:
    ->generate code
    ->debug code
    ->build projects
    ->architecture
    ->API design
    
    pdf:
    ->Questions about generate pdfs or document context
    
    ppt:
    ->Questions about generate ppt or ppt context

    vision:
    ->Generate picture
    ->create picture
    
    return only one word:
    chat
    search
    coding
    ppt
    pdf
    vision
    
    User Query:
    ${state.prompt}
    `;
  const response = await llm.invoke(prompt);
  const rawAgent = String(response.content || "").trim().toLowerCase().replace(/[^a-z]/g, "");
  const normalized = rawAgent === "image" ? "vision" : rawAgent;
  return applyAgentLimit(state, VALID_AGENTS.has(normalized) ? normalized : "chat");
};
