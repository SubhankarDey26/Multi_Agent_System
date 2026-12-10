import { getModel } from "../config/llmModel.js";

/**
 * Extracts project files cleanly from LLM output.
 * Supports <file name="...">...</file> tags (primary), JSON { Files/files }, and fenced code blocks.
 */
function parseProjectFiles(rawOutput) {
  const text = String(rawOutput || "").trim();
  if (!text) return [];

  // 1. Primary: <file name="...">...</file> blocks (no JSON escaping required)
  const tagFiles = [];
  const fileTagRegex = /<file\s+name=["']([^"']+)["']\s*>([\s\S]*?)<\/file>/gi;
  let match;
  while ((match = fileTagRegex.exec(text)) !== null) {
    const name = match[1].trim();
    const content = match[2].replace(/^\r?\n/, "").replace(/\r?\n$/, "");
    if (name && content) {
      tagFiles.push({ name, content });
    }
  }
  if (tagFiles.length > 0) {
    return tagFiles;
  }

  // 2. Fallback: JSON payload { Files: [...] } or { files: [...] }
  try {
    const cleaned = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      const arr = Array.isArray(parsed?.Files)
        ? parsed.Files
        : Array.isArray(parsed?.files)
        ? parsed.files
        : [];
      if (arr.length > 0) {
        return arr.filter((f) => f?.name && typeof f?.content === "string");
      }
    }
  } catch {
    // Continue to fenced-block fallback
  }

  // 3. Fallback: fenced code blocks (```html, ```css, ```js)
  const fenceFiles = [];
  const fenceRegex = /```(html|css|javascript|js|jsx|ts|tsx)\s*\r?\n([\s\S]*?)```/gi;
  const defaultNames = {
    html: "index.html",
    css: "style.css",
    javascript: "script.js",
    js: "script.js",
    jsx: "App.jsx",
    ts: "index.ts",
    tsx: "App.tsx",
  };
  let fenceMatch;
  while ((fenceMatch = fenceRegex.exec(text)) !== null) {
    const lang = fenceMatch[1].toLowerCase();
    const content = fenceMatch[2].trim();
    const name = defaultNames[lang] || `file.${lang}`;
    if (content && !fenceFiles.some((f) => f.name === name)) {
      fenceFiles.push({ name, content });
    }
  }
  return fenceFiles;
}

export const codingAgent = async (state) => {
  const intentLLM = await getModel("intent");
  const llm = await getModel("coding");

  const intentRes = await intentLLM.invoke(`
    You are Intent Classifier.
    Return only one of these values:
    CODE_GENERATION
    CODE_REVIEW
    CODE_EXPLANATION
    DEBUGGING
    OPTIMIZATION
    CONVERSION
    DOCUMENTATION

    User Request:
    ${state.prompt}
  `);

  const intent = String(intentRes?.content || "").trim().toUpperCase();

  if (intent === "CODE_GENERATION") {
    const prompt = `
      You are CortexAI Coding Agent.

      Generate the requested project cleanly and completely.

      Default Stack:
      - HTML
      - CSS
      - JavaScript
      Use React / Next.js / Vue only if explicitly requested.

      UI & Code Rules:
      - Responsive layout
      - Modern UI with CSS Variables, Flexbox/Grid, smooth transitions, hover effects, and clean spacing
      - Single Page unless user asks otherwise
      - Keep code clean, complete, and concise

      Output Format (STRICT):
      Wrap each file in <file name="filename">...</file> tags with NO markdown fences and NO extra explanation outside the tags.

      Example:
      <file name="index.html">
      <!DOCTYPE html>
      ...
      </file>
      <file name="style.css">
      ...
      </file>
      <file name="script.js">
      ...
      </file>

      User Request:
      ${state.prompt}
    `;

    const response = await llm.invoke(prompt);
    const files = parseProjectFiles(response?.content);

    if (files.length === 0) {
      return {
        ...state,
        aiResponse: String(response?.content || "Could not parse generated project files."),
        artifacts: [],
      };
    }

    return {
      ...state,
      aiResponse: "Code Generated Successfully",
      artifacts: [
        {
          id: Date.now(),
          type: "Project",
          files,
        },
      ],
    };
  }

  const res = await llm.invoke(`
    The user's request is:
    ${intent}
    Return Markdown only.
    Never generate project files.
    Use headings like:
    # Overview
    ## Explanation
    ## Problems
    ## Improvements
    ## Best Practices
    ## Optimized Code if needed

    ${state.prompt}
  `);

  const data = res?.content ?? "";
  return {
    ...state,
    aiResponse: data,
    artifacts: [],
  };
};
