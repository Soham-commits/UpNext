// Parse documents locally. Only the reviewed profile and selected document are saved.
import { matchesLocation, trim } from "./domain.js";
import { uploadMB } from "./environment.js";
const maxSize = uploadMB * 1024 * 1024;
export function extract(text) {
  const normalized = text
    .replace(/\u0000/g, "")
    .replace(/\r/g, "\n")
    .slice(0, 140000);
  const lines = normalized.split("\n").map(trim).filter(Boolean);
  const email = normalized.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
  const phone = Array.from(
    normalized.matchAll(/(?:^|[^\d])(\+?\d[\d ()-]{7,17}\d)(?!\d)/g),
    (match) => match[1],
  ).find((number) => {
    const digits = number.replace(/\D/g, "");
    return digits.length >= 9 && digits.length <= 15 && !/^(?:19|20)\d{2} *- *(?:19|20)\d{2}$/.test(number);
  });
  const github = normalized.match(/github\.com\/[A-Za-z\d-]+/i)?.[0];
  const linkedin = normalized.match(/linkedin\.com\/in\/[^\s,|)]+/i)?.[0];
  const name = lines
    .slice(0, 4)
    .map((l) => l.split(/[|•]/)[0].trim())
    .find(
      (l) =>
        /^\p{L}[\p{L}\p{M} .’'-]{1,65}$/u.test(l) &&
        l.split(/\s+/).length <= 5 &&
        !/^(curriculum|resume|résumé|about|profile|contact|education|summary|experience|skills|cv)\b/i.test(
          l,
        ),
    );
  const fields = {
    name,
    email,
    phone,
    github: github && "https://" + github,
    linkedin: linkedin && "https://" + linkedin,
  };
  const headers =
    /^(?:professional |personal |work |employment |relevant |technical |career |key |core |academic )?(summary|experience|history|skills|education|profile|projects|languages|awards|interests|certifications|achievements|qualifications|references|contact|objective)\s*(?::\s*(.*))?$/i;
  let section = "";
  for (const line of lines) {
    const hit = line.match(headers);
    if (hit) {
      section =
        {
          summary: "summary",
          profile: "summary",
          experience: "experience",
          projects: "experience",
          history: "experience",
          education: "education",
          skills: "skills",
        }[hit[1].toLowerCase()] || "";
    }
    const content = hit ? hit[2] : line;
    if (section && content)
      fields[section] = [fields[section], content]
        .filter(Boolean)
        .join(section === "skills" ? ", " : "\n")
        .slice(0, { skills: 600, experience: 8000, education: 4000 }[section] || 2400);
  }
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => !!v));
}
// Common questions the résumé already answers. Anything with two possible
// answers is left out, and the person checks the rest before it is saved.
export function commonFrom(profile, now = new Date()) {
  const found = {};
  const lines = (text) =>
    (text || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  const pieces = (line) =>
    line
      .split(/\s*[|•·,;()]\s*|\s+[–—-]\s+|\t+|\s{3,}|\s+(?:at|@)\s+/)
      .map((part) => part.replace(/^[-–—*•\s]+|[-–—\s]+$/g, ""))
      .filter((part) => part.length > 1);
  const only = (list) => (new Set(list).size === 1 ? list[0] : "");
  if (profile.city && matchesLocation(profile.city, "India")) found.country = "India";
  const school = /\b(?:high school|secondary|hsc|ssc|cbse|icse|10th|12th|class (?:x|xii|10|12))\b/i;
  const studies = lines(profile.education).filter((line) => !school.test(line));
  found.college = only(
    studies
      .flatMap(pieces)
      .filter((part) => /\b(?:university|college|institute)\b/i.test(part) && part.length < 120),
  );
  const degrees = studies
    .flatMap(pieces)
    .filter(
      (part) =>
        /^(?:b\.? ?tech|b\.?e\.?|b\.? ?sc|b\.? ?com|b\.?a\.?|bba|bca|m\.? ?tech|m\.? ?sc|m\.? ?com|mba|mca|ph\.?d|bachelor|master|diploma)\b/i.test(
          part,
        ) && part.length < 120,
    );
  found.degree = only(degrees);
  const years = studies.join(" ").match(/\b(?:19|20)\d\d\b/g) || [];
  if (found.degree && found.college && years.length && years.length <= 2)
    found.graduation = String(Math.max(...years.map(Number)));
  // One job marked as current, written as a title and a company.
  const work = lines(profile.experience);
  const current = work.filter(
    (line) => /\b(?:present|current|ongoing)\b/i.test(line) && /\b(?:19|20)\d\d\b/.test(line),
  );
  if (current.length === 1) {
    const dates =
      /\(?\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? )?(?:19|20)\d\d\s*(?:[-–—]|to)\s*(?:present|current|ongoing)\b\)?/i;
    const at = work.indexOf(current[0]);
    const own = pieces(current[0].replace(dates, ""));
    const parts = own.length ? own : at ? pieces(work[at - 1]) : [];
    const role =
      /\b(?:engineer|developer|intern|manager|analyst|designer|director|lead|head|executive|consultant|associate|assistant|officer|teacher|nurse|accountant|recruiter|specialist|coordinator|administrator|architect|scientist|writer|editor|representative|founder|trainee|student)\b/i;
    const titles = parts.filter((part) => role.test(part));
    if (parts.length === 2 && titles.length === 1) {
      found.title = titles[0];
      found.company = parts.find((part) => part !== titles[0]);
    }
  }
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value));
}
export async function plainText(file) {
  if (/\.txt$/i.test(file.name)) return file.text();
  const data = new Uint8Array(await file.arrayBuffer());
  if (/\.docx$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import("fflate");
    const xml = unzipSync(data, {
      filter: (e) => e.name === "word/document.xml" && e.originalSize < 8000000,
    })["word/document.xml"];
    if (!xml) throw Error();
    const doc = new DOMParser().parseFromString(strFromU8(xml), "application/xml");
    return [...doc.getElementsByTagNameNS("*", "p")].map((p) => p.textContent).join("\n");
  }
  const [pdfjs, { default: workerSrc }] = await Promise.all([
    import("pdfjs-dist/build/pdf.mjs"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  const task = pdfjs.getDocument({ data, useSystemFonts: true, isEvalSupported: false });
  try {
    const pdf = await task.promise;
    let text = "";
    for (let n = 1; n <= Math.min(pdf.numPages, 12); n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      text += items.map((x) => (x.str || "") + (x.hasEOL ? "\n" : " ")).join("") + "\n";
      if (text.length > 140000) break;
    }
    return text;
  } finally {
    await task.destroy();
  }
}
export function encodeFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({ name: file.name, size: file.size, content: reader.result.split(",")[1] });
    reader.onerror = () => reject(new Error("Couldn’t open this file. Try another copy."));
    reader.readAsDataURL(file);
  });
}
export async function readResume(file) {
  if (!file || !/\.(pdf|docx|txt)$/i.test(file.name) || !file.size || file.size > maxSize)
    throw Error(`Choose a PDF, DOCX or TXT file up to ${uploadMB} MB.`);
  const document = await encodeFile(file);
  const text = await plainText(file).catch(() => "");
  const fields = text ? extract(text) : {};
  return {
    document: { ...document, text: text.slice(0, 20000) },
    fields,
    note: Object.keys(fields).length
      ? "Review the details we found before saving."
      : "We couldn’t read any details. You can still keep this file and fill them in yourself.",
  };
}
