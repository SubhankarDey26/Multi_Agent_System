import PptxGenJS from "pptxgenjs";

const PPT_THEMES = {
  professional: {
    label: "Professional",
    coverBg: "0F172A",
    coverTitle: "FFFFFF",
    coverSubtitle: "CBD5E1",
    slideBg: "F8FAFC",
    cardBg: "FFFFFF",
    cardBorder: "E2E8F0",
    headerBg: "FFFFFF",
    accent: "2563EB",
    accentSoft: "DBEAFE",
    accentText: "1E40AF",
    heading: "0F172A",
    body: "334155",
    muted: "64748B",
    isDark: false,
  },
  modern: {
    label: "Modern",
    coverBg: "0B0D12",
    coverTitle: "F8FAFC",
    coverSubtitle: "94A3B8",
    slideBg: "0E1118",
    cardBg: "181D2A",
    cardBorder: "232B3E",
    headerBg: "11141B",
    accent: "8B7CFF",
    accentSoft: "221E3D",
    accentText: "C4B5FD",
    heading: "F8FAFC",
    body: "E2E8F0",
    muted: "94A3B8",
    isDark: true,
  },
  minimal: {
    label: "Minimal",
    coverBg: "18181B",
    coverTitle: "FAFAF9",
    coverSubtitle: "A1A1AA",
    slideBg: "FAFAF9",
    cardBg: "FFFFFF",
    cardBorder: "E4E4E7",
    headerBg: "FAFAF9",
    accent: "D97706",
    accentSoft: "FEF3C7",
    accentText: "92400E",
    heading: "18181B",
    body: "3F3F46",
    muted: "71717A",
    isDark: false,
  },
  creative: {
    label: "Creative",
    coverBg: "1E1B4B",
    coverTitle: "FFFFFF",
    coverSubtitle: "C7D2FE",
    slideBg: "FFFDFD",
    cardBg: "FFFFFF",
    cardBorder: "FCE7F3",
    headerBg: "FFFFFF",
    accent: "E11D48",
    accentSoft: "FFE4E6",
    accentText: "9F1239",
    heading: "1E1B4B",
    body: "374151",
    muted: "6B7280",
    isDark: false,
  },
  executive: {
    label: "Executive",
    coverBg: "064E3B",
    coverTitle: "FFFFFF",
    coverSubtitle: "A7F3D0",
    slideBg: "F9FAFB",
    cardBg: "FFFFFF",
    cardBorder: "D1FAE5",
    headerBg: "FFFFFF",
    accent: "059669",
    accentSoft: "D1FAE5",
    accentText: "065F46",
    heading: "064E3B",
    body: "1F2937",
    muted: "6B7280",
    isDark: false,
  },
};

export const VALID_PPT_STYLES = Object.keys(PPT_THEMES);

function resolveTheme(style) {
  const key = String(style || "professional").trim().toLowerCase();
  return PPT_THEMES[key] || PPT_THEMES.professional;
}

function addHeaderAndFooter(pres, slide, theme, slideTitle, kicker, slideNum, totalSlides, deckTitle) {
  slide.background = { color: theme.slideBg };

  // Top header bar
  slide.addShape(pres.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 10,
    h: 1.05,
    fill: { color: theme.headerBg },
    line: { color: theme.cardBorder, width: 0.75 },
  });

  // Left accent strip on header
  slide.addShape(pres.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.12,
    h: 1.05,
    fill: { color: theme.accent },
    line: { color: theme.accent, width: 0 },
  });

  if (kicker) {
    slide.addText(String(kicker).toUpperCase(), {
      x: 0.45,
      y: 0.14,
      w: 7.5,
      h: 0.25,
      fontSize: 9.5,
      bold: true,
      color: theme.accent,
      charSpacing: 1.5,
      fontFace: "Calibri",
    });
  }

  slide.addText(String(slideTitle || "Overview"), {
    x: 0.45,
    y: kicker ? 0.38 : 0.25,
    w: 8.1,
    h: 0.55,
    fontSize: 21,
    bold: true,
    color: theme.heading,
    fontFace: "Calibri",
    valign: "middle",
  });

  // Slide counter pill
  slide.addShape(pres.ShapeType.roundRect, {
    x: 8.75,
    y: 0.3,
    w: 0.85,
    h: 0.38,
    fill: { color: theme.accentSoft },
    line: { color: theme.accent, width: 0.5 },
    rectRadius: 0.12,
  });
  slide.addText(`${String(slideNum).padStart(2, "0")} / ${String(totalSlides).padStart(2, "0")}`, {
    x: 8.75,
    y: 0.3,
    w: 0.85,
    h: 0.38,
    fontSize: 10,
    bold: true,
    color: theme.accentText,
    align: "center",
    valign: "middle",
    fontFace: "Calibri",
  });

  // Footer divider & text
  slide.addShape(pres.ShapeType.rect, {
    x: 0.45,
    y: 5.18,
    w: 9.1,
    h: 0.015,
    fill: { color: theme.cardBorder },
    line: { color: theme.cardBorder, width: 0 },
  });
  slide.addText(`${deckTitle}  •  CortexAI (${theme.label})`, {
    x: 0.45,
    y: 5.23,
    w: 7.5,
    h: 0.28,
    fontSize: 9,
    color: theme.muted,
    fontFace: "Calibri",
  });
}

function renderBulletCard(pres, slide, theme, x, y, w, h, points) {
  slide.addShape(pres.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    fill: { color: theme.cardBg },
    line: { color: theme.cardBorder, width: 1 },
    rectRadius: 0.12,
  });

  const cleanPoints = (Array.isArray(points) ? points : []).slice(0, 6);
  const bulletRuns = cleanPoints.map((pt) => ({
    text: String(pt || "").trim(),
    options: {
      bullet: { code: "25CF", color: theme.accent },
      paraSpaceAfter: 10,
      breakLine: true,
    },
  }));

  if (bulletRuns.length > 0) {
    slide.addText(bulletRuns, {
      x: x + 0.25,
      y: y + 0.22,
      w: w - 0.5,
      h: h - 0.44,
      fontSize: 13.5,
      color: theme.body,
      fontFace: "Calibri",
      valign: "top",
      lineSpacingMultiple: 1.2,
    });
  }
}

function renderTwoColumnSlide(pres, slide, theme, slideData) {
  const points = Array.isArray(slideData.bullets) ? slideData.bullets : [];
  const mid = Math.ceil(points.length / 2);
  const leftPoints = points.slice(0, mid);
  const rightPoints = points.slice(mid);

  renderBulletCard(pres, slide, theme, 0.45, 1.3, 4.4, 3.65, leftPoints);
  if (rightPoints.length > 0) {
    renderBulletCard(pres, slide, theme, 5.15, 1.3, 4.4, 3.65, rightPoints);
  } else if (slideData.highlight) {
    renderHighlightCard(pres, slide, theme, 5.15, 1.3, 4.4, 3.65, slideData.highlight);
  }
}

function renderHighlightCard(pres, slide, theme, x, y, w, h, highlightText) {
  slide.addShape(pres.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    fill: { color: theme.accentSoft },
    line: { color: theme.accent, width: 1.25 },
    rectRadius: 0.12,
  });

  slide.addText("KEY TAKEAWAY", {
    x: x + 0.24,
    y: y + 0.22,
    w: w - 0.48,
    h: 0.28,
    fontSize: 10,
    bold: true,
    color: theme.accent,
    charSpacing: 1.2,
    fontFace: "Calibri",
  });

  slide.addText(String(highlightText), {
    x: x + 0.24,
    y: y + 0.55,
    w: w - 0.48,
    h: h - 0.78,
    fontSize: 13.5,
    bold: true,
    color: theme.accentText,
    fontFace: "Calibri",
    valign: "top",
    lineSpacingMultiple: 1.25,
  });
}

function renderStatsSlide(pres, slide, theme, slideData) {
  const metrics = Array.isArray(slideData.metrics) ? slideData.metrics.slice(0, 3) : [];
  const bullets = Array.isArray(slideData.bullets) ? slideData.bullets : [];

  if (metrics.length > 0) {
    const gap = 0.25;
    const cardW = (9.1 - gap * (metrics.length - 1)) / metrics.length;

    metrics.forEach((m, idx) => {
      const cx = 0.45 + idx * (cardW + gap);
      slide.addShape(pres.ShapeType.roundRect, {
        x: cx,
        y: 1.3,
        w: cardW,
        h: 1.65,
        fill: { color: theme.cardBg },
        line: { color: theme.cardBorder, width: 1 },
        rectRadius: 0.12,
      });

      slide.addShape(pres.ShapeType.rect, {
        x: cx,
        y: 1.3,
        w: cardW,
        h: 0.08,
        fill: { color: theme.accent },
        line: { color: theme.accent, width: 0 },
      });

      slide.addText(String(m?.value || "—"), {
        x: cx + 0.2,
        y: 1.5,
        w: cardW - 0.4,
        h: 0.6,
        fontSize: 24,
        bold: true,
        color: theme.accent,
        fontFace: "Calibri",
      });

      slide.addText(String(m?.label || ""), {
        x: cx + 0.2,
        y: 2.15,
        w: cardW - 0.4,
        h: 0.65,
        fontSize: 11.5,
        color: theme.body,
        fontFace: "Calibri",
        valign: "top",
      });
    });

    if (bullets.length > 0) {
      renderBulletCard(pres, slide, theme, 0.45, 3.15, 9.1, 1.82, bullets);
    }
    return;
  }

  renderBulletCard(pres, slide, theme, 0.45, 1.3, 9.1, 3.65, bullets);
}

/**
 * Generates a styled .pptx Buffer using pptxgenjs.
 * Supports up to 6 slides total (Cover + up to 5 content slides).
 */
export const generatePpt = async (data, options = {}) => {
  if (!data || typeof data !== "object") {
    throw new TypeError("PPT data must be an object");
  }
  if (!data.title || typeof data.title !== "string") {
    throw new TypeError("PPT title must be a non-empty string");
  }

  const maxSlides = Math.min(6, Math.max(1, Number(options.slideCount) || 5));
  const theme = resolveTheme(options.style || data.style);

  const pres = new PptxGenJS();
  pres.layout = "LAYOUT_16x9";
  pres.author = "CortexAI";
  pres.company = "CortexAI";
  pres.title = data.title;

  const rawSlides = Array.isArray(data.slides) ? data.slides : [];
  const contentSlides = rawSlides.slice(0, Math.max(0, maxSlides - 1));
  const totalSlides = 1 + contentSlides.length;

  // ── Slide 1: Cover Slide ───────────────────────────────────────────────────
  const cover = pres.addSlide();
  cover.background = { color: theme.coverBg };

  // Left vertical accent bar
  cover.addShape(pres.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.28,
    h: 5.625,
    fill: { color: theme.accent },
    line: { color: theme.accent, width: 0 },
  });

  // Subtle decorative block top-right
  cover.addShape(pres.ShapeType.rect, {
    x: 7.4,
    y: 0,
    w: 2.6,
    h: 5.625,
    fill: { color: theme.accent, transparency: 88 },
    line: { color: theme.accent, width: 0 },
  });

  // Style pill
  cover.addShape(pres.ShapeType.roundRect, {
    x: 0.85,
    y: 1.15,
    w: 2.3,
    h: 0.36,
    fill: { color: theme.accent },
    line: { color: theme.accent, width: 0 },
    rectRadius: 0.15,
  });
  cover.addText(`${theme.label.toUpperCase()} DECK`, {
    x: 0.85,
    y: 1.15,
    w: 2.3,
    h: 0.36,
    fontSize: 10,
    bold: true,
    color: "FFFFFF",
    align: "center",
    valign: "middle",
    charSpacing: 1.4,
    fontFace: "Calibri",
  });

  // Cover Title
  cover.addText(String(data.title), {
    x: 0.85,
    y: 1.7,
    w: 7.9,
    h: 1.5,
    fontSize: 34,
    bold: true,
    color: theme.coverTitle,
    fontFace: "Calibri",
    valign: "middle",
  });

  // Cover Subtitle
  if (data.subtitle) {
    cover.addText(String(data.subtitle), {
      x: 0.85,
      y: 3.3,
      w: 7.6,
      h: 0.9,
      fontSize: 15.5,
      color: theme.coverSubtitle,
      fontFace: "Calibri",
      valign: "top",
      lineSpacingMultiple: 1.25,
    });
  }

  // Cover Footer
  cover.addText(`Generated by CortexAI  •  ${totalSlides} ${totalSlides === 1 ? "Slide" : "Slides"}`, {
    x: 0.85,
    y: 4.95,
    w: 6,
    h: 0.3,
    fontSize: 10.5,
    color: theme.coverSubtitle,
    fontFace: "Calibri",
  });

  // ── Content Slides (2 .. totalSlides) ────────────────────────────────────────
  contentSlides.forEach((slideData, idx) => {
    const slide = pres.addSlide();
    const slideNumber = idx + 2;
    const layout = String(slideData?.layout || "bullets").toLowerCase();

    addHeaderAndFooter(
      pres,
      slide,
      theme,
      slideData?.title || `Section ${idx + 1}`,
      slideData?.kicker || `Topic ${idx + 1}`,
      slideNumber,
      totalSlides,
      data.title
    );

    if (layout === "stats" && Array.isArray(slideData?.metrics) && slideData.metrics.length > 0) {
      renderStatsSlide(pres, slide, theme, slideData);
    } else if (layout === "two_column") {
      renderTwoColumnSlide(pres, slide, theme, slideData);
    } else if (slideData?.highlight) {
      renderBulletCard(pres, slide, theme, 0.45, 1.3, 5.75, 3.65, slideData?.bullets);
      renderHighlightCard(pres, slide, theme, 6.45, 1.3, 3.1, 3.65, slideData.highlight);
    } else {
      renderBulletCard(pres, slide, theme, 0.45, 1.3, 9.1, 3.65, slideData?.bullets);
    }
  });

  const buffer = await pres.write({ outputType: "nodebuffer" });
  return {
    buffer,
    slideCount: totalSlides,
    style: theme.label,
  };
};
