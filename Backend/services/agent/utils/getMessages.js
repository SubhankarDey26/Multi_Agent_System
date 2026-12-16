import axios from "axios"

const getChatServiceUrl = () => {
    const raw = String(process.env.CHAT_SERVICE || "").trim();
    if (!raw) return "";
    return raw.startsWith("http://") || raw.startsWith("https://") ? raw : `http://${raw}`;
};

export const getMessages=async(conversationId)=>{
    try{
        const headers = process.env.INTERNAL_API_KEY
            ? { "x-internal-key": process.env.INTERNAL_API_KEY }
            : {};
        const {data}=await axios.get(`${getChatServiceUrl()}/get-messages/${conversationId}`, { headers })
        return Array.isArray(data) ? data : []
    }
    catch(error)
    {
        console.log(error)
        return []
    }
}