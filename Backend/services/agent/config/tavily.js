import dotenv from "dotenv";
import { TavilySearch } from "@langchain/tavily";

dotenv.config();

let cachedTavily = null;

function getTavily() {
  if (!cachedTavily) {
    cachedTavily = new TavilySearch({
      maxResults: 5,
      topic: "general",
      includeImages: true,
    });
  }
  return cachedTavily;
}

export const SearchTool = {
  invoke: (input) => getTavily().invoke(input),
};