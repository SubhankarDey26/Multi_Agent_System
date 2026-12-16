import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { MilvusClient, DataType } from "@zilliz/milvus2-sdk-node";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AGENT_ENV_PATH = path.resolve(__dirname, "../.env");

function refreshEnv() {
  dotenv.config({ path: AGENT_ENV_PATH, override: true });
}

refreshEnv();

const COLLECTION_NAME = process.env.ZILLIZ_COLLECTION || "cortex_pdf_rag";

let cachedClient = null;
let cachedEmbeddings = null;

export function isZillizConfigured() {
  if (!process.env.ZILLIZ_URI || !process.env.ZILLIZ_URI.trim()) {
    refreshEnv();
  }
  return Boolean(process.env.ZILLIZ_URI && process.env.ZILLIZ_URI.trim());
}

export function getZillizClient() {
  if (cachedClient) return cachedClient;

  const address = process.env.ZILLIZ_URI?.trim();
  if (!address) {
    throw new Error(
      "ZILLIZ_URI is not set in Backend/services/agent/.env. Please add your Zilliz Cloud Public Endpoint URL."
    );
  }

  const token = process.env.ZILLIZ_TOKEN?.trim();
  const username = process.env.ZILLIZ_USER?.trim();
  const password = process.env.ZILLIZ_PASSWORD;

  const config = {
    address,
    ssl: address.startsWith("https://"),
    ...(token ? { token } : { username, password }),
  };

  cachedClient = new MilvusClient(config);
  return cachedClient;
}

export function getEmbeddings() {
  if (cachedEmbeddings) return cachedEmbeddings;

  cachedEmbeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GOOGLE_API_KEY,
    model: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
  });
  return cachedEmbeddings;
}

async function ensureCollection(client, dim) {
  const existsRes = await client.hasCollection({
    collection_name: COLLECTION_NAME,
  });

  if (!existsRes?.value) {
    await client.createCollection({
      collection_name: COLLECTION_NAME,
      fields: [
        {
          name: "id",
          data_type: DataType.Int64,
          is_primary_key: true,
          autoID: true,
        },
        {
          name: "conversationId",
          data_type: DataType.VarChar,
          max_length: 128,
        },
        {
          name: "filename",
          data_type: DataType.VarChar,
          max_length: 256,
        },
        {
          name: "chunkIndex",
          data_type: DataType.Int64,
        },
        {
          name: "text",
          data_type: DataType.VarChar,
          max_length: 8192,
        },
        {
          name: "vector",
          data_type: DataType.FloatVector,
          dim,
        },
      ],
    });

    await client.createIndex({
      collection_name: COLLECTION_NAME,
      field_name: "vector",
      index_type: "AUTOINDEX",
      metric_type: "COSINE",
    });
  }

  await client.loadCollectionSync({
    collection_name: COLLECTION_NAME,
  });
}

function sanitizeFilterValue(val) {
  return String(val || "").replace(/["\\]/g, "");
}

export async function upsertPdfChunks({ conversationId, filename, chunks, vectors }) {
  if (!Array.isArray(chunks) || chunks.length === 0 || !Array.isArray(vectors) || vectors.length === 0) {
    return 0;
  }

  const client = getZillizClient();
  const dim = vectors[0].length;
  await ensureCollection(client, dim);

  const safeConvId = sanitizeFilterValue(conversationId || "default");
  const safeFilename = String(filename || "document.pdf").slice(0, 250);

  const rows = chunks.map((text, idx) => ({
    conversationId: safeConvId,
    filename: safeFilename,
    chunkIndex: idx,
    text: String(text || "").slice(0, 8000),
    vector: vectors[idx],
  }));

  await client.insert({
    collection_name: COLLECTION_NAME,
    data: rows,
  });

  await client.flushSync({
    collection_names: [COLLECTION_NAME],
  });

  return rows.length;
}

export async function searchPdfChunks({ conversationId, queryVector, topK = 5 }) {
  const client = getZillizClient();
  const existsRes = await client.hasCollection({
    collection_name: COLLECTION_NAME,
  });

  if (!existsRes?.value) {
    return [];
  }

  await client.loadCollectionSync({
    collection_name: COLLECTION_NAME,
  });

  const safeConvId = sanitizeFilterValue(conversationId || "default");
  const searchRes = await client.search({
    collection_name: COLLECTION_NAME,
    vector: queryVector,
    filter: `conversationId == "${safeConvId}"`,
    limit: topK,
    output_fields: ["text", "filename", "chunkIndex"],
    metric_type: "COSINE",
  });

  const hits = Array.isArray(searchRes?.results) ? searchRes.results : [];
  return hits.map((hit) => ({
    text: hit.text || "",
    filename: hit.filename || "document.pdf",
    chunkIndex: hit.chunkIndex ?? 0,
    score: hit.score ?? 0,
  }));
}
