import { getModel } from "../config/llmModel.js";
import { generatePdf } from "../utils/generatePdf.js";
import { uploadToS3 } from "../utils/uploadToS3.js";
import { getFromS3 } from "../utils/getFromS3.js";

const parsePdfData = (content) => {
    const text = String(content ?? "").trim();

    if (!text) {
        throw new Error("PDF model returned an empty response");
    }

    const cleaned = text
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "");

    try {
        return JSON.parse(cleaned);
    } catch (error) {
        throw new Error(`PDF model returned invalid JSON: ${error.message}`);
    }
};

export const pdfAgent = async (state) => {
    try {
        const llm = await getModel("pdf");
        const prompt = `
You are an expert document writer.
Return only valid JSON with no Markdown or explanation.

Use this exact structure:
{
  "title": "Document title",
  "subtitle": "Optional document subtitle",
  "sections": [
    {
      "heading": "Section heading",
      "points": ["Concise point", "Concise point"]
    }
  ]
}

Generate 4-8 sections.
Each section must contain 3-6 concise bullet points.
The title, subtitle, headings, and points must be plain strings.

Topic:
${state.prompt}
`;

        const response = await llm.invoke(prompt);
        const data = parsePdfData(response?.content);
        const buffer = await generatePdf(data);
        const filename = `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pdf`;

        await uploadToS3(filename, buffer, "application/pdf");
        const downloadUrl = await getFromS3(filename, 24 * 60 * 60);

        return {
            ...state,
            aiResponse:
                `PDF Generated Successfully\n\n` +
                `[Download PDF](${downloadUrl})\n\n` +
                `Link expires in 1 day`,
            artifacts: [],
        };
    } catch (error) {
        console.error("PDF agent error:", error);
        return {
            ...state,
            aiResponse: "Failed to Generate PDF",
            artifacts: [],
        };
    }
};