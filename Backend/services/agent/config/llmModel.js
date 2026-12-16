import dotenv from "dotenv"
import { ChatGroq } from "@langchain/groq"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
import { ChatOpenRouter } from "@langchain/openrouter";

dotenv.config()

let cachedGroq = null;
let cachedGemini = null;
let cachedOpenRouter = null;

function getGroq() {
  if (!cachedGroq) {
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not set in environment variables");
    }
    cachedGroq = new ChatGroq({
      model: "openai/gpt-oss-120b",
      apiKey: process.env.GROQ_API_KEY,
      temperature: 0,
      maxTokens: 8192,
    });
  }
  return cachedGroq;
}

function getGemini() {
  if (!cachedGemini) {
    if (!process.env.GOOGLE_API_KEY) {
      throw new Error("GOOGLE_API_KEY is not set in environment variables");
    }
    cachedGemini = new ChatGoogleGenerativeAI({
      model: "gemini-3.5-flash-lite",
      apiKey: process.env.GOOGLE_API_KEY,
      temperature: 0,
    });
  }
  return cachedGemini;
}

function getOpenRouter() {
  if (!cachedOpenRouter && process.env.OPENROUTER_API_KEY) {
    cachedOpenRouter = new ChatOpenRouter({
      model: "deepseek/deepseek-chat",
      apiKey: process.env.OPENROUTER_API_KEY,
      temperature: 0,
      maxTokens: 8192,
    });
  }
  return cachedOpenRouter;
}

export const getModel = async (agent) => {
  switch (String(agent || "").toLowerCase()) {
    case "chat":
      return getGroq();
    case "search":
      return getGroq();
    case "pdf":
      return getGemini();
    case "pdfrag":
      return getGroq();
    case "ppt":
      return getGemini();
    case "imageanalyzer":
      return getGemini();
    case "coding": {
      const openRouter = getOpenRouter();
      if (!openRouter) {
        console.warn("OPENROUTER_API_KEY not set — falling back coding agent to Groq");
        return getGroq();
      }
      return openRouter;
    }
    default:
      return getGroq();
  }
};