const apiKeyInput = document.getElementById("apiKey");
const toggleKeyBtn = document.getElementById("toggleKey");
const pitchInput = document.getElementById("pitchInput");
const fileInput = document.getElementById("fileInput");
const fileNameEl = document.getElementById("fileName");
const runBtn = document.getElementById("runBtn");
const statusEl = document.getElementById("status");
const outputEl = document.getElementById("output");
const riskGauge = document.getElementById("riskGauge");
const riskGaugeFill = document.getElementById("riskGaugeFill");
const riskScoreValue = document.getElementById("riskScoreValue");

const MODEL = "gemini-2.5-flash";

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

const BOOT_LINES = [
  "ESTABLISHING UPLINK...",
  "PARSING PITCH DATA...",
  "RUNNING MARKET SCAN...",
  "COMPILING RISK MATRIX...",
  "RENDERING REPORT..."
];

toggleKeyBtn.addEventListener("click", () => {
  apiKeyInput.type = apiKeyInput.type === "password" ? "text" : "password";
});

fileInput.addEventListener("change", handleFileUpload);
runBtn.addEventListener("click", runAnalysis);

function setStatus(text, cls) {
  statusEl.textContent = text;
  statusEl.className = "status" + (cls ? " " + cls : "");
}

function printOutput(text) {
  outputEl.textContent = text;
}

async function handleFileUpload() {
  const file = fileInput.files[0];
  if (!file) return;

  fileNameEl.textContent = "READING " + file.name + "...";
  fileNameEl.classList.remove("loaded");

  try {
    let text = "";
    const ext = file.name.split(".").pop().toLowerCase();

    if (ext === "pdf") {
      text = await extractPdfText(file);
    } else if (ext === "pptx") {
      text = await extractPptxText(file);
    } else {
      throw new Error("Unsupported file type. Use .pdf or .pptx.");
    }

    if (!text.trim()) {
      throw new Error("No extractable text found in that file.");
    }

    const separator = pitchInput.value.trim() ? "\n\n---\n\n" : "";
    pitchInput.value += separator + `[FROM FILE: ${file.name}]\n` + text.trim();

    fileNameEl.textContent = "LOADED: " + file.name;
    fileNameEl.classList.add("loaded");
  } catch (err) {
    fileNameEl.textContent = "ERROR: " + err.message;
    fileNameEl.classList.remove("loaded");
  }
}

async function extractPdfText(file) {
  if (!window.pdfjsLib) throw new Error("PDF engine failed to load.");
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(" ");
    text += pageText + "\n\n";
  }
  return text;
}

async function extractPptxText(file) {
  if (!window.JSZip) throw new Error("PPTX engine failed to load.");
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/)[1], 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/)[1], 10);
      return na - nb;
    });

  let text = "";
  for (const name of slideFiles) {
    const xml = await zip.files[name].async("text");
    const matches = xml.match(/<a:t>(.*?)<\/a:t>/g) || [];
    const slideText = matches
      .map((m) => m.replace(/<a:t>/, "").replace(/<\/a:t>/, ""))
      .map(decodeXmlEntities)
      .join(" ");
    text += slideText + "\n\n";
  }
  return text;
}

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function runBootSequence() {
  outputEl.innerHTML = "";
  for (const line of BOOT_LINES) {
    const div = document.createElement("div");
    div.className = "dim";
    div.textContent = "> " + line;
    outputEl.appendChild(div);
    await new Promise((r) => setTimeout(r, 260));
  }
}

function updateRiskGauge(reportText) {
  const match = reportText.match(/RISK SCORE:\s*(\d{1,3})\s*\/\s*100/i);
  if (!match) {
    riskGauge.classList.add("hidden");
    return;
  }
  const score = Math.max(0, Math.min(100, parseInt(match[1], 10)));
  riskGauge.classList.remove("hidden");
  riskScoreValue.textContent = `${score}/100`;
  riskGaugeFill.style.width = score + "%";
}

async function runAnalysis() {
  const apiKey = apiKeyInput.value.trim();
  const pitch = pitchInput.value.trim();

  if (!apiKey) {
    setStatus("ERROR: NO API KEY", "err");
    apiKeyInput.focus();
    return;
  }
  if (!pitch) {
    setStatus("ERROR: NO PITCH TEXT", "err");
    pitchInput.focus();
    return;
  }

  runBtn.disabled = true;
  riskGauge.classList.add("hidden");
  setStatus("PROCESSING...", "busy");
  await runBootSequence();

  const prompt = `You are a sharp, no-nonsense startup analyst. Read the pitch below and produce a structured report in plain text (no markdown symbols like # or *).

Use this exact section format, in this order:

SUMMARY
A tight 2-3 sentence summary of what the pitch is.

RISK SCORE: NN/100
NN is an integer 0-100, where 0 = extremely low risk / very fundable and 100 = extremely high risk / not fundable. Follow it with a one-sentence justification on the next line.

STRENGTHS
3-5 bullet points, each starting with a dash.

WEAKNESSES / RISKS
3-5 bullet points, each starting with a dash.

MARKET ASSESSMENT
2-4 sentences on market size, timing, and competition.

TEAM ASSESSMENT
2-3 sentences. If no team info was given, say so plainly.

VERDICT
One of: STRONG PASS, PASS, WORTH A MEETING, STRONG INTEREST — followed by a one-sentence justification.

QUESTIONS FOR THE FOUNDER
3-5 sharp questions an investor should ask, each starting with a dash.

PITCH TEXT (may include text extracted from an uploaded PDF or PPTX deck):
"""
${pitch}
"""`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    const data = await res.json();

    if (!res.ok) {
      const msg = data?.error?.message || `HTTP ${res.status}`;
      setStatus("REQUEST FAILED", "err");
      printOutput(`// ERROR\n${msg}`);
      return;
    }

    const reportText =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ||
      "// No content returned by the model.";

    setStatus("REPORT READY", "ok");
    updateRiskGauge(reportText);
    printOutput(reportText);
  } catch (err) {
    setStatus("CONNECTION ERROR", "err");
    printOutput(`// ERROR\n${err.message}`);
  } finally {
    runBtn.disabled = false;
  }
}
