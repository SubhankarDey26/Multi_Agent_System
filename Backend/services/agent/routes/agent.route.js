import express from "express"
import { agent, clearConversationMemory } from "../controllers/agent.controller.js"
import multer from "../config/multer.js"
const router=express.Router()


router.post("/chat",multer.single("file"),agent)
router.delete("/memory/:conversationId",clearConversationMemory)


export default router