import { SearchTool } from "../config/tavily.js"

export const searchAgent=async(state)=>{
 try{
    const results=await SearchTool.invoke({
        query:state.prompt
    })
    return {
        ...state,
        searchResults:results,
        images:Array.isArray(results?.images)?results.images:[]
    }
 }  
 catch(error)
 {
   console.error("Search agent error:", error)
   return{
    ...state,
    searchResults:null,
    images:[]
   }
 } 
}