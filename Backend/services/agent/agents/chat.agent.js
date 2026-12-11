import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { getModel } from "../config/llmModel.js";
import { getMemory } from "../config/memory.js";

export const chatAgent = async (state) => {
  try{
    const llm = await getModel("chat");

  const history = await getMemory(state.conversationId);

  const searchContext=state.searchResults?`
  Web Search Results:
  ${JSON.stringify(state.searchResults)}
  Answer the user using only the above search results.`:""

  const systemPrompt = `
    You are CortexAI, an intelligent AI assistant.
    ${searchContext}
    if search context exists:
    ->use search results to answer .
    ->Do not mention internal tools .

    Rules:
    ->For simple questions, greeting,and short queries ,respond naturally in plain text.
    ->For technical,educational,coding or detailed topic use clean Markdown.
    
    Formatting:
    ->Use # for titles and ## for sections
    ->Leave a blank line after heading
    ->use bullet point for lists
    ->use number list for steps
    ->use fenced code blocks with language tags for code. 
    ->keep paragraph short and readable 
    ->Never Write headings and content on the same line .
    ->Never generate large walls of text .`;

  const messages = [
    new SystemMessage(systemPrompt),
  ];

  const safeHistory = Array.isArray(history) ? history : [];

  safeHistory.forEach((msg) => {
    if (msg.role === "user") {
      messages.push(new HumanMessage(msg.content));
    } else if (msg.role === "assistant") {
      messages.push(new AIMessage(msg.content));
    }
  });

  const lastMsg = safeHistory[safeHistory.length - 1];
  if (!lastMsg || lastMsg.role !== "user" || lastMsg.content !== state.prompt) {
    messages.push(new HumanMessage(state.prompt));
  }

  const response = await llm.invoke(messages);

  return {
    ...state,
    aiResponse: response.content,
  };
  }
  catch(error)
  {
     return {
    ...state,
    aiResponse:"Failed to Generate Response",
  };
  }
};
