// PDF export using html2pdf.js. Preserves basic formatting because we
// pass the editor's HTML directly.

import html2pdf from "html2pdf.js";

export async function exportToPdf({ html, language }) {
  const now = new Date();
  const dateStr = now.toLocaleString();

  const wrapper = document.createElement("div");
  wrapper.style.fontFamily = "'IBM Plex Sans', Arial, sans-serif";
  wrapper.style.color = "#18181B";
  wrapper.style.padding = "24px";
  wrapper.innerHTML = `
    <div style="border-bottom: 2px solid #0F172A; padding-bottom: 12px; margin-bottom: 24px;">
      <h1 style="font-family: 'Merriweather', Georgia, serif; margin:0 0 6px 0; font-size:22px; color:#0F172A;">
        Legal Dictation Transcript
      </h1>
      <div style="font-size:12px; color:#52525B;">
        <div><strong>Date &amp; Time:</strong> ${dateStr}</div>
        <div><strong>Language:</strong> ${language}</div>
      </div>
    </div>
    <div style="font-size:12pt; line-height:1.6;">
      ${html || "<p><em>No content.</em></p>"}
    </div>
  `;

  const filename = `legal-dictation-${now.toISOString().slice(0, 19).replace(/[:T]/g, "-")}.pdf`;
  await html2pdf()
    .set({
      margin: [15, 15, 15, 15],
      filename,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"] },
    })
    .from(wrapper)
    .save();
}
