import axios from "axios"
import {graph} from "../graph/graph.js"
import { addMessage } from "../config/memory.js"

export const agent=async (req,res)=>{
    try{
        const {prompt, conversationId, agent: requestedAgent, slideCount, pptStyle}=req.body
        const selectedAgent = typeof requestedAgent === "string" ? requestedAgent.trim().toLowerCase() : "auto"
        const normalizedSlideCount = slideCount !== undefined ? Math.min(6, Math.max(1, Number(slideCount) || 5)) : 5
        const normalizedPptStyle = typeof pptStyle === "string" && pptStyle.trim() ? pptStyle.trim().toLowerCase() : "professional"

        await axios.post(`${process.env.CHAT_SERVICE}/save-message`,
            {
                conversationId,
                role:"user",
                content:prompt

            })
            const result=await graph.invoke({
                prompt,
                conversationId,
                agent: selectedAgent,
                slideCount: normalizedSlideCount,
                pptStyle: normalizedPptStyle
            })
            const response = result.aiResponse ?? ""
            await addMessage(conversationId,"user",prompt)
            await addMessage(conversationId,"assistant",response)
              await axios.post(`${process.env.CHAT_SERVICE}/save-message`,
            {
                conversationId,
                role:"assistant",
                content:result.aiResponse,
                images:result?.images,
                artifacts:result?.artifacts

            })
            return res.status(200).json({
                answer:result?.aiResponse,
                images:result?.images,
                artifacts:result?.artifacts
            })
    }
    catch(error)
    {
        return res.status(500).json({
            message:`Agent Error ${error}`
        })
    }
}