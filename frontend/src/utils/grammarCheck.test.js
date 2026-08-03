import { buildParagraphHtml } from "./grammarCheck";

describe("buildParagraphHtml", () => {
  it("wraps multi-paragraph text into paragraph HTML", () => {
    const html = buildParagraphHtml("First paragraph\n\nSecond paragraph");
    expect(html).toContain("<p>First paragraph</p>");
    expect(html).toContain("<p>Second paragraph</p>");
  });

  it("preserves line breaks inside a paragraph", () => {
    const html = buildParagraphHtml("Line one\nLine two");
    expect(html).toContain("<p>Line one<br/>Line two</p>");
  });
});
