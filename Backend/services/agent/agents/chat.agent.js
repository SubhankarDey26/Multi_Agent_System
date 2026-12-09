import { getModel } from "../config/llmModel.js"

export const chatAgent=async(state)=>{
    const llm=await getModel("chat")
    const systemPrompt=`
    You are CortexAI, an intelligent AI assistant.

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
    ->Never generate large walls of text .`
    const response=await llm.invoke([
        {
            role:"system",
            content:systemPrompt
        },
        {
            role:"user",
            content:state.prompt
        }
    ])

    return {
        ...state,
        aiResponse:response.content
    }
}