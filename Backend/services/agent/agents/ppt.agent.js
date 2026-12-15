import { getModel } from "../config/llmModel.js";
import { generatePpt, VALID_PPT_STYLES } from "../utils/generatePpt.js";
import { uploadToS3 } from "../utils/uploadToS3.js";
import { getFromS3 } from "../utils/getFromS3.js";

const PPTX_MIME =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

const parsePptData = (content) => {
  const text = String(content ?? "").trim();

  if (!text) {
    throw new Error("PPT model returned an empty response");
  }

  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  const jsonText =
    firstBrace !== -1 && lastBrace > firstBrace
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned;

  try {
    return JSON.parse(jsonText);
  } catch (error) {
    throw new Error(`PPT model returned invalid JSON: ${error.message}`);
  }
};

export const pptAgent = async (state) => {
  try {
    const llm = await getModel("ppt");

    const requestedSlides = Math.min(6, Math.max(1, Number(state.slideCount) || 5));
    const contentSlidesNeeded = Math.max(0, requestedSlides - 1);

    const rawStyle = String(state.pptStyle || "professional").trim().toLowerCase();
    const selectedStyle = VALID_PPT_STYLES.includes(rawStyle)
      ? rawStyle
      : "professional";

    const prompt = `
You are an executive presentation designer and subject-matter expert.
Return ONLY valid JSON with no Markdown fences and no extra explanation.

Presentation Style requested by user: ${selectedStyle}
Total Slides allowed: ${requestedSlides} (1 Cover Slide + ${contentSlidesNeeded} Content Slides).

Use this exact JSON schema:
{
  "title": "Compelling Presentation Title",
  "subtitle": "Concise 1-line subtitle tailored to the topic and ${selectedStyle} style",
  "slides": [
    {
      "kicker": "Short 2-3 word section tag",
      "title": "Clear Slide Headline",
      "layout": "bullets | two_column | stats",
      "bullets": ["Concise insightful point (max 18 words)", "Another crisp point"],
      "highlight": "Optional 1-2 sentence key takeaway callout",
      "metrics": [
        { "value": "99.9%", "label": "Optional short metric label (only when layout is stats)" }
      ]
    }
  ]
}

Rules:
- Generate EXACTLY ${contentSlidesNeeded} items inside "slides".
- Vary "layout" across slides ("bullets", "two_column", "stats") so the deck feels like a real polished presentation.
- Each slide should have 3-5 crisp, informative bullet points (never long paragraphs).
- Match the tone and depth to the "${selectedStyle}" presentation style.
- All values must be plain strings (except arrays/objects matching the schema).

Topic / User Request:
${state.prompt}
`;

    const response = await llm.invoke(prompt);
    const data = parsePptData(response?.content);
    const { buffer, slideCount, style } = await generatePpt(data, {
      slideCount: requestedSlides,
      style: selectedStyle,
    });

    const filename = `ppt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pptx`;
    await uploadToS3(filename, buffer, PPTX_MIME);
    const downloadUrl = await getFromS3(filename, 24 * 60 * 60);

    return {
      ...state,
      aiResponse:
        `PPT Generated Successfully (${slideCount} Slides · ${style} Style)\n\n` +
        `[Download PPT](${downloadUrl})\n\n` +
        `Link expires in 1 day`,
      artifacts: [],
    };
  } catch (error) {
    console.error("PPT agent error:", error);
    return {
      ...state,
      aiResponse: "Failed to Generate PPT",
      artifacts: [],
    };
  }
};
