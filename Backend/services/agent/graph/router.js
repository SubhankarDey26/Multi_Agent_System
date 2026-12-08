import { getModel } from "../config/llmModel.js";

export const router = async (state) => {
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
  return {
    ...state,
    agent:response.content.trim().toLowerCase(),
  };
};
