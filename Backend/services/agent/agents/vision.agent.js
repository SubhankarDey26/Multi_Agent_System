import {getModel} from "../config/llmModel.js"
import axios from "axios"
import {uploadToS3} from "../utils/uploadToS3.js"
import  {getFromS3} from "../utils/getFromS3.js"

export const visionAgent=async(state)=>{
   try{
     const llm=await getModel("image")
    const res=await llm.invoke(`
        You are an Elite AI Image prompt engineer.
        conver the user request into a highly detailed image genration prompt.

        Requirements:
        ->Cinematics
        ->Professional composition
        ->Ultra Realistic
        ->High Detail
        ->Beautiful Color Palette
        ->Sharp Focus
        ->8k Quality
        ->Photorealistic
        ->Depth of Field
        ->Professional Photography
        ->Stunnings visuals

        Return Only the image Prompt

        User Requests:
        ${state.prompt}
        `)
        const prompt=res.content.trim()
        const imageUrl=`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}`


        const imageRes=await axios.get(imageUrl,{responseType:"arraybuffer"})

        const buffer=Buffer.from(imageRes.data)
        const filename=`${Date.now()}.png`
        await uploadToS3(filename,buffer,"image/png")
        const downloadUrl=await getFromS3(filename,24*60*60)

        return {
            ...state,
            aiResponse:`Image Generated Successfully\n\n![Generated Image](${downloadUrl})\n\n[Download Image](${downloadUrl})\n\nLink Expires in 1 day`
        }
   }
   catch(error)
   {
    console.error("Vision agent error:", error)
    return {
            ...state,
            aiResponse:"Failed to Generate Image"
        }
   }

}