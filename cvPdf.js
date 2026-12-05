// Builds the CV as a real text PDF (selectable, parseable by ATS software):
// one column, standard headings, standard fonts, no images or tables.
// jsPDF is loaded only when someone clicks "Download PDF".

const A4 = { w: 595.28, h: 841.89 };
const M = 50; // page margin (pt)
const W = A4.w - M * 2;

// Standard PDF fonts only cover Latin-1, so swap out anything else.
const clean = (s) => String(s || '')
  .replace(/[‐-―]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  .replace(/[·•]/g, '|').replace(/…/g, '...').replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');

export async function downloadCvPdf(cv) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = M;

  const need = (h) => { if (y + h > A4.h - M) { doc.addPage(); y = M; } };
  const write = (text, { size = 10, style = 'normal', color = 30, x = M, width = W, gap = 3 } = {}) => {
    doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(color);
    const lines = doc.splitTextToSize(clean(text), width);
    const lh = size * 1.32;
    for (const line of lines) { need(lh); doc.text(line, x, y + size); y += lh; }
    y += gap;
  };
  const heading = (t) => {
    need(34); y += 8;
    write(t.toUpperCase(), { size: 11, style: 'bold', color: 15, gap: 1 });
    doc.setDrawColor(150); doc.setLineWidth(0.6); doc.line(M, y, M + W, y); y += 7;
  };
  const bullets = (items) => items.forEach((b) => {
    need(14);
    doc.setFillColor(40); doc.circle(M + 4, y + 6.2, 1.4, 'F'); // drawn dot, so the text stays clean
    write(b, { x: M + 12, width: W - 12, gap: 1 });
  });
  const titleLine = (left, right) => {
    need(16);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(15);
    if (right) {
      doc.setFont('helvetica', 'normal'); doc.setTextColor(80);
      doc.text(clean(right), M + W, y + 10.5, { align: 'right' });
      doc.setFont('helvetica', 'bold'); doc.setTextColor(15);
    }
    const lines = doc.splitTextToSize(clean(left), W - (right ? doc.getTextWidth(clean(right)) + 16 : 0));
    lines.forEach((l) => { doc.text(l, M, y + 10.5); y += 14; });
    y += 1;
  };

  // Header
  write(cv.name, { size: 22, style: 'bold', color: 10, gap: 2 });
  if (cv.headline) write(cv.headline, { size: 11, color: 60, gap: 2 });
  if (cv.contact.length) write(cv.contact.join('  |  '), { size: 9.5, color: 60, gap: 4 });

  if (cv.summary) { heading('Summary'); write(cv.summary); }
  if (cv.skills.length) {
    heading('Skills');
    cv.skills.forEach((g) => write(`${g.group}: ${g.items.join(', ')}`, { gap: 2 }));
  }
  if (cv.experience.length) {
    heading('Experience');
    cv.experience.forEach((e) => { titleLine([e.title, e.org].filter(Boolean).join(', '), e.when); bullets(e.bullets); y += 4; });
  }
  if (cv.projects.length) {
    heading('Projects');
    cv.projects.forEach((p) => {
      titleLine(p.title);
      if (p.sub) write(p.sub, { size: 9.5, color: 80, gap: 2 });
      bullets(p.bullets);
      if (p.url) write(p.url, { size: 9, color: 80, gap: 2 });
      y += 3;
    });
  }
  if (cv.education.length) {
    heading('Education');
    cv.education.forEach((e) => { titleLine(e.title); if (e.detail) write(e.detail); });
  }
  if (cv.languages) { heading('Languages'); write(cv.languages); }

  doc.setProperties({
    title: `${cv.name} - CV`, author: cv.name, subject: cv.headline,
    keywords: cv.skills.flatMap((g) => g.items).join(', '), creator: 'Portfolio',
  });
  doc.save(`${cv.name.replace(/\s+/g, '_') || 'CV'}_CV.pdf`);
}
