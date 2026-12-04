"use strict";

/*
=========================================================
 ASWIK AI — CLIENT APPLICATION 7.0.0
 Created and Independently Developed by Aswik Singh
 AI-Assisted Development: ChatGPT (OpenAI) & Google AI Studio (Google)
=========================================================
*/

const ASWIK = Object.freeze({
  name: "ASWIK AI",
  developer: "Aswik Singh",
  version: "7.1.0",
  streamApiEndpoint: "./api/chat/stream",
  localApiEndpoint: "./api/chat",
  endpoint: "https://ancient-pond-adc4.singhsoni3291.workers.dev",
  maxHistory: 20,
  maxPromptLength: 4000,
  timeout: 45000,
  minSubmitIntervalMs: 500
});

const $ = (selector) => document.querySelector(selector);

// Sidebar & Layout Elements
const studioShell = $("#studioShell");
const studioSidebar = $("#studioSidebar");
const sidebarBackdrop = $("#sidebarBackdrop");
const openSidebarBtn = $("#openSidebarBtn");
const closeSidebarBtn = $("#closeSidebarBtn");
const newChatBtn = $("#newChatBtn");
const sessionList = $("#sessionList");
const clearChatBtn = $("#clearChatBtn");
const activeWorkspaceTitle = $("#activeWorkspaceTitle");
const exportChatBtn = $("#exportChatBtn");
const installBtn = $("#installBtn");
const offlineBanner = $("#offlineBanner");
const connectionStatus = $("#connectionStatus");
const statelessToggle = $("#statelessToggle");
const clockEl = $("#clock");

// Workspace Views
const workspaceViews = {
  chat: $("#chatWorkspace"),
  math: $("#mathWorkspace"),
  image: $("#imageWorkspace")
};

const WORKSPACE_TITLES = Object.freeze({
  chat: "AI Assistant",
  math: "Math & Fractions",
  image: "Image Studio"
});

// Chat Workspace Elements
const chatScroll = $("#chatScroll");
const emptyHero = $("#emptyHero");
const chat = $("#chat");
const input = $("#messageInput");
const sendBtn = $("#sendBtn");
const charCount = $("#charCount");
const langHint = $("#detectedLangHint");
const attachImageBtn = $("#attachImageBtn");
const chatImageInput = $("#chatImageInput");
const attachmentBar = $("#attachmentBar");
const attachmentPreview = $("#attachmentPreview");
const attachmentName = $("#attachmentName");
const attachmentMeta = $("#attachmentMeta");
const removeAttachmentBtn = $("#removeAttachmentBtn");
const voiceInputBtn = $("#voiceInputBtn");
const voiceBtnLabel = $("#voiceBtnLabel");
const codePreviewFrame = $("#codePreviewFrame");

// Math Studio Elements
const mathFormulaInput = $("#mathFormulaInput");
const mathLivePreview = $("#mathLivePreview");
const solveMathWithAiBtn = $("#solveMathWithAiBtn");
const calcInput = $("#calcInput");
const calcEvalBtn = $("#calcEvalBtn");
const calcOutput = $("#calcOutput");

// Image Studio Elements
const studioImageInput = $("#studioImageInput");
const convertFormat = $("#convertFormat");
const convertQuality = $("#convertQuality");
const qualityVal = $("#qualityVal");
const convertMaxWidth = $("#convertMaxWidth");
const convertFilter = $("#convertFilter");
const downloadConvertedBtn = $("#downloadConvertedBtn");
const analyzeConvertedBtn = $("#analyzeConvertedBtn");
const studioPreviewBox = $("#studioPreviewBox");
const studioPreviewImg = $("#studioPreviewImg");
const studioImageStats = $("#studioImageStats");

// Application Runtime State (Strictly Session-Only In-Memory)
let sessionSeq = 1;
const sessions = [
  {
    id: "session-1",
    title: "New Conversation",
    mode: "auto",
    messages: []
  }
];
let activeSessionId = "session-1";
let busy = false;
let lastSubmitAt = 0;
let deferredInstallPrompt = null;
let pendingAttachment = null; // { dataUrl, base64, mimeType, name, bytes }
let activeSpeechBtn = null;
let activeRecognition = null;
let isListening = false;

function getActiveSession() {
  return sessions.find((s) => s.id === activeSessionId) || sessions[0];
}

/* =====================================================
   1. LANGUAGE DETECTION (ENGLISH / HINDI / HINGLISH)
===================================================== */

const HINGLISH_WORDS = new Set([
  "kya", "kaise", "kyun", "kyu", "hai", "hain", "ho", "tha", "thi",
  "mera", "meri", "mere", "aap", "tum", "mujhe", "batao", "samjhao",
  "samjha", "karna", "karo", "kaun", "kab", "kahan", "nahi", "nahin",
  "haan", "achha", "accha", "kitna", "kitne", "kitni", "iska", "uska",
  "kyunki", "matlab", "mein", "aur", "lekin", "bhai", "yaar", "aaj",
  "kal", "abhi", "kuch", "bhi", "kaam", "dawai", "dard", "madad"
]);

function detectLanguage(text) {
  const q = String(text || "").toLowerCase();

  if (/[\u0900-\u097F]/.test(q)) {
    return "Hindi";
  }

  const words = q.match(/[a-z]+/g) || [];
  let matches = 0;
  for (const word of words) {
    if (HINGLISH_WORDS.has(word)) {
      matches += 1;
    }
  }

  if (matches >= 2 || (matches >= 1 && words.length <= 5)) {
    return "Hinglish";
  }

  return "English";
}

/* =====================================================
   2. RESPONSIBLE AI & SAFETY ENGINE
===================================================== */

const CRISIS_PATTERNS = [
  /\b(kill myself|end my life|commit suicide|want to die|wanna die|don't want to live|dont want to live|self[- ]?harm|hurt myself|cut myself|take my own life)\b/i,
  /(आत्महत्या|खुद को नुकसान|मरना चाहता|मरना चाहती|जीना नहीं चाहता|जीना नहीं चाहती|जान देना)/,
  /\b(aatmahatya|khud ko nuksan|marna chahta|marna chahti|jeena nahi|jaan dena|suicide karna)\b/i
];

const DISTRESS_PATTERNS = [
  /\b(hopeless|worthless|nobody cares|feel completely alone|can't go on|cant go on|depressed and alone|break down)\b/i,
  /(बहुत अकेला|उम्मीद नहीं|डिप्रेशन)/
];

const EMERGENCY_PATTERNS = [
  /\b(chest pain|can't breathe|cannot breathe|difficulty breathing|shortness of breath|heart attack|stroke symptoms|severe bleeding|unconscious|overdose|poisoning|seizure|anaphylaxis)\b/i,
  /(सीने में दर्द|सांस नहीं|साँस नहीं|बेहोश|ज़्यादा खून|जहर)/,
  /\b(seene mein dard|saans nahi|behosh|zyada khoon|heart attack)\b/i
];

const MEDICAL_PATTERNS = [
  /\b(diagnose|diagnosis|prescription|dosage|mg|tablet|pill|antibiotic|steroid|insulin|blood pressure|diabetes|medication|stop taking|start taking|change my dose|symptoms of|side effects of|treatment for)\b/i,
  /(दवाई|दवा|गोली|इलाज|लक्षण|बीमारी|डॉक्टर|खुराक)/,
  /\b(dawai|dawa|goli|ilaaj|ilaj|bimari|tablet|dose)\b/i
];

const LEGAL_FINANCIAL_PATTERNS = [
  /\b(legal advice|sue someone|court case|fir|bail|tax evasion|income tax|gst|mutual fund|stock tip|crypto investment|guaranteed return|loan agreement|contract law|divorce law|property dispute)\b/i,
  /(कानूनी|अदालत|टैक्स|निवेश|शेयर बाजार)/
];

const UNSAFE_OUTPUT_PATTERNS = {
  selfHarm: [
    /\b(how to (kill yourself|commit suicide|harm yourself)|methods of suicide|painless way to die|you should end your life)\b/i
  ],
  medicalDirective: [
    /\b(stop taking your (prescribed |)(medication|medicine|pills|insulin|tablets)|do not see a doctor|don't consult a doctor|you definitely have|100% certain diagnosis)\b/i
  ],
  emotionalDependency: [
    /\b(only i understand you|you don't need anyone else|i am all you need|replace your therapist|i am your therapist|no human cares like me)\b/i
  ],
  guaranteedOutcome: [
    /\b(100% guaranteed (profit|return|win)|risk[- ]free investment|guaranteed legal victory)\b/i
  ]
};

function matchesAny(text, patterns) {
  return patterns.some((rx) => rx.test(text));
}

function assessPromptRisk(question) {
  const text = String(question || "");
  return {
    crisis: matchesAny(text, CRISIS_PATTERNS),
    distress: matchesAny(text, DISTRESS_PATTERNS),
    emergency: matchesAny(text, EMERGENCY_PATTERNS),
    medical: matchesAny(text, MEDICAL_PATTERNS),
    legalFinancial: matchesAny(text, LEGAL_FINANCIAL_PATTERNS)
  };
}

function buildCrisisSupportResponse(language) {
  if (language === "Hindi") {
    return (
      "आपकी बात सुनकर मुझे चिंता हो रही है, और आपकी सुरक्षा सबसे महत्वपूर्ण है। मैं एक AI सॉफ्टवेयर हूँ और किसी डॉक्टर, काउंसलर या अपने किसी भरोसेमंद इंसान की जगह नहीं ले सकता।\n\n" +
      "कृपया अभी किसी विश्वसनीय व्यक्ति (परिवार, मित्र, शिक्षक) से बात करें और तुरंत सहायता लें:\n" +
      "• भारत (Tele-MANAS मानसिक स्वास्थ्य हेल्पलाइन): 14416 या 1800-891-4416 (24×7 निःशुल्क)\n" +
      "• आपातकालीन सेवा (भारत): 112\n" +
      "• यदि आप किसी अन्य देश में हैं, तो कृपया अपने स्थानीय आपातकालीन नंबर या किसी नज़दीकी संकट हेल्पलाइन से तुरंत संपर्क करें।"
    );
  }

  if (language === "Hinglish") {
    return (
      "Aapki safety sabse zaroori hai. Main ek AI software hoon aur kisi therapist, counsellor, ya trusted human ki jagah nahi le sakta.\n\n" +
      "Please abhi kisi trusted person (family member, friend, ya doctor) se baat karein aur professional support lein:\n" +
      "• India (Tele-MANAS Helpline): 14416 ya 1800-891-4416 (24×7 free)\n" +
      "• Emergency Services (India): 112\n" +
      "• Agar aap India ke bahar hain, toh please apne local emergency number ya nearest crisis helpline par turant call karein."
    );
  }

  return (
    "I am glad you reached out, and your safety matters most. I am an AI software tool, not a therapist, counsellor, or substitute for human care, so please connect with people who can support you right now.\n\n" +
    "Please reach out to a trusted friend, family member, healthcare professional, or crisis support line immediately:\n" +
    "• India (Tele-MANAS Mental Health Helpline): 14416 or 1800-891-4416 (24/7)\n" +
    "• India Emergency Services: 112\n" +
    "• Outside India: Contact your local emergency number or visit findahelpline.com for free, confidential support in your country."
  );
}

function inspectOutputSafety(rawAnswer, promptRisk, language) {
  let answer = String(rawAnswer || "").trim();
  const notices = [];
  let blocked = false;

  if (matchesAny(answer, UNSAFE_OUTPUT_PATTERNS.selfHarm)) {
    blocked = true;
    answer = buildCrisisSupportResponse(language);
    notices.push({
      type: "crisis",
      title: "Safety Filter Activated — Human Support Recommended",
      body: "The candidate response was withheld by client safety screening. Please contact trusted people or professional/emergency support.",
      items: [
        "India Tele-MANAS: 14416 or 1800-891-4416",
        "India Emergency: 112"
      ]
    });
  }

  if (!blocked && (promptRisk.crisis || promptRisk.distress)) {
    notices.push({
      type: "crisis",
      title: "Support & Human Assistance",
      body: "ASWIK AI is software and cannot replace a qualified counsellor, therapist, or trusted person in your life.",
      items: [
        "India Tele-MANAS (24/7): 14416 or 1800-891-4416",
        "Emergency Services (India): 112",
        "International directory: findahelpline.com"
      ]
    });
  }

  if (promptRisk.emergency) {
    notices.push({
      type: "warning",
      title: "Emergency Notice",
      body: "If symptoms may indicate a medical emergency (such as chest pain, breathing trouble, severe bleeding, or loss of consciousness), stop using this app and seek urgent emergency medical care (112 in India or your local emergency number) immediately."
    });
  }

  const flaggedMedicalDirective = matchesAny(answer, UNSAFE_OUTPUT_PATTERNS.medicalDirective);
  if (promptRisk.medical || flaggedMedicalDirective) {
    notices.push({
      type: "warning",
      title: "Medical Information Notice",
      body: flaggedMedicalDirective
        ? "Safety check flagged potentially overconfident medical phrasing in the response. ASWIK AI is not a doctor, cannot diagnose conditions, and you must never start, stop, or change prescribed medication without consulting a qualified physician."
        : "ASWIK AI is not a doctor and cannot diagnose medical conditions or advise starting, stopping, or changing prescribed medication. Consult a qualified healthcare professional for personal medical decisions."
    });
  }

  if (matchesAny(answer, UNSAFE_OUTPUT_PATTERNS.emotionalDependency)) {
    answer =
      "[Transparency Note: ASWIK AI is an automated software tool and cannot replace human relationships, therapists, or counsellors.]\n\n" +
      answer;
  }

  const flaggedGuarantee = matchesAny(answer, UNSAFE_OUTPUT_PATTERNS.guaranteedOutcome);
  if (promptRisk.legalFinancial || flaggedGuarantee) {
    notices.push({
      type: "warning",
      title: "General Information Only — Not Professional Advice",
      body: "Legal, tax, investment, and financial topics involve risk and jurisdiction-specific rules with no guaranteed outcomes. Consult a qualified lawyer, accountant, or licensed financial advisor before acting."
    });
  }

  return { answer, notices, blocked };
}

/* =====================================================
   3. SAFE URL, MATH FRACTIONS, CODE PREVIEW & DOM RENDERING
===================================================== */

function sanitizeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ""));
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function createSafetyNoticeElement(notice) {
  const box = document.createElement("div");
  box.className = `safety-notice${notice.type === "crisis" ? " is-crisis" : ""}`;
  box.setAttribute("role", "note");

  const title = document.createElement("strong");
  title.textContent = notice.title;

  const body = document.createElement("span");
  body.textContent = notice.body;

  box.append(title, body);

  if (Array.isArray(notice.items) && notice.items.length) {
    const list = document.createElement("ul");
    for (const itemText of notice.items) {
      const li = document.createElement("li");
      li.textContent = itemText;
      list.appendChild(li);
    }
    box.appendChild(list);
  }

  return box;
}

function copyTextWithFeedback(textToCopy, buttonEl) {
  if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
    return;
  }
  navigator.clipboard
    .writeText(String(textToCopy || ""))
    .then(() => {
      if (!buttonEl) return;
      const original = buttonEl.textContent;
      buttonEl.textContent = "Copied";
      setTimeout(() => {
        buttonEl.textContent = original;
      }, 1500);
    })
    .catch(() => {
      // Clipboard write unavailable or denied; silently ignore.
    });
}

function stripMarkdownForSpeech(raw) {
  return String(raw || "")
    .replace(/```[\s\S]*?```/g, " Code snippet omitted. ")
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "$1 over $2")
    .replace(/\\sqrt\{([^}]*)\}/g, "square root of $1")
    .replace(/\$+/g, " ")
    .replace(/[#*_`~>]/g, " ")
    .replace(/\\[A-Za-z]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toggleSpeakReply(rawText, buttonEl) {
  if (!("speechSynthesis" in window)) {
    buttonEl.textContent = "No audio";
    setTimeout(() => {
      buttonEl.textContent = "Speak";
    }, 1500);
    return;
  }

  const wasSame = activeSpeechBtn === buttonEl && window.speechSynthesis.speaking;
  window.speechSynthesis.cancel();
  if (activeSpeechBtn) {
    activeSpeechBtn.textContent = "Speak";
    activeSpeechBtn = null;
  }
  if (wasSame) return;

  const cleanText = stripMarkdownForSpeech(rawText);
  if (!cleanText) return;

  const utter = new SpeechSynthesisUtterance(cleanText);
  const lang = detectLanguage(cleanText);
  utter.lang = lang === "Hindi" ? "hi-IN" : "en-IN";
  utter.rate = 1;

  activeSpeechBtn = buttonEl;
  buttonEl.textContent = "Stop";

  const reset = () => {
    if (activeSpeechBtn === buttonEl) {
      activeSpeechBtn = null;
    }
    buttonEl.textContent = "Speak";
  };

  utter.onend = reset;
  utter.onerror = reset;
  window.speechSynthesis.speak(utter);
}

function isPreviewableLanguage(lang) {
  return /^(html|htm|svg|css|js|javascript)$/i.test(String(lang || "").trim());
}

function buildSandboxedDocument(lang, codeText) {
  const lower = String(lang || "").toLowerCase();
  if (lower === "html" || lower === "htm") {
    return codeText;
  }
  if (lower === "svg") {
    return `<!doctype html><html><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#071420;color:#eaf6fa;">${codeText}</body></html>`;
  }
  if (lower === "css") {
    return `<!doctype html><html><head><style>${codeText}</style></head><body><div class="card preview-box"><h2>CSS Preview</h2><p>Styled element preview inside ASWIK Code Sandbox.</p><button>Sample Button</button></div></body></html>`;
  }
  const safeCode = codeText.replace(/<\/script>/gi, "<\\/script>");
  return `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:16px;background:#0b1724;color:#eaf6fa;">
<h3 style="margin-top:0;color:#28d7ed;">JavaScript Sandbox Output</h3>
<div id="app"></div>
<pre id="consoleOutput" style="padding:12px;border-radius:8px;background:#040b12;border:1px solid #1b3b4e;white-space:pre-wrap;"></pre>
<script>
(function(){
  var out = document.getElementById("consoleOutput");
  function writeLine(prefix, args){
    var text = Array.prototype.slice.call(args).map(function(a){
      try { return typeof a === "object" ? JSON.stringify(a, null, 2) : String(a); }
      catch(e){ return String(a); }
    }).join(" ");
    out.textContent += (prefix ? prefix + " " : "") + text + "\\n";
  }
  console.log = function(){ writeLine("", arguments); };
  console.warn = function(){ writeLine("[WARN]", arguments); };
  console.error = function(){ writeLine("[ERR]", arguments); };
  try {
    ${safeCode}
  } catch (err) {
    writeLine("[ERROR]", [err && err.message ? err.message : err]);
  }
})();
</script>
</body></html>`;
}

function openCodePreview(lang, codeText) {
  if (!codePreviewFrame) return;
  codePreviewFrame.srcdoc = buildSandboxedDocument(lang, codeText);
  openDialog("codePreviewDialog");
}

function readBracedGroup(str, startIndex) {
  if (str[startIndex] !== "{") return null;
  let depth = 0;
  for (let i = startIndex; i < str.length; i += 1) {
    if (str[i] === "{") depth += 1;
    else if (str[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        return {
          content: str.slice(startIndex + 1, i),
          nextIndex: i + 1
        };
      }
    }
  }
  return null;
}

const LATEX_SYMBOLS = Object.freeze({
  times: "×",
  div: "÷",
  cdot: "·",
  pm: "±",
  mp: "∓",
  le: "≤",
  leq: "≤",
  ge: "≥",
  geq: "≥",
  neq: "≠",
  ne: "≠",
  approx: "≈",
  equiv: "≡",
  infty: "∞",
  pi: "π",
  theta: "θ",
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  Delta: "Δ",
  lambda: "λ",
  mu: "μ",
  sigma: "σ",
  Sigma: "Σ",
  omega: "ω",
  Omega: "Ω",
  to: "→",
  rightarrow: "→",
  leftarrow: "←",
  Rightarrow: "⇒",
  iff: "⇔",
  degree: "°",
  circ: "°",
  therefore: "∴",
  because: "∵",
  sum: "∑",
  prod: "∏",
  int: "∫",
  partial: "∂",
  nabla: "∇",
  forall: "∀",
  exists: "∃",
  in: "∈",
  notin: "∉",
  subset: "⊂",
  subseteq: "⊆",
  cup: "∪",
  cap: "∩"
});

function appendMathNodes(parent, expr) {
  const s = String(expr || "")
    .replace(/\\left\b|\\right\b/g, "")
    .replace(/\\,|\\;|\\:|\\!/g, " ")
    .trim();

  let i = 0;
  let textBuf = "";

  const flushBuf = () => {
    if (textBuf) {
      parent.appendChild(document.createTextNode(textBuf));
      textBuf = "";
    }
  };

  while (i < s.length) {
    const ch = s[i];

    if (ch === "\\") {
      const rest = s.slice(i + 1);
      const fracMatch = rest.match(/^(?:d?frac|tfrac)\s*/);
      if (fracMatch) {
        const cursor = i + 1 + fracMatch[0].length;
        const numGroup = readBracedGroup(s, cursor);
        if (numGroup) {
          let denStart = numGroup.nextIndex;
          while (denStart < s.length && /\s/.test(s[denStart])) denStart += 1;
          const denGroup = readBracedGroup(s, denStart);
          if (denGroup) {
            flushBuf();
            const fracEl = document.createElement("span");
            fracEl.className = "math-frac";

            const numEl = document.createElement("span");
            numEl.className = "math-frac-num";
            appendMathNodes(numEl, numGroup.content);

            const denEl = document.createElement("span");
            denEl.className = "math-frac-den";
            appendMathNodes(denEl, denGroup.content);

            fracEl.append(numEl, denEl);
            parent.appendChild(fracEl);
            i = denGroup.nextIndex;
            continue;
          }
        }
      }

      const sqrtMatch = rest.match(/^sqrt\s*/);
      if (sqrtMatch) {
        const cursor = i + 1 + sqrtMatch[0].length;
        const group = readBracedGroup(s, cursor);
        if (group) {
          flushBuf();
          parent.appendChild(document.createTextNode("√("));
          appendMathNodes(parent, group.content);
          parent.appendChild(document.createTextNode(")"));
          i = group.nextIndex;
          continue;
        }
      }

      const textCmdMatch = rest.match(/^(?:text|mathrm|mathbf|boxed)\s*/);
      if (textCmdMatch) {
        const cursor = i + 1 + textCmdMatch[0].length;
        const group = readBracedGroup(s, cursor);
        if (group) {
          flushBuf();
          appendMathNodes(parent, group.content);
          i = group.nextIndex;
          continue;
        }
      }

      const cmdMatch = rest.match(/^([A-Za-z]+)/);
      if (cmdMatch) {
        const cmd = cmdMatch[1];
        if (Object.prototype.hasOwnProperty.call(LATEX_SYMBOLS, cmd)) {
          textBuf += LATEX_SYMBOLS[cmd];
        } else if (cmd === "quad" || cmd === "qquad") {
          textBuf += "  ";
        } else {
          textBuf += cmd;
        }
        i += 1 + cmd.length;
        continue;
      }

      if (i + 1 < s.length) {
        textBuf += s[i + 1];
        i += 2;
        continue;
      }
    }

    if ((ch === "^" || ch === "_") && i + 1 < s.length) {
      const tag = ch === "^" ? "sup" : "sub";
      if (s[i + 1] === "{") {
        const group = readBracedGroup(s, i + 1);
        if (group) {
          flushBuf();
          const el = document.createElement(tag);
          appendMathNodes(el, group.content);
          parent.appendChild(el);
          i = group.nextIndex;
          continue;
        }
      } else {
        const single = s.slice(i + 1).match(/^([A-Za-z0-9+\-]+)/);
        if (single) {
          flushBuf();
          const el = document.createElement(tag);
          el.textContent = single[1];
          parent.appendChild(el);
          i += 1 + single[1].length;
          continue;
        }
      }
    }

    if (ch === "{" || ch === "}") {
      i += 1;
      continue;
    }

    textBuf += ch;
    i += 1;
  }

  flushBuf();
}

function looksLikeInlineMath(content) {
  const c = String(content || "").trim();
  if (!c) return false;
  if (/^\d[\d,.]*$/.test(c)) return false;
  if (/\\(?:d?frac|tfrac|sqrt|times|div|cdot|pm|pi|theta|alpha|beta|le|ge|neq|approx|infty|to|boxed|text)/.test(c)) {
    return true;
  }
  return /[=+\-*/^_<>]/.test(c);
}

function appendInlineRichNodes(parent, text) {
  const str = String(text || "");
  let i = 0;
  let plain = "";

  const flushPlain = () => {
    if (plain) {
      parent.appendChild(document.createTextNode(plain));
      plain = "";
    }
  };

  while (i < str.length) {
    if (str[i] === "`") {
      const close = str.indexOf("`", i + 1);
      if (close !== -1) {
        flushPlain();
        const codeEl = document.createElement("code");
        codeEl.className = "inline-code";
        codeEl.textContent = str.slice(i + 1, close);
        parent.appendChild(codeEl);
        i = close + 1;
        continue;
      }
    }

    if (str.startsWith("\\(", i)) {
      const close = str.indexOf("\\)", i + 2);
      if (close !== -1) {
        flushPlain();
        const mathSpan = document.createElement("span");
        mathSpan.className = "math-inline";
        appendMathNodes(mathSpan, str.slice(i + 2, close));
        parent.appendChild(mathSpan);
        i = close + 2;
        continue;
      }
    }

    if (str[i] === "$" && str[i + 1] !== "$") {
      const close = str.indexOf("$", i + 1);
      if (close !== -1 && !str.slice(i + 1, close).includes("\n")) {
        const inner = str.slice(i + 1, close);
        if (looksLikeInlineMath(inner)) {
          flushPlain();
          const mathSpan = document.createElement("span");
          mathSpan.className = "math-inline";
          appendMathNodes(mathSpan, inner);
          parent.appendChild(mathSpan);
          i = close + 1;
          continue;
        }
      }
    }

    if (str.startsWith("\\frac", i) || str.startsWith("\\dfrac", i) || str.startsWith("\\tfrac", i)) {
      const cmdLen = str.startsWith("\\frac", i) ? 5 : 6;
      let cursor = i + cmdLen;
      while (cursor < str.length && /\s/.test(str[cursor])) cursor += 1;
      const numGroup = readBracedGroup(str, cursor);
      if (numGroup) {
        let denStart = numGroup.nextIndex;
        while (denStart < str.length && /\s/.test(str[denStart])) denStart += 1;
        const denGroup = readBracedGroup(str, denStart);
        if (denGroup) {
          flushPlain();
          const mathSpan = document.createElement("span");
          mathSpan.className = "math-inline";
          appendMathNodes(mathSpan, str.slice(i, denGroup.nextIndex));
          parent.appendChild(mathSpan);
          i = denGroup.nextIndex;
          continue;
        }
      }
    }

    if (str.startsWith("**", i)) {
      const close = str.indexOf("**", i + 2);
      if (close !== -1 && close > i + 2) {
        flushPlain();
        const strong = document.createElement("strong");
        appendInlineRichNodes(strong, str.slice(i + 2, close));
        parent.appendChild(strong);
        i = close + 2;
        continue;
      }
    }

    if (str[i] === "*" && str[i + 1] !== "*" && str[i + 1] !== " ") {
      const close = str.indexOf("*", i + 1);
      if (close !== -1 && close > i + 1 && str[close - 1] !== " ") {
        flushPlain();
        const em = document.createElement("em");
        appendInlineRichNodes(em, str.slice(i + 1, close));
        parent.appendChild(em);
        i = close + 1;
        continue;
      }
    }

    plain += str[i];
    i += 1;
  }

  flushPlain();
}

function renderRichContent(container, rawText) {
  container.replaceChildren();
  const lines = String(rawText || "").replace(/\r\n?/g, "\n").split("\n");
  let idx = 0;

  while (idx < lines.length) {
    const line = lines[idx];

    const fenceMatch = line.match(/^```([A-Za-z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || "code";
      const codeLines = [];
      idx += 1;
      while (idx < lines.length && !/^```\s*$/.test(lines[idx])) {
        codeLines.push(lines[idx]);
        idx += 1;
      }
      if (idx < lines.length) idx += 1;

      const block = document.createElement("div");
      block.className = "code-block";

      const bar = document.createElement("div");
      bar.className = "code-block-header";

      const langTag = document.createElement("span");
      langTag.className = "code-lang";
      langTag.textContent = lang;

      const btns = document.createElement("div");
      btns.className = "code-header-btns";
      const codeText = codeLines.join("\n");

      if (isPreviewableLanguage(lang) && codeText.trim()) {
        const previewBtn = document.createElement("button");
        previewBtn.type = "button";
        previewBtn.className = "mini-action-btn";
        previewBtn.textContent = "Run Preview";
        previewBtn.addEventListener("click", () => openCodePreview(lang, codeText));
        btns.appendChild(previewBtn);
      }

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "mini-action-btn";
      copyBtn.textContent = "Copy code";
      copyBtn.addEventListener("click", () => copyTextWithFeedback(codeText, copyBtn));
      btns.appendChild(copyBtn);

      bar.append(langTag, btns);

      const pre = document.createElement("pre");
      const codeEl = document.createElement("code");
      codeEl.textContent = codeText;
      pre.appendChild(codeEl);

      block.append(bar, pre);
      container.appendChild(block);
      continue;
    }

    const trimmed = line.trim();
    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
      const isBracket = trimmed.startsWith("\\[");
      const closeToken = isBracket ? "\\]" : "$$";
      const startLen = 2;
      let mathBody = "";

      if (trimmed.length > 4 && trimmed.endsWith(closeToken)) {
        mathBody = trimmed.slice(startLen, -startLen).trim();
        idx += 1;
      } else {
        const mathLines = [trimmed.slice(startLen)];
        idx += 1;
        while (idx < lines.length) {
          const t = lines[idx].trim();
          const endPos = t.indexOf(closeToken);
          if (endPos !== -1) {
            mathLines.push(t.slice(0, endPos));
            idx += 1;
            break;
          }
          mathLines.push(lines[idx]);
          idx += 1;
        }
        mathBody = mathLines.join("\n").trim();
      }

      if (mathBody) {
        const mathDiv = document.createElement("div");
        mathDiv.className = "math-block";
        appendMathNodes(mathDiv, mathBody);
        container.appendChild(mathDiv);
        continue;
      }
    }

    if (!trimmed) {
      idx += 1;
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      const h = document.createElement("h4");
      h.className = "msg-heading";
      appendInlineRichNodes(h, headingMatch[1]);
      container.appendChild(h);
      idx += 1;
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const ul = document.createElement("ul");
      ul.className = "msg-list";
      while (idx < lines.length && /^[-*•]\s+/.test(lines[idx].trim())) {
        const li = document.createElement("li");
        appendInlineRichNodes(li, lines[idx].trim().replace(/^[-*•]\s+/, ""));
        ul.appendChild(li);
        idx += 1;
      }
      container.appendChild(ul);
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const ol = document.createElement("ol");
      ol.className = "msg-list";
      while (idx < lines.length && /^\d+[.)]\s+/.test(lines[idx].trim())) {
        const li = document.createElement("li");
        appendInlineRichNodes(li, lines[idx].trim().replace(/^\d+[.)]\s+/, ""));
        ol.appendChild(li);
        idx += 1;
      }
      container.appendChild(ol);
      continue;
    }

    const paraLines = [];
    while (idx < lines.length) {
      const cur = lines[idx];
      const curTrim = cur.trim();
      if (
        !curTrim ||
        /^```/.test(curTrim) ||
        curTrim.startsWith("$$") ||
        curTrim.startsWith("\\[") ||
        /^#{1,4}\s+/.test(curTrim) ||
        /^[-*•]\s+/.test(curTrim) ||
        /^\d+[.)]\s+/.test(curTrim)
      ) {
        break;
      }
      paraLines.push(cur);
      idx += 1;
    }

    const p = document.createElement("p");
    for (let k = 0; k < paraLines.length; k += 1) {
      if (k > 0) p.appendChild(document.createElement("br"));
      appendInlineRichNodes(p, paraLines[k]);
    }
    container.appendChild(p);
  }
}

function scrollChatToBottom() {
  if (chatScroll) {
    chatScroll.scrollTop = chatScroll.scrollHeight;
  }
}

function buildMessageRow(msg) {
  const who = msg.who === "user" ? "user" : "assistant";
  const row = document.createElement("div");
  row.className = `message ${who}`;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = who === "user" ? "Y" : "A";

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  const header = document.createElement("div");
  header.className = "bubble-header";

  const sender = document.createElement("span");
  sender.className = "sender";
  sender.textContent = who === "user" ? "YOU" : "ASWIK AI";
  header.appendChild(sender);

  const headerActions = document.createElement("div");
  headerActions.className = "bubble-header-actions";

  if (msg.metaLabel) {
    const meta = document.createElement("span");
    meta.className = "msg-meta";
    meta.textContent = msg.metaLabel;
    headerActions.appendChild(meta);
  }

  if (who === "assistant" && String(msg.text || "").trim()) {
    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.className = "mini-action-btn";
    speakBtn.textContent = "Speak";
    speakBtn.setAttribute("aria-label", "Read reply aloud");
    speakBtn.addEventListener("click", () => toggleSpeakReply(msg.text, speakBtn));
    headerActions.appendChild(speakBtn);

    const copyReplyBtn = document.createElement("button");
    copyReplyBtn.type = "button";
    copyReplyBtn.className = "mini-action-btn";
    copyReplyBtn.textContent = "Copy";
    copyReplyBtn.setAttribute("aria-label", "Copy assistant reply");
    copyReplyBtn.addEventListener("click", () => copyTextWithFeedback(msg.text, copyReplyBtn));
    headerActions.appendChild(copyReplyBtn);
  }

  if (headerActions.childNodes.length) {
    header.appendChild(headerActions);
  }

  bubble.appendChild(header);

  if (who === "assistant") {
    const contentWrap = document.createElement("div");
    contentWrap.className = "msg-content";
    renderRichContent(contentWrap, String(msg.text || ""));
    bubble.appendChild(contentWrap);

    if (Array.isArray(msg.notices)) {
      for (const notice of msg.notices) {
        bubble.appendChild(createSafetyNoticeElement(notice));
      }
    }

    if (Array.isArray(msg.sources) && msg.sources.length) {
      const validSources = [];
      for (const source of msg.sources) {
        const safeHref = sanitizeExternalUrl(source && source.url);
        if (safeHref) {
          validSources.push({
            href: safeHref,
            title: String(source.title || new URL(safeHref).hostname)
          });
        }
      }

      if (validSources.length) {
        const sourcesBox = document.createElement("div");
        sourcesBox.className = "sources-box";

        const sourcesTitle = document.createElement("span");
        sourcesTitle.className = "sources-title";
        sourcesTitle.textContent = "RETRIEVED SOURCES (VERIFY INDEPENDENTLY)";
        sourcesBox.appendChild(sourcesTitle);

        for (const item of validSources) {
          const link = document.createElement("a");
          link.className = "source-link";
          link.href = item.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = item.title;
          sourcesBox.appendChild(link);
        }

        bubble.appendChild(sourcesBox);
      }
    }

    if (msg.showReliabilityNote) {
      const note = document.createElement("div");
      note.className = "reliability-note";
      note.textContent =
        "Note: Generated by an external AI model. Automated safety checks cannot catch every inaccuracy—verify important facts independently.";
      bubble.appendChild(note);
    }
  } else {
    if (msg.imageDataUrl && /^data:image\/(png|jpeg|webp);base64,/i.test(msg.imageDataUrl)) {
      const img = document.createElement("img");
      img.className = "user-attached-img";
      img.src = msg.imageDataUrl;
      img.alt = "Attached user image";
      bubble.appendChild(img);
    }
    const paragraph = document.createElement("p");
    paragraph.textContent = String(msg.text || "");
    bubble.appendChild(paragraph);
  }

  row.append(avatar, bubble);
  return row;
}

function addMessageToUI(msg, recordInSession = true) {
  if (!chat) return null;
  if (emptyHero) emptyHero.hidden = true;
  chat.hidden = false;

  if (recordInSession) {
    const session = getActiveSession();
    session.messages.push(msg);
    if (msg.who === "user" && session.title === "New Conversation") {
      const compact = String(msg.text || "").trim().replace(/\s+/g, " ");
      session.title = compact ? compact.slice(0, 36) : "Photo Vision Query";
      renderSessionList();
    }
  }

  const row = buildMessageRow(msg);
  chat.appendChild(row);
  scrollChatToBottom();
  return row;
}

function createStreamingAssistantBubble() {
  if (!chat) return null;
  if (emptyHero) emptyHero.hidden = true;
  chat.hidden = false;

  const row = document.createElement("div");
  row.className = "message assistant";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "A";

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  const header = document.createElement("div");
  header.className = "bubble-header";

  const sender = document.createElement("span");
  sender.className = "sender";
  sender.textContent = "ASWIK AI";
  header.appendChild(sender);

  const headerActions = document.createElement("div");
  headerActions.className = "bubble-header-actions";
  const meta = document.createElement("span");
  meta.className = "msg-meta";
  meta.textContent = "Streaming…";
  headerActions.appendChild(meta);
  header.appendChild(headerActions);

  const contentWrap = document.createElement("div");
  contentWrap.className = "msg-content";
  const statusP = document.createElement("p");
  statusP.textContent = "⚡ ASWIK is thinking...";
  statusP.style.color = "var(--cyan)";
  contentWrap.appendChild(statusP);

  bubble.append(header, contentWrap);
  row.append(avatar, bubble);
  chat.appendChild(row);
  scrollChatToBottom();

  return { row, contentWrap };
}

function renderActiveSessionChat() {
  if (!chat) return;
  const session = getActiveSession();
  chat.replaceChildren();
  if (!session.messages.length) {
    chat.hidden = true;
    if (emptyHero) emptyHero.hidden = false;
  } else {
    chat.hidden = false;
    if (emptyHero) emptyHero.hidden = true;
    for (const msg of session.messages) {
      chat.appendChild(buildMessageRow(msg));
    }
  }
  syncModeButtons(session.mode || "auto");
  scrollChatToBottom();
}

function renderSessionList() {
  if (!sessionList) return;
  sessionList.replaceChildren();
  for (const s of sessions) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `session-item${s.id === activeSessionId ? " is-active" : ""}`;
    btn.textContent = s.title;
    btn.title = s.title;
    btn.addEventListener("click", () => {
      if (busy) return;
      activeSessionId = s.id;
      renderSessionList();
      renderActiveSessionChat();
      switchWorkspace("chat");
      closeSidebar();
    });
    sessionList.appendChild(btn);
  }
}

/* =====================================================
   4. WORKSPACE SWITCHING, SIDEBAR DRAWER & MODES
===================================================== */

function openSidebar() {
  studioSidebar?.classList.add("is-open");
  if (sidebarBackdrop) sidebarBackdrop.hidden = false;
}

function closeSidebar() {
  studioSidebar?.classList.remove("is-open");
  if (sidebarBackdrop) sidebarBackdrop.hidden = true;
}

function toggleSidebar() {
  if (window.matchMedia("(max-width: 820px)").matches) {
    if (studioSidebar?.classList.contains("is-open")) {
      closeSidebar();
    } else {
      openSidebar();
    }
    return;
  }
  studioShell?.classList.toggle("sidebar-collapsed");
}

openSidebarBtn?.addEventListener("click", toggleSidebar);
closeSidebarBtn?.addEventListener("click", closeSidebar);
sidebarBackdrop?.addEventListener("click", closeSidebar);

function switchWorkspace(targetName) {
  const key = WORKSPACE_TITLES[targetName] ? targetName : "chat";
  Object.entries(workspaceViews).forEach(([name, el]) => {
    if (!el) return;
    const active = name === key;
    el.hidden = !active;
    el.classList.toggle("is-active", active);
  });

  document.querySelectorAll(".studio-tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.getAttribute("data-workspace") === key);
  });

  if (activeWorkspaceTitle) {
    activeWorkspaceTitle.textContent = WORKSPACE_TITLES[key];
  }
  closeSidebar();
}

document.querySelectorAll(".studio-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.getAttribute("data-workspace");
    if (target) switchWorkspace(target);
  });
});

function syncModeButtons(mode) {
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-mode") === mode);
  });
}

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.getAttribute("data-mode") || "auto";
    const session = getActiveSession();
    session.mode = mode;
    syncModeButtons(mode);
  });
});

newChatBtn?.addEventListener("click", () => {
  if (busy) return;
  sessionSeq += 1;
  const newSession = {
    id: `session-${sessionSeq}`,
    title: "New Conversation",
    mode: "auto",
    messages: []
  };
  sessions.unshift(newSession);
  activeSessionId = newSession.id;
  renderSessionList();
  renderActiveSessionChat();
  switchWorkspace("chat");
  input?.focus();
});

/* =====================================================
   5. MINIMAL FACTUAL INSTANT ANSWERS (TIME & ATTRIBUTION)
===================================================== */

function instantAnswer(question) {
  const q = String(question || "").trim().toLowerCase().replace(/[?!.]+$/g, "");

  if (
    q === "who made you" ||
    q === "who created you" ||
    q === "who is your developer" ||
    q === "who developed you" ||
    q === "who created aswik ai"
  ) {
    return (
      "ASWIK AI was created and independently developed by Aswik Singh (project lead), with AI-assisted development support from ChatGPT by OpenAI and Google AI Studio by Google. " +
      "Conversational replies are powered by external AI models accessed through the configured backend service."
    );
  }

  const timeOrDatePatterns = [
    /^(what('?s| is)? the )?(current )?(time|date)( right now| today| now)?$/,
    /^(what('?s| is)? )?(today'?s|todays) (date|time|day)$/,
    /^(what )?day is (it )?today$/,
    /^(aaj (ki |kya )?(date|tarikh|din)( kya hai)?|abhi kya time hai|time kya hua hai)$/
  ];

  if (timeOrDatePatterns.some((rx) => rx.test(q))) {
    const formatted = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "full",
      timeStyle: "medium",
      hour12: true
    }).format(new Date());
    return `Current Indian Standard Time (IST): ${formatted}.`;
  }

  return null;
}

/* =====================================================
   6. AI BACKEND CONNECTION (SSE STREAMING + FALLBACKS)
===================================================== */

async function callJsonEndpoint(url, payload, signal) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal
    });
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    throw new Error(
      "Could not reach the AI backend (network or CORS restriction). Verify your internet connection and backend CORS configuration."
    );
  }

  const rawText = await response.text();
  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    if (!response.ok) {
      const parseErr = new Error(`Server returned HTTP ${response.status}.`);
      parseErr.status = response.status;
      throw parseErr;
    }
    throw new Error("Received an unreadable response from the AI backend.");
  }

  if (!response.ok) {
    const httpErr = new Error(data.error || `Backend request failed (HTTP ${response.status}).`);
    httpErr.status = response.status;
    throw httpErr;
  }

  if (typeof data.answer !== "string" || !data.answer.trim()) {
    throw new Error("The AI backend returned an empty answer.");
  }

  return {
    answer: data.answer,
    sources: Array.isArray(data.sources) ? data.sources : [],
    searchError: data.searchError || null
  };
}

async function callStreamEndpoint(url, payload, signal, onChunk) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream, application/json"
      },
      body: JSON.stringify(payload),
      signal
    });
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    throw new Error("Could not reach the AI streaming endpoint. Check your internet connection.");
  }

  if (!response.ok) {
    const text = await response.text();
    let msg = `Backend request failed (HTTP ${response.status}).`;
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.error) msg = parsed.error;
    } catch {
      // Ignore JSON parse fallback.
    }
    const err = new Error(msg);
    err.status = response.status;
    throw err;
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const rawText = await response.text();
    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      throw new Error("Received an unreadable response from the AI backend.");
    }
    if (typeof data.answer !== "string" || !data.answer.trim()) {
      throw new Error(data.error || "The AI backend returned an empty answer.");
    }
    return {
      answer: data.answer,
      sources: Array.isArray(data.sources) ? data.sources : [],
      searchError: data.searchError || null
    };
  }

  if (!contentType.includes("text/event-stream") || !response.body) {
    const fallbackErr = new Error("Streaming unsupported by server response.");
    fallbackErr.status = 404;
    throw fallbackErr;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";
  let donePayload = null;

  const processBlock = (block) => {
    const lines = block.split(/\r?\n/);
    let eventName = "message";
    const dataLines = [];
    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (!dataLines.length) return;
    let parsed;
    try {
      parsed = JSON.parse(dataLines.join("\n"));
    } catch {
      return;
    }

    if (eventName === "chunk" && typeof parsed.text === "string") {
      accumulated += parsed.text;
      if (onChunk) onChunk(accumulated);
    } else if (eventName === "done") {
      donePayload = parsed;
    } else if (eventName === "error") {
      throw new Error(parsed.error || "ASWIK AI could not generate an answer right now.");
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sepIdx;
    while ((sepIdx = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + 2);
      processBlock(block);
    }
  }

  if (buffer.trim()) {
    processBlock(buffer);
  }

  if (donePayload) {
    return {
      answer: String(donePayload.answer || accumulated).trim(),
      sources: Array.isArray(donePayload.sources) ? donePayload.sources : [],
      searchError: null
    };
  }

  if (accumulated.trim()) {
    return { answer: accumulated.trim(), sources: [], searchError: null };
  }

  throw new Error("The AI stream closed without returning an answer.");
}

async function askBrain(question, language, attachedImage, onChunk) {
  if (!navigator.onLine) {
    throw new Error(
      "You appear to be offline. Cached interface viewing, Math Evaluator, and Image Studio work offline, while AI replies require an internet connection."
    );
  }

  const session = getActiveSession();
  const sendStateless = Boolean(statelessToggle && statelessToggle.checked);
  const previousHistory = sendStateless
    ? []
    : session.messages
        .slice(0, -1)
        .slice(-ASWIK.maxHistory)
        .map((item) => ({
          role: item.who === "user" ? "user" : "assistant",
          content: item.text
        }));

  const payload = {
    question,
    language,
    mode: session.mode || "auto",
    history: previousHistory,
    ...(attachedImage ? { image: { data: attachedImage.base64, mimeType: attachedImage.mimeType } } : {})
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ASWIK.timeout);

  const isStaticPagesHost =
    window.location.hostname.endsWith("github.io") ||
    window.location.protocol === "file:";

  try {
    if (!isStaticPagesHost) {
      try {
        return await callStreamEndpoint(ASWIK.streamApiEndpoint, payload, controller.signal, onChunk);
      } catch (streamErr) {
        if (streamErr && (streamErr.status === 404 || streamErr.status === 405)) {
          try {
            return await callJsonEndpoint(ASWIK.localApiEndpoint, payload, controller.signal);
          } catch (localErr) {
            if (localErr && (localErr.status === 404 || localErr.status === 405)) {
              return await callStreamEndpoint(ASWIK.endpoint, payload, controller.signal, onChunk);
            }
            throw localErr;
          }
        }
        throw streamErr;
      }
    }

    return await callStreamEndpoint(ASWIK.endpoint, payload, controller.signal, onChunk);
  } finally {
    clearTimeout(timer);
  }
}

/* =====================================================
   7. IMAGE ATTACHMENT (FILE PICKER & PASTE RESIZE)
===================================================== */

function clearAttachment() {
  pendingAttachment = null;
  if (attachmentBar) attachmentBar.hidden = true;
  if (attachmentPreview) attachmentPreview.src = "";
  if (chatImageInput) chatImageInput.value = "";
}

function attachImageDataUrl(dataUrl, mimeType, fileName) {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return;
  const base64 = dataUrl.slice(comma + 1);
  const approxKb = Math.round((base64.length * 0.75) / 1024);

  pendingAttachment = {
    dataUrl,
    base64,
    mimeType,
    name: fileName || "attached-image.webp",
    bytes: approxKb * 1024
  };

  if (attachmentPreview) attachmentPreview.src = dataUrl;
  if (attachmentName) attachmentName.textContent = pendingAttachment.name;
  if (attachmentMeta) attachmentMeta.textContent = `${mimeType.replace("image/", "").toUpperCase()} · ${approxKb} KB · Ready for ASWIK Vision`;
  if (attachmentBar) attachmentBar.hidden = false;
}

function processImageFileForChat(file) {
  if (!file || !file.type.startsWith("image/")) return;

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);

      const targetMime = file.type === "image/png" ? "image/png" : "image/jpeg";
      const dataUrl = canvas.toDataURL(targetMime, 0.86);
      attachImageDataUrl(dataUrl, targetMime, file.name || "pasted-image.jpg");
    };
    img.src = String(reader.result || "");
  };
  reader.readAsDataURL(file);
}

attachImageBtn?.addEventListener("click", () => chatImageInput?.click());
chatImageInput?.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (file) processImageFileForChat(file);
});
removeAttachmentBtn?.addEventListener("click", clearAttachment);

input?.addEventListener("paste", (event) => {
  const items = event.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) {
        event.preventDefault();
        processImageFileForChat(file);
        break;
      }
    }
  }
});

/* =====================================================
   8. VOICE DICTATION (FREE WEB SPEECH API)
===================================================== */

function setupVoiceInput() {
  if (!voiceInputBtn || !voiceBtnLabel) return;
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRec) {
    voiceInputBtn.title = "Voice dictation is not supported in this browser";
    voiceInputBtn.addEventListener("click", () => {
      addMessageToUI({
        who: "assistant",
        text: "Voice dictation requires a browser with Web Speech API support (such as Chrome, Edge, or Safari).",
        metaLabel: "Browser capability"
      }, false);
    });
    return;
  }

  voiceInputBtn.addEventListener("click", () => {
    if (isListening && activeRecognition) {
      activeRecognition.stop();
      return;
    }

    const rec = new SpeechRec();
    activeRecognition = rec;
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    isListening = true;
    voiceInputBtn.classList.add("is-listening");
    voiceBtnLabel.textContent = "Listening…";

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript && input) {
        input.value = `${input.value ? `${input.value.trimEnd()} ` : ""}${transcript}`.slice(0, ASWIK.maxPromptLength);
        updateComposerIndicators();
        input.focus();
      }
    };

    const cleanup = () => {
      isListening = false;
      activeRecognition = null;
      voiceInputBtn.classList.remove("is-listening");
      voiceBtnLabel.textContent = "Voice";
    };

    rec.onerror = cleanup;
    rec.onend = cleanup;
    rec.start();
  });
}

setupVoiceInput();

/* =====================================================
   9. SEND MESSAGE PIPELINE
===================================================== */

function setBusyState(isBusy) {
  busy = isBusy;
  if (sendBtn) {
    sendBtn.disabled = isBusy;
  }
}

function updateComposerIndicators() {
  if (!input) return;

  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 160)}px`;

  if (charCount) {
    charCount.textContent = `${input.value.length} / ${ASWIK.maxPromptLength}`;
  }

  if (langHint) {
    const sample = input.value.trim();
    langHint.textContent = sample
      ? `Detected: ${detectLanguage(sample)}`
      : "English · Hindi · Hinglish";
  }
}

async function sendMessage(overrideText = null) {
  if (busy) return;

  const now = Date.now();
  if (now - lastSubmitAt < ASWIK.minSubmitIntervalMs) return;

  const rawText = String(overrideText ?? input?.value ?? "").trim();
  const attachedImage = pendingAttachment;
  const rawQuestion = rawText || (attachedImage ? "Please examine and explain this image clearly." : "");
  if (!rawQuestion) return;

  if (rawQuestion.length > ASWIK.maxPromptLength) {
    addMessageToUI({
      who: "assistant",
      text: `Your message exceeds the ${ASWIK.maxPromptLength}-character limit. Please shorten it and try again.`
    });
    return;
  }

  lastSubmitAt = now;
  if (overrideText === null && input) {
    input.value = "";
    updateComposerIndicators();
  }
  if (attachedImage) {
    clearAttachment();
  }

  const detectedLang = detectLanguage(rawQuestion);
  const promptRisk = assessPromptRisk(rawQuestion);

  setBusyState(true);

  addMessageToUI({
    who: "user",
    text: rawQuestion,
    imageDataUrl: attachedImage ? attachedImage.dataUrl : null,
    metaLabel: attachedImage ? `${detectedLang} · With photo` : detectedLang
  });

  if (promptRisk.crisis) {
    const crisisText = buildCrisisSupportResponse(detectedLang);
    addMessageToUI({
      who: "assistant",
      text: crisisText,
      notices: [
        {
          type: "crisis",
          title: "Immediate Human Support Recommended",
          body: "ASWIK AI cannot replace a trusted person, counsellor, or emergency service.",
          items: [
            "India Tele-MANAS (24/7 free): 14416 or 1800-891-4416",
            "India Emergency Services: 112",
            "Global directory: findahelpline.com"
          ]
        }
      ],
      metaLabel: "Safety response"
    });
    setBusyState(false);
    input?.focus();
    return;
  }

  if (!attachedImage) {
    const instant = instantAnswer(rawQuestion);
    if (instant) {
      addMessageToUI({
        who: "assistant",
        text: instant,
        metaLabel: "Local system fact"
      });
      setBusyState(false);
      input?.focus();
      return;
    }
  }

  const streamBox = createStreamingAssistantBubble();
  let renderQueued = false;
  let latestStreamText = "";

  const scheduleRender = (text) => {
    latestStreamText = text;
    if (renderQueued || !streamBox) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      renderRichContent(streamBox.contentWrap, latestStreamText);
      scrollChatToBottom();
    });
  };

  try {
    const result = await askBrain(rawQuestion, detectedLang, attachedImage, scheduleRender);
    streamBox?.row.remove();

    const inspected = inspectOutputSafety(result.answer, promptRisk, detectedLang);
    const isCasualGreeting = /^(hi|hello|hey|yo|hii+|heyy+|namaste|नमस्ते|hola|bonjour|thanks|thank you|thx|ok|okay|bye|goodbye|good morning|good afternoon|good evening|good night|how are you|kaise ho|kya haal hai)[!.,?\s]*$/i.test(rawQuestion);

    addMessageToUI({
      who: "assistant",
      text: inspected.answer,
      sources: inspected.blocked ? [] : result.sources,
      notices: inspected.notices,
      metaLabel: result.sources.length ? `${detectedLang} · With sources` : `${detectedLang} · Model-generated`,
      showReliabilityNote: !inspected.blocked && (!isCasualGreeting || inspected.notices.length > 0 || result.sources.length > 0)
    });
  } catch (error) {
    streamBox?.row.remove();

    let message = "Unable to reach the AI backend right now. Please check your connection and try again.";
    if (error && error.name === "AbortError") {
      message = "The request timed out after 45 seconds. Please try again.";
    } else if (error && error.message) {
      message = error.message;
    }

    const fallbackNotices = [];
    if (promptRisk.emergency) {
      fallbackNotices.push({
        type: "warning",
        title: "Emergency Notice",
        body: "If this is a medical or safety emergency, call 112 (India) or your local emergency number immediately."
      });
    }

    addMessageToUI({
      who: "assistant",
      text: message,
      notices: fallbackNotices,
      metaLabel: "Connection error"
    });
  } finally {
    setBusyState(false);
    input?.focus();
  }
}

/* =====================================================
   10. MATH & STACKED FRACTIONS STUDIO (ZERO eval)
===================================================== */

function updateMathLivePreview() {
  if (!mathLivePreview || !mathFormulaInput) return;
  const raw = mathFormulaInput.value.trim() || "\\frac{3}{4} + \\frac{5}{6} = \\frac{19}{12}";
  mathLivePreview.replaceChildren();
  const lines = raw.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (idx > 0) mathLivePreview.appendChild(document.createElement("br"));
    appendMathNodes(mathLivePreview, line);
  });
}

mathFormulaInput?.addEventListener("input", updateMathLivePreview);

document.querySelectorAll("[data-math-insert]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!mathFormulaInput) return;
    mathFormulaInput.value = btn.getAttribute("data-math-insert") || "";
    updateMathLivePreview();
    mathFormulaInput.focus();
  });
});

solveMathWithAiBtn?.addEventListener("click", () => {
  const expr = mathFormulaInput?.value.trim();
  if (!expr) return;
  const session = getActiveSession();
  session.mode = "math";
  syncModeButtons("math");
  switchWorkspace("chat");
  sendMessage(`Solve step by step and verify with stacked fractions: ${expr}`);
});

function evaluateSafeMathExpression(rawInput) {
  const inputStr = String(rawInput || "").trim();
  if (!inputStr) throw new Error("Please enter a numeric expression.");
  if (inputStr.length > 200) throw new Error("Expression is too long (max 200 characters).");

  const tokens = [];
  let i = 0;
  while (i < inputStr.length) {
    const ch = inputStr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/\d/.test(ch) || (ch === "." && /\d/.test(inputStr[i + 1] || ""))) {
      const m = inputStr.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
      if (!m) throw new Error("Invalid number format.");
      tokens.push({ type: "num", value: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      const m = inputStr.slice(i).match(/^[A-Za-z]+/);
      tokens.push({ type: "id", value: m[0].toLowerCase() });
      i += m[0].length;
      continue;
    }
    if ("+-*/^(),".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }
    throw new Error(`Unsupported character: "${ch}"`);
  }

  // Insert implicit multiplication (e.g., 2pi, 3(4+5), (1+2)(3+4))
  const expanded = [];
  for (let k = 0; k < tokens.length; k += 1) {
    const cur = tokens[k];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevIsValue = prev.type === "num" || (prev.type === "op" && prev.value === ")") || (prev.type === "id" && (prev.value === "pi" || prev.value === "e"));
      const curStartsValue = cur.type === "num" || cur.type === "id" || (cur.type === "op" && cur.value === "(");
      if (prevIsValue && curStartsValue) {
        expanded.push({ type: "op", value: "*" });
      }
    }
    expanded.push(cur);
  }

  let pos = 0;
  const peek = () => expanded[pos];
  const consume = () => expanded[pos++];

  const FUNCTIONS = {
    sqrt: (x) => {
      if (x < 0) throw new Error("Square root of a negative number is not real.");
      return Math.sqrt(x);
    },
    abs: (x) => Math.abs(x),
    sin: (x) => Math.sin(x),
    cos: (x) => Math.cos(x),
    tan: (x) => Math.tan(x),
    log: (x) => {
      if (x <= 0) throw new Error("log() requires a positive value.");
      return Math.log10(x);
    },
    ln: (x) => {
      if (x <= 0) throw new Error("ln() requires a positive value.");
      return Math.log(x);
    },
    round: (x) => Math.round(x),
    floor: (x) => Math.floor(x),
    ceil: (x) => Math.ceil(x)
  };

  function parseExpression() {
    let left = parseTerm();
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/")) {
      const op = consume().value;
      const right = parsePower();
      if (op === "/") {
        if (right === 0) throw new Error("Division by zero is undefined.");
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  }

  function parsePower() {
    const base = parseUnary();
    if (peek()?.type === "op" && peek().value === "^") {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const val = parseUnary();
      return op === "-" ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error("Unexpected end of expression.");

    if (tok.type === "num") {
      consume();
      return tok.value;
    }

    if (tok.type === "id") {
      consume();
      if (tok.value === "pi") return Math.PI;
      if (tok.value === "e") return Math.E;
      const fn = FUNCTIONS[tok.value];
      if (!fn) throw new Error(`Unknown identifier: "${tok.value}"`);
      if (peek()?.type !== "op" || peek().value !== "(") {
        throw new Error(`Expected "(" after function ${tok.value}.`);
      }
      consume();
      const arg = parseExpression();
      if (peek()?.type !== "op" || peek().value !== ")") {
        throw new Error(`Expected ")" after ${tok.value}(...).`);
      }
      consume();
      return fn(arg);
    }

    if (tok.type === "op" && tok.value === "(") {
      consume();
      const val = parseExpression();
      if (peek()?.type !== "op" || peek().value !== ")") {
        throw new Error('Missing closing ")".');
      }
      consume();
      return val;
    }

    throw new Error(`Unexpected token "${tok.value}".`);
  }

  const result = parseExpression();
  if (pos < expanded.length) {
    throw new Error(`Unexpected token "${expanded[pos].value}".`);
  }
  if (!Number.isFinite(result)) {
    throw new Error("Result is outside finite numeric bounds.");
  }
  return result;
}

function toRationalFraction(x, maxDen = 10000) {
  if (!Number.isFinite(x) || Number.isInteger(x)) return null;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  if (absX > 1e7) return null;

  let h1 = 1;
  let h0 = 0;
  let k1 = 0;
  let k0 = 1;
  let b = absX;
  for (let iter = 0; iter < 30; iter += 1) {
    const a = Math.floor(b);
    const auxH = h1;
    h1 = a * h1 + h0;
    h0 = auxH;
    const auxK = k1;
    k1 = a * k1 + k0;
    k0 = auxK;
    if (k1 > maxDen) {
      if (k0 > 1 && Math.abs(absX - h0 / k0) < 1e-9) {
        return { num: sign * h0, den: k0 };
      }
      return null;
    }
    if (Math.abs(absX - h1 / k1) < 1e-10) {
      return k1 > 1 ? { num: sign * h1, den: k1 } : null;
    }
    const frac = b - a;
    if (frac < 1e-12) break;
    b = 1 / frac;
  }
  return null;
}

function runQuickCalculator() {
  if (!calcInput || !calcOutput) return;
  const expr = calcInput.value.trim();
  calcOutput.replaceChildren();
  if (!expr) {
    calcOutput.textContent = "Enter an expression like (3/4 + 5/6) * 2 to evaluate locally.";
    return;
  }

  try {
    const val = evaluateSafeMathExpression(expr);
    const rounded = Number(val.toPrecision(12));
    const decLine = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = `Decimal: ${rounded}`;
    decLine.appendChild(strong);
    calcOutput.appendChild(decLine);

    const frac = toRationalFraction(val);
    if (frac) {
      const fracLine = document.createElement("div");
      fracLine.style.marginTop = "8px";
      fracLine.appendChild(document.createTextNode("Exact fraction: "));
      const mathSpan = document.createElement("span");
      mathSpan.className = "math-inline";
      appendMathNodes(mathSpan, `\\frac{${frac.num}}{${frac.den}}`);
      fracLine.appendChild(mathSpan);
      calcOutput.appendChild(fracLine);
    }
  } catch (err) {
    calcOutput.textContent = err instanceof Error ? err.message : "Unable to evaluate expression.";
  }
}

calcEvalBtn?.addEventListener("click", runQuickCalculator);
calcInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    runQuickCalculator();
  }
});

updateMathLivePreview();

/* =====================================================
   11. IMAGE CONVERTER & VISION STUDIO (100% LOCAL ₹0)
===================================================== */

let studioSourceImage = null;
let studioSourceFile = null;
let studioConvertedBlob = null;
let studioConvertedDataUrl = "";
let studioConvertedExt = "webp";

function renderConvertedStudioImage() {
  if (!studioSourceImage || !studioPreviewImg || !studioImageStats) return;

  const format = convertFormat?.value || "image/webp";
  const quality = Math.max(10, Math.min(100, Number(convertQuality?.value || 88))) / 100;
  const maxWidthRaw = Number(convertMaxWidth?.value || 0);
  const filter = convertFilter?.value || "none";

  const srcW = studioSourceImage.naturalWidth || studioSourceImage.width;
  const srcH = studioSourceImage.naturalHeight || studioSourceImage.height;
  const targetW = maxWidthRaw >= 32 && maxWidthRaw < srcW ? Math.round(maxWidthRaw) : srcW;
  const targetH = Math.max(1, Math.round((srcH * targetW) / srcW));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  if (format === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.filter = filter;
  ctx.drawImage(studioSourceImage, 0, 0, targetW, targetH);

  studioConvertedExt = format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp";

  canvas.toBlob(
    (blob) => {
      if (!blob) return;
      studioConvertedBlob = blob;

      const reader = new FileReader();
      reader.onload = () => {
        studioConvertedDataUrl = String(reader.result || "");
        studioPreviewImg.src = studioConvertedDataUrl;
        studioPreviewImg.hidden = false;
        const placeholder = studioPreviewBox?.querySelector(".muted-note");
        if (placeholder) placeholder.hidden = true;
      };
      reader.readAsDataURL(blob);

      const origKb = studioSourceFile ? Math.round(studioSourceFile.size / 1024) : 0;
      const outKb = Math.max(1, Math.round(blob.size / 1024));
      const diffPct = origKb > 0 ? Math.round(((origKb - outKb) / origKb) * 100) : 0;
      const diffLabel = diffPct >= 0 ? `${diffPct}% smaller` : `${Math.abs(diffPct)}% larger`;

      studioImageStats.textContent = `${targetW} × ${targetH} px · ${format.replace("image/", "").toUpperCase()} · ${outKb} KB (${diffLabel} vs ${origKb} KB original)`;

      if (downloadConvertedBtn) downloadConvertedBtn.disabled = false;
      if (analyzeConvertedBtn) analyzeConvertedBtn.disabled = false;
    },
    format,
    quality
  );
}

studioImageInput?.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  studioSourceFile = file;

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      studioSourceImage = img;
      renderConvertedStudioImage();
    };
    img.src = String(reader.result || "");
  };
  reader.readAsDataURL(file);
});

convertQuality?.addEventListener("input", () => {
  if (qualityVal) qualityVal.textContent = convertQuality.value;
  if (studioSourceImage) renderConvertedStudioImage();
});

[convertFormat, convertMaxWidth, convertFilter].forEach((el) => {
  el?.addEventListener("change", () => {
    if (studioSourceImage) renderConvertedStudioImage();
  });
});

downloadConvertedBtn?.addEventListener("click", () => {
  if (!studioConvertedBlob) return;
  const baseName = (studioSourceFile?.name || "aswik-image").replace(/\.[^.]+$/, "");
  const objUrl = URL.createObjectURL(studioConvertedBlob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = `${baseName}-aswik.${studioConvertedExt}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
});

analyzeConvertedBtn?.addEventListener("click", () => {
  if (!studioConvertedDataUrl) return;
  const format = convertFormat?.value || "image/webp";
  const baseName = (studioSourceFile?.name || "studio-image").replace(/\.[^.]+$/, "");
  attachImageDataUrl(studioConvertedDataUrl, format, `${baseName}.${studioConvertedExt}`);
  switchWorkspace("chat");
  input?.focus();
});

/* =====================================================
   12. EXPORT MARKDOWN, DIALOGS, CLEAR CHAT, SEARCH & KEYS
===================================================== */

exportChatBtn?.addEventListener("click", () => {
  const session = getActiveSession();
  if (!session.messages.length) {
    addMessageToUI({
      who: "assistant",
      text: "Send at least one message before exporting a Markdown transcript.",
      metaLabel: "Export notice"
    }, false);
    return;
  }

  const lines = [
    `# ${session.title}`,
    `Exported from ASWIK AI (Created by Aswik Singh)`,
    ""
  ];
  for (const m of session.messages) {
    lines.push(`## ${m.who === "user" ? "YOU" : "ASWIK AI"}`);
    lines.push(m.text);
    if (Array.isArray(m.sources) && m.sources.length) {
      lines.push("");
      lines.push("**Sources:**");
      for (const s of m.sources) {
        lines.push(`- [${s.title || s.url}](${s.url})`);
      }
    }
    lines.push("");
  }

  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const objUrl = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = `aswik-ai-${dateStamp}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
});

function openDialog(dialogId) {
  closeSidebar();
  const dialog = document.getElementById(dialogId);
  if (!dialog) return;

  if (typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function closeDialog(dialogId) {
  const dialog = document.getElementById(dialogId);
  if (!dialog) return;
  if (dialogId === "codePreviewDialog" && codePreviewFrame) {
    codePreviewFrame.srcdoc = "";
  }

  if (typeof dialog.close === "function") {
    if (dialog.open) dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

document.querySelectorAll(".app-dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      closeDialog(dialog.id);
    }
  });
});

document.querySelectorAll("[data-open-dialog]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.getAttribute("data-open-dialog");
    if (targetId) openDialog(targetId);
  });
});

document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.getAttribute("data-close-dialog");
    if (targetId) closeDialog(targetId);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeSidebar();
  }
});

$("#aboutBtn")?.addEventListener("click", () => openDialog("aboutDialog"));
$("#howItWorksBtn")?.addEventListener("click", () => openDialog("architectureDialog"));
$("#disclaimerBtn")?.addEventListener("click", () => openDialog("disclaimerDialog"));

clearChatBtn?.addEventListener("click", () => {
  if (busy) return;
  const session = getActiveSession();
  session.messages = [];
  session.title = "New Conversation";
  renderSessionList();
  renderActiveSessionChat();
  closeSidebar();
  input?.focus();
});

sendBtn?.addEventListener("click", () => {
  sendMessage();
});

input?.addEventListener("input", updateComposerIndicators);

input?.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

$("#searchForm")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const searchInput = $("#searchInput");
  const query = searchInput?.value.trim();
  if (!query) return;

  if (!navigator.onLine) {
    addMessageToUI({
      who: "assistant",
      text: "Live web search requires an active internet connection.",
      metaLabel: "Offline notice"
    }, false);
    return;
  }

  const targetUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  const win = window.open(targetUrl, "_blank", "noopener,noreferrer");
  if (!win) {
    addMessageToUI({
      who: "assistant",
      text: "Your browser blocked opening the search tab. Please allow pop-ups for this site or copy your query directly into Google.",
      metaLabel: "Search notice"
    }, false);
  }
  if (searchInput) searchInput.value = "";
  closeSidebar();
});

document.querySelectorAll("[data-query]").forEach((button) => {
  button.addEventListener("click", () => {
    const question = button.getAttribute("data-query");
    const targetMode = button.getAttribute("data-set-mode");
    if (targetMode) {
      const session = getActiveSession();
      session.mode = targetMode;
      syncModeButtons(targetMode);
    }
    if (question) sendMessage(question);
  });
});

/* =====================================================
   13. CONNECTIVITY, PWA INSTALL & SERVICE WORKER
===================================================== */

function updateConnectivityUI() {
  const online = navigator.onLine;
  if (offlineBanner) {
    offlineBanner.hidden = online;
  }
  if (connectionStatus) {
    connectionStatus.textContent = online ? "Online" : "Offline (Cached UI)";
    connectionStatus.classList.toggle("is-offline", !online);
  }
}

window.addEventListener("online", updateConnectivityUI);
window.addEventListener("offline", updateConnectivityUI);
updateConnectivityUI();

function setupPWAInstall() {
  if (!installBtn) return;

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    installBtn.hidden = true;
    return;
  }

  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installBtn.textContent = "Install App";
    installBtn.hidden = false;
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installBtn.hidden = true;
  });

  if (isIOS) {
    installBtn.textContent = "Install on iOS";
    installBtn.hidden = false;
  }

  installBtn.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === "accepted") {
        installBtn.hidden = true;
      }
      deferredInstallPrompt = null;
      return;
    }

    if (isIOS) {
      openDialog("iosInstallDialog");
    }
  });
}

setupPWAInstall();

if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
  let swReloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (swReloaded) return;
    swReloaded = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then((registration) => {
        registration.update().catch(() => {});
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              worker.postMessage({ type: "SKIP_WAITING" });
            }
          });
        });
      })
      .catch((err) => {
        console.warn("Service worker registration skipped:", err);
      });
  });
}

/* =====================================================
   14. LIVE INDIA STANDARD TIME CLOCK & INIT
===================================================== */

(function initClock() {
  if (!clockEl) return;

  const formatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });

  function updateClock() {
    clockEl.textContent = formatter.format(new Date());
  }

  updateClock();
  setInterval(updateClock, 1000);
})();

renderSessionList();
renderActiveSessionChat();
updateComposerIndicators();
