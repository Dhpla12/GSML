import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const sourcePath = join(root, "docs", "GSML_User_Guide.md");
const publicMarkdownPath = join(root, "public", "GSML_User_Guide.md");
const pdfPath = join(root, "public", "GSML_User_Guide.pdf");

const escapePdf = (text) => text.replace(/[\\()]/g, "\\$&");

const stripMarkdown = (line) =>
  line
    .replace(/^#{1,6}\s*/, "")
    .replace(/^\|\s*/g, "")
    .replace(/\s*\|\s*/g, "   ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/<!-- pagebreak -->/g, "")
    .trimEnd();

const wrap = (line, width = 92) => {
  const clean = stripMarkdown(line);
  if (!clean.trim()) return [""];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    if (`${current} ${word}`.trim().length > width) {
      lines.push(current);
      current = word;
    } else {
      current = `${current} ${word}`.trim();
    }
  }
  if (current) lines.push(current);
  return lines;
};

const pageContent = (page, index, total) => {
  const chunks = page
    .split("\n")
    .flatMap((line) => wrap(line))
    .slice(0, 43);
  const commands = ["BT", "/F1 10 Tf", "50 770 Td"];
  for (const [lineIndex, line] of chunks.entries()) {
    if (lineIndex === 0 && line) commands.push("/F2 16 Tf");
    if (lineIndex === 1) commands.push("/F1 10 Tf");
    commands.push(`(${escapePdf(line)}) Tj`, "0 -16 Td");
  }
  commands.push("/F1 8 Tf", `0 -10 Td`, `(GSML Researcher Guide - Page ${index + 1} of ${total}) Tj`, "ET");
  return commands.join("\n");
};

const buildPdf = (pages) => {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, index) => `${3 + index} 0 R`).join(" ")}] /Count ${pages.length} >>`
  ];
  const fontObjectNumber = 3 + pages.length * 2;
  const boldFontObjectNumber = fontObjectNumber + 1;
  pages.forEach((page, index) => {
    const pageObject = 3 + index;
    const contentObject = 3 + pages.length + index;
    objects[pageObject - 1] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontObjectNumber} 0 R /F2 ${boldFontObjectNumber} 0 R >> >> /Contents ${contentObject} 0 R >>`;
  });
  pages.forEach((page, index) => {
    const content = pageContent(page, index, pages.length);
    objects[3 + pages.length + index - 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  objects[fontObjectNumber - 1] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  objects[boldFontObjectNumber - 1] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return pdf;
};

const markdown = await readFile(sourcePath, "utf8");
const pages = markdown.split("<!-- pagebreak -->").map((page) => page.trim()).filter(Boolean);
await mkdir(join(root, "public"), { recursive: true });
await writeFile(publicMarkdownPath, markdown);
await writeFile(pdfPath, buildPdf(pages), "binary");
console.log(`Wrote ${pdfPath} with ${pages.length} pages`);
