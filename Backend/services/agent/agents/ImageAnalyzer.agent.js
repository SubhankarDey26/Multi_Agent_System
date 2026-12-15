import fs from "fs/promises";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { getModel } from "../config/llmModel.js";

function extractTextContent(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("\n")
      .trim();
  }
  return String(content ?? "");
}

export const ImageAnalyzer = async (state) => {
  const file = state?.file;

  if (!file || (!file.path && !file.buffer)) {
    return {
      ...state,
      aiResponse: "Please upload an image so I can analyze it.",
      artifacts: [],
    };
  }

  try {
    const llm = await getModel("ImageAnalyzer");
    const buffer = file.buffer ? file.buffer : await fs.readFile(file.path);
    const mimeType = file.mimetype || file.mimeType || "image/png";
    const base64Data = buffer.toString("base64");

    const userPrompt =
      typeof state.prompt === "string" && state.prompt.trim()
        ? state.prompt.trim()
        : "Analyze this image in detail. Describe what is shown, extract any visible text, and highlight key insights.";

    const systemPrompt = `You are CortexAI's Vision & Image Analysis Agent.
Carefully inspect the uploaded image and respond accurately to the user's request.

Guidelines:
- Extract any text, code, error messages, UI elements, or data accurately if present.
- Format detailed explanations with clean Markdown (# / ## headings, bullet points, and fenced code blocks if code appears).
- Keep short or simple questions concise and direct.
- If the image is unclear or unreadable in any part, state that honestly without guessing.`;

    const response = await llm.invoke([
      new SystemMessage(systemPrompt),
      new HumanMessage({
        content: [
          { type: "text", text: userPrompt },
          {
            type: "image_url",
            image_url: {
              url: `data:${mimeType};base64,${base64Data}`,
            },
          },
        ],
      }),
    ]);

    const answer = extractTextContent(response?.content);

    return {
      ...state,
      aiResponse: answer || "Image analyzed, but no text response was returned.",
      artifacts: [],
    };
  } catch (error) {
    console.error("ImageAnalyzer agent error:", error);
    return {
      ...state,
      aiResponse: "Failed to analyze the uploaded image.",
      artifacts: [],
    };
  } finally {
    if (file?.path) {
      await fs.unlink(file.path).catch(() => {});
    }
  }
};
