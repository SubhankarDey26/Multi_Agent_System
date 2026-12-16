import dotenv from "dotenv"
import { ChatGroq } from "@langchain/groq"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
import { ChatOpenRouter } from "@langchain/openrouter";

dotenv.config()

const groq = new ChatGroq({
    model: "openai/gpt-oss-120b",
    apiKey:process.env.GROQ_API_KEY,
    temperature: 0,
    maxTokens: 8192,
})



const gemini = new ChatGoogleGenerativeAI({
    model: "gemini-3.5-flash-lite",
    apiKey:process.env.GOOGLE_API_KEY,
    temperature: 0
    // other params...
})



const openRouter = process.env.OPENROUTER_API_KEY
  ? new ChatOpenRouter({
      model: "deepseek/deepseek-chat",
      apiKey: process.env.OPENROUTER_API_KEY,
      temperature: 0,
      maxTokens: 8192,
    })
  : null;


export const getModel=async(agent)=>{

    switch (String(agent || "").toLowerCase()) {
        case "chat":
            return groq
        case "search":
            return groq
        case "pdf":
            return gemini
        case "pdfrag":
            return groq
        case "ppt":
            return gemini
        case "imageanalyzer":
            return gemini
        case "coding":
            if (!openRouter) {
                console.warn("OPENROUTER_API_KEY not set — falling back coding agent to Groq");
                return groq;
            }
            return openRouter
        default:
            return groq;
    }
}