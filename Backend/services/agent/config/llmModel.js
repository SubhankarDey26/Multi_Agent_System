import dotenv from "dotenv"
import { ChatGroq } from "@langchain/groq"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai"

dotenv.config()

const groq = new ChatGroq({
    model: "openai/gpt-oss-120b",
    apiKey:process.env.GROQ_API_KEY,
    temperature: 0
    // other params...
})



const gemini = new ChatGoogleGenerativeAI({
    model: "gemini-3.5-flash-lite",
    apiKey:process.env.GOOGLE_API_KEY,
    temperature: 0
    // other params...
})


export const getModel=async(agent)=>{

    switch (agent) {
        case "chat":
            return groq
        case "search":
            return groq
        case "coding":
            return gemini
        default:
            return groq;
    }
}