import axios from "axios"
import {graph} from "../graph/graph.js"
import { addMessage } from "../config/memory.js"

export const agent=async (req,res)=>{
    try{
        const {prompt, conversationId, agent: requestedAgent}=req.body
        const selectedAgent = typeof requestedAgent === "string" ? requestedAgent.trim().toLowerCase() : "auto"

        await axios.post(`${process.env.CHAT_SERVICE}/save-message`,
            {
                conversationId,
                role:"user",
                content:prompt

            })
            const result=await graph.invoke({
                prompt,
                conversationId,
                agent: selectedAgent
            })
            const response = result.aiResponse ?? ""
            await addMessage(conversationId,"user",prompt)
            await addMessage(conversationId,"assistant",response)
              await axios.post(`${process.env.CHAT_SERVICE}/save-message`,
            {
                conversationId,
                role:"assistant",
                content:response

            })
            return res.status(200).json(response)
    }
    catch(error)
    {
        return res.status(500).json({
            message:`Agent Error ${error}`
        })
    }
}