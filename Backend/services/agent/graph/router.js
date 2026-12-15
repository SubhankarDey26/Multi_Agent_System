import { getModel } from "../config/llmModel.js";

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

export const router = async (state) => {
  const requested = typeof state.agent === "string" ? state.agent.trim().toLowerCase() : "auto";
  const mappedRequested = AGENT_CANONICAL_MAP[requested] || requested;

  // Bypass LLM routing when the user explicitly selected an agent
  if (requested && requested !== "auto" && VALID_AGENTS.has(requested)) {
    return {
      ...state,
      agent: mappedRequested,
    };
  }

  const mime = String(state.file?.mimetype || state.file?.mimeType || "").toLowerCase();

  if (mime === "application/pdf") {
    return {
      ...state,
      agent: "pdfRag",
    };
  }

  if (mime.startsWith("image/")) {
    return {
      ...state,
      agent: "ImageAnalyzer",
    };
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
  return {
    ...state,
    agent: VALID_AGENTS.has(normalized) ? normalized : "chat",
  };
};
