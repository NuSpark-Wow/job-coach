// Job Coach — read an attached file (PDF, Word .docx or .txt) and return its text. No AI call, nothing saved.
// Used for the job description and the resume. Vercel settings: optional ALLOWED_ORIGINS.
const mammoth = require("mammoth");
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

const ALLOWED = (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const origin = req.headers.origin || "";
  if (ALLOWED.length && origin && !ALLOWED.some(a => origin === a)) return res.status(403).json({ error: "This tool only works on its home website." });
  const b = req.body || {};
  const name = String(b.name || "").toLowerCase();
  let buf;
  try { buf = Buffer.from(String(b.data || ""), "base64"); } catch (e) { return res.status(400).json({ error: "That file couldn't be read." }); }
  if (!buf.length) return res.status(400).json({ error: "That file looks empty." });
  if (buf.length > MAX_BYTES) return res.status(400).json({ error: "That file is over 3 MB. Please attach a smaller file." });
  try {
    let text = "";
    if (name.endsWith(".pdf") || buf.slice(0, 4).toString() === "%PDF") {
      text = (await pdfParse(buf)).text || "";
    } else if (name.endsWith(".docx") || buf.slice(0, 2).toString() === "PK") {
      text = (await mammoth.extractRawText({ buffer: buf })).value || "";
    } else if (name.endsWith(".txt")) {
      text = buf.toString("utf8");
    } else {
      return res.status(400).json({ error: "Please attach a PDF or Word (.docx) file." });
    }
    text = text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
    if (text.length < 30) return res.status(200).json({ ok: false, message: "No readable text was found in that file. If it's a scanned image, try a different copy or paste the text." });
    return res.status(200).json({ ok: true, text: text.slice(0, 12000), chars: text.length });
  } catch (e) {
    console.error(e);
    return res.status(200).json({ ok: false, message: "That file couldn't be read. Try saving it again as a PDF or Word file." });
  }
};
