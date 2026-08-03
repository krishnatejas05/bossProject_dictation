// Rule-based grammar cleanup for Indian English legal dictation.
// Does NOT change legal words or meaning. It only tidies obvious noise.
// The AI-based cleanup lives on the backend and can be swapped in later.

export function buildParagraphHtml(text) {
  if (!text) return "<p></p>";
  const paras = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paras.length === 0) return "<p></p>";

  return paras
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

export function ruleBasedCleanup(text) {
  if (!text) return "";
  let t = text;

  // Collapse multiple spaces (but keep newlines).
  t = t.replace(/[ \t]+/g, " ");

  // Trim spaces around newlines
  t = t.replace(/[ \t]*\n[ \t]*/g, "\n");

  // Remove repeated punctuation like ",," or "!!"
  t = t.replace(/([.,!?;:]){2,}/g, "$1");

  // Remove space before punctuation ( word , -> word,)
  t = t.replace(/\s+([,.;:!?])/g, "$1");

  // Ensure exactly one space after punctuation
  t = t.replace(/([,.;:!?])(?=[A-Za-z0-9])/g, "$1 ");

  // Capitalize first letter of every sentence
  t = t.replace(/(^|[.!?]\s+)([a-z])/g, (_m, p, c) => p + c.toUpperCase());

  // Capitalize the very first character
  t = t.replace(/^([a-z])/, (_m, c) => c.toUpperCase());

  return t.trim();
}

// Applies cleanup to plain-text nodes inside an HTML string, preserving tags.
export function cleanupHtmlPreservingTags(html) {
  if (!html) return "";
  const container = document.createElement("div");
  container.innerHTML = html;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
  const textNodes = [];
  let n = walker.nextNode();
  while (n) {
    textNodes.push(n);
    n = walker.nextNode();
  }
  textNodes.forEach((node) => {
    node.nodeValue = ruleBasedCleanup(node.nodeValue);
  });
  return container.innerHTML;
}
