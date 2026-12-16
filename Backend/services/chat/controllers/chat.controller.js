import mongoose from "mongoose"
import Conversation from "../models/conversation.model.js"
import Message from "../models/message.model.js"



export  const createConversations=async(req,res)=>{
    try{
        const userId=req.headers["x-user-id"]
        const conversation=await Conversation.create({
            userId:userId
        })
        return res.status(200).json(conversation)
    
    }
    catch(error){
        return res.status(500).json({
            message:`create conversation error ${error}`
        })
    }
}


export  const getConversations=async(req,res)=>{
    try{
        const userId=req.headers["x-user-id"]
        const conversation=await Conversation.find({
            userId:userId
        }).sort({updatedAt:-1})
        return res.status(200).json(conversation)
    
    }
    catch(error){
        return res.status(500).json({
            message:`get conversation error ${error}`
        })
    }
}

export const UpdateConversations=async(req,res)=>{
    try{
        const userId=req.headers["x-user-id"]
        const {id,title}=req.body
        if(!mongoose.Types.ObjectId.isValid(id)){
            return res.status(400).json({ message:"Invalid conversation id" })
        }
        const existing=await Conversation.findById(id)
        if(!existing){
            return res.status(404).json({ message:"Conversation not found" })
        }
        if(existing.userId && userId && String(existing.userId)!==String(userId)){
            return res.status(403).json({ message:"Forbidden" })
        }
        existing.title=title
        await existing.save()
        return res.status(200).json(existing)
    }
    catch(error){
        return res.status(500).json({
            message:`update conversation error ${error}`
        })
    }
}



export const saveMessage=async(req,res)=>{
    try{
        const userId=req.headers["x-user-id"]
        const {conversationId,role,content,images,artifacts}=req.body
        if(!mongoose.Types.ObjectId.isValid(conversationId)){
            return res.status(400).json({ message:"Invalid conversationId" })
        }
        if(userId){
            const conv=await Conversation.findById(conversationId)
            if(!conv){
                return res.status(404).json({ message:"Conversation not found" })
            }
            if(conv.userId && String(conv.userId)!==String(userId)){
                return res.status(403).json({ message:"Forbidden" })
            }
        }
        const message=await Message.create({
            conversationId,
            content,
            role,
            images,
            artifacts
        })
        return res.status(200).json(message)

    }
    catch(error)
    {
        return res.status(500).json({
            message:`save message error ${error}`
        })
    }
}

export const getMessage=async(req,res)=>{
    try{
        const userId=req.headers["x-user-id"]
        const {conversationId}=req.params
        if(!mongoose.Types.ObjectId.isValid(conversationId)){
            return res.status(400).json({ message:"Invalid conversationId" })
        }
        if(userId){
            const conv=await Conversation.findById(conversationId)
            if(!conv){
                return res.status(404).json({ message:"Conversation not found" })
            }
            if(conv.userId && String(conv.userId)!==String(userId)){
                return res.status(403).json({ message:"Forbidden" })
            }
        }
        const message=await Message.find({
            conversationId
        }).sort({createdAt:1})
        return res.status(200).json(message)

    }
    catch(error)
    {
        return res.status(500).json({
            message:`get message error ${error}`
        })
    }
}

export const deleteConversation=async(req,res)=>{
    try{
        const userId=req.headers["x-user-id"]
        const {conversationId}=req.params

        if(!mongoose.Types.ObjectId.isValid(conversationId)){
            return res.status(400).json({
                message:"Invalid conversationId"
            })
        }

        const conversation=await Conversation.findById(conversationId)
        if(!conversation){
            return res.status(404).json({
                message:"Conversation not found"
            })
        }

        if(conversation.userId && userId && String(conversation.userId)!==String(userId)){
            return res.status(403).json({
                message:"Forbidden: You cannot delete this conversation"
            })
        }

        const deletedMessages=await Message.deleteMany({conversationId})
        await Conversation.findByIdAndDelete(conversationId)

        return res.status(200).json({
            message:"Conversation and messages deleted successfully",
            conversationId,
            deletedMessagesCount:deletedMessages.deletedCount ?? 0
        })
    }
    catch(error)
    {
        return res.status(500).json({
            message:`delete conversation error ${error}`
        })
    }
}

export const deleteMessage=async(req,res)=>{
    try{
        const userId=req.headers["x-user-id"]
        const {messageId}=req.params

        if(!mongoose.Types.ObjectId.isValid(messageId)){
            return res.status(400).json({
                message:"Invalid messageId"
            })
        }

        const msg=await Message.findById(messageId)
        if(!msg){
            return res.status(404).json({
                message:"Message not found"
            })
        }

        if(msg.conversationId){
            const conversation=await Conversation.findById(msg.conversationId)
            if(conversation?.userId && userId && String(conversation.userId)!==String(userId)){
                return res.status(403).json({
                    message:"Forbidden: You cannot delete this message"
                })
            }
        }

        await Message.findByIdAndDelete(messageId)

        return res.status(200).json({
            message:"Message deleted successfully",
            messageId,
            conversationId:msg.conversationId
        })
    }
    catch(error)
    {
        return res.status(500).json({
            message:`delete message error ${error}`
        })
    }
}