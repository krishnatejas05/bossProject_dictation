// DOCX export using the docx npm package.
// Converts the Tiptap HTML tree into docx paragraphs/runs
// preserving bold, italic, underline, headings, and lists.

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
} from "docx";
import { saveAs } from "file-saver";

function mapAlignment(el) {
  const align = el?.style?.textAlign || el?.getAttribute?.("data-text-align");
  switch (align) {
    case "center":
      return AlignmentType.CENTER;
    case "right":
      return AlignmentType.RIGHT;
    case "justify":
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function collectRuns(node, style = {}) {
  // Returns an array of TextRun for a given DOM node.
  const runs = [];
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.nodeValue;
    if (text) {
      runs.push(new TextRun({ text, ...style }));
    }
    return runs;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return runs;

  const tag = node.tagName.toLowerCase();
  const nextStyle = { ...style };
  if (tag === "strong" || tag === "b") nextStyle.bold = true;
  if (tag === "em" || tag === "i") nextStyle.italics = true;
  if (tag === "u") nextStyle.underline = {};

  if (tag === "br") {
    runs.push(new TextRun({ text: "", break: 1 }));
    return runs;
  }

  node.childNodes.forEach((child) => {
    runs.push(...collectRuns(child, nextStyle));
  });
  return runs;
}

function blockToParagraphs(el) {
  const tag = el.tagName.toLowerCase();
  const alignment = mapAlignment(el);

  if (tag === "h1") {
    return [
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment,
        children: collectRuns(el, { bold: true, size: 32 }),
      }),
    ];
  }
  if (tag === "h2") {
    return [
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        alignment,
        children: collectRuns(el, { bold: true, size: 28 }),
      }),
    ];
  }
  if (tag === "ul" || tag === "ol") {
    const items = Array.from(el.querySelectorAll(":scope > li"));
    return items.map(
      (li) =>
        new Paragraph({
          bullet: tag === "ul" ? { level: 0 } : undefined,
          numbering:
            tag === "ol" ? { reference: "num-list", level: 0 } : undefined,
          children: collectRuns(li),
        }),
    );
  }
  // Default paragraph
  return [
    new Paragraph({
      alignment,
      children: collectRuns(el),
    }),
  ];
}

export async function exportToDocx({ html, language }) {
  const now = new Date();
  const dateStr = now.toLocaleString();

  const container = document.createElement("div");
  container.innerHTML = html || "<p></p>";

  const bodyParagraphs = [];
  container.childNodes.forEach((child) => {
    if (child.nodeType === Node.ELEMENT_NODE) {
      bodyParagraphs.push(...blockToParagraphs(child));
    } else if (child.nodeType === Node.TEXT_NODE && child.nodeValue.trim()) {
      bodyParagraphs.push(
        new Paragraph({ children: [new TextRun({ text: child.nodeValue })] }),
      );
    }
  });

  const doc = new Document({
    creator: "Legal Dictation Assistant",
    title: "Legal Dictation Transcript",
    numbering: {
      config: [
        {
          reference: "num-list",
          levels: [
            {
              level: 0,
              format: "decimal",
              text: "%1.",
              alignment: AlignmentType.LEFT,
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            heading: HeadingLevel.TITLE,
            children: [
              new TextRun({
                text: "Legal Dictation Transcript",
                bold: true,
                size: 40,
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Date & Time: ${dateStr}`, italics: true }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Language: ${language}`, italics: true }),
            ],
          }),
          new Paragraph({ children: [new TextRun({ text: "" })] }),
          ...bodyParagraphs,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const filename = `legal-dictation-${now
    .toISOString()
    .slice(0, 19)
    .replace(/[:T]/g, "-")}.docx`;
  saveAs(blob, filename);
}
