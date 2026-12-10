import { getModel } from "../config/llmModel.js"

export const codingAgent=async(state)=>{
    const intentLLM=await getModel("intent")
    const llm=await getModel("coding")
    const intentRes=await intentLLM.invoke(`
        You are Intent Classifier .
        Return only one of this values 
        CODE_GENERATION
        CODE_REVIEW
        CODE_EXPLANATION
        DEBUGGING
        OPTIMIZATION
        CONVERSION
        DOCUMENTATION
        
        User Request:
        ${state.prompt}
        `)
        const intent=String(intentRes?.content || "").trim().toUpperCase()
        if(intent==="CODE_GENERATION")
        {
            const prompt=`
            You aare cortexAI coding Agent.

            Generate the Requested Project.

            Default Stack:
            ->HTML
            ->CSS
            ->JavaScript

            use React /Next.js /Vue only if explicitly requested .

            Rules:
            ->Responsive
            ->Modern UI
            -> CSS Variables
            ->Flexbox/Grid
            ->Smooth Scroll
            ->Hover Effect
            ->Beautifull Spacing
            ->Single Page unless user asks otherwise.

            Return Only Valid JSON.

            Schema:
            {
                "Files":[
                {
                    "name":"index.html",
                    "content":"..."
                },
                {
                    "name":"style.css",
                    "content":"..."
                },
                {
                    "name":"script.js",
                    "content":"..."
                }
                ]
            }

            Rules:
            ->Output Must start with {
            ->Output must end with }
            ->No Markdown
            ->No explanation
            ->No extra text
            ->No \`\`\`
            ->Never mention Intent

            User Requests:
            ${state.prompt}   
            `
            const response =await llm.invoke(prompt)
            const rawJson=String(response?.content || "")
                .trim()
                .replace(/^```(?:json)?\s*/i,"")
                .replace(/\s*```$/,"")
            const parsed=JSON.parse(rawJson)
            const files=Array.isArray(parsed?.Files)
                ? parsed.Files
                : Array.isArray(parsed?.files)
                ? parsed.files
                : []
            return {
                ...state,
                aiResponse:"Code Generated Successfully",
                artifacts:[
                    {
                        id:Date.now(),
                        type:"Project",
                        files
                    }
                ]
            }

        }

        const res=await llm.invoke(`
            The user's request is :
            ${intent}
            Return Markdown only 
            Never generate project files
            use Heading like
            # Overview
            ## Explanation
            ## Problems
            ## Improvements
            ## Best Practices
            ## Optimized Code if needed 

            ${state.prompt}
            `)
            const data=res.content 
            return{
                ...state,
                aiResponse:data,
                artifacts:[]
            }
}