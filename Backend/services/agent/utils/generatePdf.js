import PDFDocument from "pdfkit";

export const generatePdf = async (data) => {
    if (!data || typeof data !== "object") {
        throw new TypeError("PDF data must be an object");
    }

    if (!data.title || typeof data.title !== "string") {
        throw new TypeError("PDF title must be a non-empty string");
    }

    const sections = data.sections ?? data.section ?? [];

    if (!Array.isArray(sections)) {
        throw new TypeError("PDF sections must be an array");
    }

    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({
            size: "A4",
            margin: 50,
            info: {
                Author: "CortexAI",
                Title: data.title,
                Creator: "CortexAI",
            },
        });
        const chunks = [];

        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("error", reject);
        doc.on("end", () => resolve(Buffer.concat(chunks)));

        doc
            .fontSize(24)
            .fillColor("#111827")
            .text(data.title, { align: "center" });

        if (data.subtitle) {
            doc
                .moveDown(0.5)
                .fontSize(12)
                .fillColor("#6b7280")
                .text(data.subtitle, { align: "center" });
        }

        doc.moveDown(2);

        sections.forEach((section) => {
            if (!section || typeof section !== "object") {
                throw new TypeError("Each PDF section must be an object");
            }

            if (!section.heading || typeof section.heading !== "string") {
                throw new TypeError("Each PDF section must have a heading");
            }

            const points = section.points ?? [];

            if (!Array.isArray(points)) {
                throw new TypeError("PDF section points must be an array");
            }

            doc
                .fontSize(18)
                .fillColor("#111827")
                .text(section.heading);

            doc.moveDown(0.5);

            points.forEach((point) => {
                if (typeof point !== "string") {
                    throw new TypeError("PDF section points must be strings");
                }

                doc
                    .fontSize(12)
                    .fillColor("#374151")
                    .text(`• ${point}`, {
                        indent: 20,
                        paragraphGap: 8,
                    });
            });

            doc.moveDown(1);
        });

        doc.end();
    });
};
