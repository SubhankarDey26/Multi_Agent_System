import fs from "fs/promises";
import { PDFParse } from "pdf-parse";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { getModel } from "../config/llmModel.js";
import { getMemory } from "../config/memory.js";
import {
  getEmbeddings,
  isZillizConfigured,
  searchPdfChunks,
  upsertPdfChunks,
} from "../config/vectorDb.js";

async function extractPdfText(file) {
  const buffer = file.buffer ? file.buffer : await fs.readFile(file.path);
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return String(result?.text || "").trim();
  } finally {
    await parser.destroy().catch(() => {});
  }
}

export const pdfRag = async (state) => {
  const file = state?.file;
  const conversationId = state?.conversationId || "default";

  try {
    if (!isZillizConfigured()) {
      return {
        ...state,
        aiResponse:
          "Zilliz Public Endpoint (`ZILLIZ_URI`) is not configured yet in `Backend/services/agent/.env`. Once your Zilliz cluster finishes initializing, add your Public Endpoint URL to `ZILLIZ_URI` and restart the Agent Service.",
        artifacts: [],
      };
    }

    const embeddings = getEmbeddings();

    // 1. Ingest PDF if a file was uploaded in this request
    if (file && (file.path || file.buffer)) {
      const pdfText = await extractPdfText(file);

      if (!pdfText) {
        return {
          ...state,
          aiResponse:
            "Could not extract readable text from the uploaded PDF (it may be scanned or image-only).",
          artifacts: [],
        };
      }

      const splitter = new RecursiveCharacterTextSplitter({
        chunkSize: 1000,
        chunkOverlap: 200,
      });

      const chunks = await splitter.splitText(pdfText);
      if (chunks.length === 0) {
        return {
          ...state,
          aiResponse: "The uploaded PDF appears to contain no extractable text.",
          artifacts: [],
        };
      }

      const vectors = await embeddings.embedDocuments(chunks);
      await upsertPdfChunks({
        conversationId,
        filename: file.originalname || "document.pdf",
        chunks,
        vectors,
      });
    }

    // 2. Embed user prompt & retrieve top relevant chunks from Zilliz
    const userQuery =
      typeof state.prompt === "string" && state.prompt.trim()
        ? state.prompt.trim()
        : "Summarize this PDF document and list the key points.";

    const queryVector = await embeddings.embedQuery(userQuery);
    const matches = await searchPdfChunks({
      conversationId,
      queryVector,
      topK: 5,
    });

    if (matches.length === 0) {
      return {
        ...state,
        aiResponse:
          "No PDF context found for this conversation yet. Please upload a PDF document first so I can index and answer questions from it.",
        artifacts: [],
      };
    }

    // 3. Generate grounded RAG answer using retrieved chunks + chat memory
    const llm = await getModel("pdfRag");
    const history = await getMemory(conversationId).catch(() => []);
    const safeHistory = Array.isArray(history) ? history : [];

    const contextBlock = matches
      .map(
        (m, idx) =>
          `[Chunk ${idx + 1} | ${m.filename} #${m.chunkIndex + 1}]\n${m.text}`
      )
      .join("\n\n---\n\n");

    const systemPrompt = `You are CortexAI's PDF RAG Assistant.
Answer the user's question accurately using ONLY the retrieved PDF context below.

Retrieved PDF Context:
${contextBlock}

Rules:
- Ground your answer strictly in the retrieved PDF context.
- If the answer is not present in the retrieved PDF chunks, clearly state that the document does not mention it.
- Format detailed answers with clean Markdown (# / ## headings, bullet points, or tables where helpful).`;

    const messages = [new SystemMessage(systemPrompt)];

    safeHistory.slice(-6).forEach((msg) => {
      if (msg.role === "user") {
        messages.push(new HumanMessage(msg.content));
      } else if (msg.role === "assistant") {
        messages.push(new AIMessage(msg.content));
      }
    });

    const lastMsg = safeHistory[safeHistory.length - 1];
    if (!lastMsg || lastMsg.role !== "user" || lastMsg.content !== userQuery) {
      messages.push(new HumanMessage(userQuery));
    }

    const response = await llm.invoke(messages);

    return {
      ...state,
      aiResponse:
        typeof response?.content === "string"
          ? response.content
          : String(response?.content ?? ""),
      artifacts: [],
    };
  } catch (error) {
    console.error("pdfRag agent error:", error);
    return {
      ...state,
      aiResponse: `Failed to process PDF RAG request: ${error.message}`,
      artifacts: [],
    };
  } finally {
    if (file?.path) {
      await fs.unlink(file.path).catch(() => {});
    }
  }
};
