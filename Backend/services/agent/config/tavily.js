import dotenv from "dotenv";
import { TavilySearch } from "@langchain/tavily";

dotenv.config();

export const SearchTool=new TavilySearch({
    maxResults:5,
    topic:"general",
    includeImages:true
})