import axios from "axios"
import {graph} from "../graph/graph.js"
import { addMessage, clearMemory } from "../config/memory.js"

const getChatServiceUrl = () => {
    const raw = String(process.env.CHAT_SERVICE || "").trim();
    if (!raw) return "";
    return raw.startsWith("http://") || raw.startsWith("https://") ? raw : `http://${raw}`;
};

const getInternalHeaders = (userId) => ({
    ...(userId ? { "x-user-id": String(userId) } : {}),
    ...(process.env.INTERNAL_API_KEY ? { "x-internal-key": process.env.INTERNAL_API_KEY } : {}),
});

export const agent=async (req,res)=>{
    try{
        const userId = req.get("x-user-id");
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const {prompt, conversationId, agent: requestedAgent, slideCount, pptStyle}=req.body
        const file=req.file
        const safePrompt = typeof prompt === "string" && prompt.trim()
            ? prompt.trim()
            : file
            ? `Uploaded file: ${file.originalname}`
            : ""
        const selectedAgent = typeof requestedAgent === "string" ? requestedAgent.trim().toLowerCase() : "auto"
        const normalizedSlideCount = slideCount !== undefined ? Math.min(6, Math.max(1, Number(slideCount) || 5)) : 5
        const normalizedPptStyle = typeof pptStyle === "string" && pptStyle.trim() ? pptStyle.trim().toLowerCase() : "professional"

            const result=await graph.invoke({
                prompt: safePrompt,
                userId,
                conversationId,
                agent: selectedAgent,
                slideCount: normalizedSlideCount,
                pptStyle: normalizedPptStyle,
                file
            })
            const response = result.aiResponse ?? ""
            const chatServiceUrl = getChatServiceUrl()
            const internalHeaders = getInternalHeaders(userId)
            const { data: savedUserMsg } = await axios.post(`${chatServiceUrl}/save-message`,
            {
                conversationId,
                role:"user",
                content:safePrompt
            }, { headers: internalHeaders })
            await addMessage(conversationId,"user",safePrompt)
            await addMessage(conversationId,"assistant",response)
            const { data: savedAssistantMsg } = await axios.post(`${chatServiceUrl}/save-message`,
            {
                conversationId,
                role:"assistant",
                content:result.aiResponse,
                images:result?.images,
                artifacts:result?.artifacts

            }, { headers: internalHeaders })
            return res.status(200).json({
                answer:result?.aiResponse,
                images:result?.images,
                artifacts:result?.artifacts,
                userMessageId: savedUserMsg?._id || null,
                assistantMessageId: savedAssistantMsg?._id || null
            })
    }
    catch(error)
    {
        if (error.statusCode === 429) {
            res.set("Retry-After", String(error.rateLimit.retryAfterSeconds));
            return res.status(429).json({
                message: "Agent rate limit exceeded",
                ...error.rateLimit,
            });
        }

        return res.status(500).json({
            message:`Agent Error ${error}`
        })
    }
}

export const clearConversationMemory = async (req, res) => {
    try {
        const userId = req.get("x-user-id");
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { conversationId } = req.params;
        await clearMemory(conversationId);
        return res.status(200).json({ message: "Conversation memory cleared", conversationId });
    } catch (error) {
        return res.status(500).json({ message: `Clear memory error ${error}` });
    }
};