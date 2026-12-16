import express from "express"
import { createConversations, deleteConversation, deleteMessage, getConversations, getMessage, saveMessage, UpdateConversations } from "../controllers/chat.controller.js"
const router =express.Router()


router.get("/create-conversation",createConversations)
router.get("/get-conversation",getConversations)
router.post("/update-conversation",UpdateConversations)
router.post("/save-message",saveMessage)
router.get("/get-messages/:conversationId",getMessage)
router.delete("/delete-conversation/:conversationId",deleteConversation)
router.delete("/delete-message/:messageId",deleteMessage)


export default router
