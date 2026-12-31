// Search landing pages for each profession, plus robots.txt and the sitemap.
// Counts are a dated snapshot of the same boards the app searches. Update
// them together with `checked`, never by estimate.
import { readFileSync } from "node:fs";

export const site = "https://upnext-in.vercel.app";
const checked = "31 December 2026";
const modified = "2026-12-31";

export const pages = [
  {
    slug: "sales",
    name: "Sales",
    title: "Sales Jobs in India: Executive to Sales Director",
    description:
      "Search live sales jobs in India, from sales executive and telecaller to area sales manager and head of sales. Free, with every application tracked.",
    intro:
      "Sales titles change from one company to the next. One employer’s business development manager is another’s account executive. UpNext reads them as neighbours, so a search for one shows you the others and tells you why.",
    count: 1267,
    noun: "sales and business development openings",
    employers: ["Paytm Payments Services", "AccorHotel", "H&M Group", "Eurofins", "Weekday AI", "PhonePe", "Sika"],
    roles: ["Sales executive", "Sales manager", "Area sales manager", "Business development manager", "Key account manager", "Inside sales", "Telecaller", "Head of sales"],
    tips: [
      "Search BDM, BDE or BDA if that’s how you know the job. UpNext reads the short forms.",
      "Leave pay blank at first. Many sales listings don’t state the fixed and variable split, and a pay filter hides them from exact matches.",
      "Add a city. Field roles are usually tied to a territory, while inside sales is more often remote.",
    ],
  },
  {
    slug: "managers",
    name: "Managers",
    title: "Manager Jobs in India: Operations, Project & General",
    description:
      "Find operations, project, program and general manager jobs in India. UpNext ranks close matches by seniority, so you don’t wade through junior roles.",
    intro:
      "Searching for “manager” alone returns everything from a product manager to a kitchen manager. Name the area you run, and UpNext puts jobs at your level first and leaves internships out.",
    count: 518,
    noun: "operations, project, program and general manager openings",
    employers: ["Amazon", "Turner & Townsend", "Paytm Payments Services", "Bosch Group", "AECOM", "Assystem"],
    roles: ["Operations manager", "Project manager", "Program manager", "General manager", "Product manager", "Supply chain manager", "Store manager", "Branch manager"],
    tips: [
      "Use two or three titles separated by commas, such as Operations manager, General manager.",
      "GM, DGM and AGM are read as general manager, deputy general manager and assistant general manager.",
      "Check the stated team size and reporting line in the description. The word manager covers very different jobs.",
    ],
  },
  {
    slug: "directors",
    name: "Directors & executives",
    title: "Director Jobs in India: VP, Head & CXO Roles",
    description:
      "Search director, vice president, head of department and CXO jobs in India. UpNext matches leadership titles however the employer writes them.",
    intro:
      "The same leadership job can be called Sales Director, Head of Sales or VP Sales. UpNext treats those as the same level, ranks them first and filters out assistant and “office of the CEO” roles that only mention the title.",
    count: 471,
    noun: "director, vice president, head and chief officer openings",
    employers: ["AccorHotel", "WPP Media", "Paytm Payments Services", "AECOM", "Weekday AI", "Portage Point Partners"],
    roles: ["Director", "Managing director", "Vice president", "Sales director", "Finance director", "Director of operations", "Marketing director", "CEO"],
    tips: [
      "Add your function. Finance director finds heads of finance and CFO roles, while Director alone covers every field.",
      "Short forms work: CEO, CFO, CTO, COO, CMO, VP and GM.",
      "Many senior searches are run privately by recruiters and never reach a public careers page. Use UpNext alongside your network.",
    ],
  },
  {
    slug: "marketing",
    name: "Marketing",
    title: "Marketing Jobs in India: Digital, Brand & Content",
    description:
      "Browse live marketing jobs in India: digital marketing, brand, SEO, social media and content. Compare roles and track each application for free.",
    intro:
      "Marketing covers performance, brand, content and communications. Search the specialism you want and UpNext also shows related openings with a clear label.",
    count: 349,
    noun: "marketing, brand, content and social media openings",
    employers: ["Lokal App", "AccorHotel", "Weekday AI", "OLIVER APAC", "Amazon", "Intuitive"],
    roles: ["Digital marketing", "Marketing manager", "Brand manager", "Content writer", "Social media", "SEO", "Growth", "Marketing director"],
    tips: [
      "Try both the channel and the title. Performance marketing and Digital marketing often describe the same work.",
      "Put tools such as Google Ads in Keywords. That searches the description as well as the title.",
      "Keep a portfolio link in your profile so it’s ready when a form asks.",
    ],
  },
  {
    slug: "finance",
    name: "Finance & accounting",
    title: "Finance & Accounting Jobs in India",
    description:
      "Find accountant, audit, tax, banking and finance manager jobs in India from company career pages. Free to search, no sign-up needed to browse.",
    intro:
      "From accounts executive to CFO, finance jobs sit inside almost every company, not just banks. UpNext searches employers across industries in one go.",
    count: 429,
    noun: "finance, accounting, audit, tax and banking openings",
    employers: ["Amazon", "AccorHotel", "LILT", "Weekday AI", "Volga Partners", "Bosch Group", "Capco"],
    roles: ["Accountant", "Chartered accountant", "Finance manager", "Financial analyst", "Auditor", "Relationship manager", "Banker", "CFO"],
    tips: [
      "Add Chartered accountant or CA as a keyword to find roles that ask for the qualification.",
      "Shared service centres often use titles such as Record to Report or Accounts Payable. Search those too.",
      "Pay not listed means the employer left it out. Ask the recruiter for the range before you spend time on forms.",
    ],
  },
  {
    slug: "hr",
    name: "HR & recruitment",
    title: "HR Jobs in India: Recruiter to HR Manager",
    description:
      "Search HR executive, recruiter, talent acquisition and HR manager jobs in India. Save roles, prepare applications and track follow-ups for free.",
    intro:
      "HR teams advertise as People, Talent or Human Resources. UpNext reads HR and Human Resources as one, and groups recruiting and people operations nearby.",
    count: 268,
    noun: "HR, recruiting and talent acquisition openings",
    employers: ["Paytm", "Amazon", "Mercor", "Volga Partners", "Bosch Group", "Syngenta Group"],
    roles: ["HR executive", "HR manager", "Recruiter", "Talent acquisition", "HR business partner", "Payroll", "HR director"],
    tips: [
      "Use Recruiter for agency and in-house hiring roles, and HR for generalist work.",
      "Payroll jobs often sit in finance. Search for both.",
      "Set a daily search if you’re moving soon. Recruiting roles can close quickly.",
    ],
  },
  {
    slug: "customer-service",
    name: "Customer service",
    title: "Customer Service Jobs in India: Support & BPO",
    description:
      "Find customer support, customer care, call centre and customer success jobs in India. See what each job asks for before you apply.",
    intro:
      "Customer care, support and success overlap, but shifts and targets differ. UpNext lists them together and keeps the employer’s description one tap away.",
    count: 174,
    noun: "customer support, service and success openings",
    employers: ["NielsenIQ", "Dozee", "Amazon", "Apna", "Truecaller", "Together AI"],
    roles: ["Customer service", "Customer support", "Customer care executive", "Call center", "Telecaller", "Customer success"],
    tips: [
      "Check for night shifts and language requirements in the description.",
      "Customer success jobs usually manage existing accounts and may carry renewal targets.",
      "A genuine employer won’t ask you to pay for an interview or training.",
    ],
  },
  {
    slug: "hospitality",
    name: "Hotels & hospitality",
    title: "Hotel Jobs in India: Chef, Front Office & More",
    description:
      "Browse hotel jobs in India: chef, front office, housekeeping, food and beverage service and hotel management, straight from the employer’s listings.",
    intro:
      "Hotel listings are full of short forms. GSA means guest service associate and F&B means food and beverage. Search the everyday word, such as waiter or receptionist, and UpNext finds the hotel’s version.",
    count: 237,
    noun: "hotel, kitchen and guest service openings",
    employers: ["AccorHotel, including Novotel, Mercure and Fairmont properties"],
    roles: ["Chef", "Cook", "Waiter", "Receptionist", "Housekeeping", "Front office", "Hotel manager", "Event manager"],
    tips: [
      "Search by city. Hotels post each property’s jobs separately.",
      "Kitchen titles follow the brigade: commis, demi chef, chef de partie, sous chef, executive chef.",
      "Most current hospitality listings on UpNext come from one hotel group, so check local hotels directly too.",
    ],
  },
  {
    slug: "healthcare",
    name: "Healthcare",
    title: "Healthcare Jobs in India: Nursing, Clinical & Lab",
    description:
      "Search nursing, clinical, medical, pharmacy and laboratory jobs in India. Review registration requirements and track applications in one place.",
    intro:
      "UpNext searches company career pages, so its healthcare listings lean towards clinical research, medical devices, laboratories and health startups.",
    count: 69,
    noun: "nursing, clinical, medical and pharmacy openings",
    employers: ["Intuitive", "2070 Health", "Volga Partners", "AbbVie", "EVERSANA", "Truveta"],
    roles: ["Nurse", "Doctor", "Pharmacist", "Lab technician", "Clinical research", "Medical"],
    tips: [
      "Hospital wards often hire through their own sites. Paste a listing into your tracker to keep everything together.",
      "Check the registration or licence the employer requires before you prepare an application.",
      "Clinical research and medical affairs can suit clinicians who want to leave shift work.",
    ],
  },
  {
    slug: "teaching",
    name: "Teaching & training",
    title: "Teaching Jobs in India: Teacher, Tutor & Trainer",
    description:
      "Find teacher, tutor, corporate trainer and academic jobs in India. UpNext shows close matches with the reason, so a narrow search still helps.",
    intro:
      "Few schools publish jobs on the boards UpNext reads. What you’ll find here is mostly tutoring, corporate training, academic and education company work.",
    count: 67,
    noun: "teaching, training and academic openings",
    employers: ["MSX International", "Weekday AI", "Busuu", "Mercor", "Amazon", "Paytm"],
    roles: ["Teacher", "Tutor", "Trainer", "Professor", "Academic", "Curriculum"],
    tips: [
      "Include Trainer. Corporate training uses the same skills and appears more often.",
      "Try remote roles as well as your city. Online tutoring rarely depends on location.",
      "Add school jobs you find elsewhere to your tracker, so follow-ups stay in one place.",
    ],
  },
  {
    slug: "technology",
    name: "Software & data",
    title: "Software & Data Jobs in India",
    description:
      "Search software engineer, web developer, data analyst and DevOps jobs in India. UpNext reads developer, engineer, SDE and SWE as the same job.",
    intro:
      "SDE, SWE, software developer and software engineer are the same job with four names. UpNext reads all of them, and offers related stacks when an exact search runs short.",
    count: 1303,
    noun: "software engineering, data and DevOps openings",
    employers: ["Amazon", "Brillio", "Eurofins", "Bosch Group", "Zscaler", "Okta", "PhonePe"],
    roles: ["Software engineer", "Web developer", "Frontend developer", "Full stack developer", "Data analyst", "Data scientist", "DevOps engineer", "CTO"],
    tips: [
      "Put languages and frameworks in Keywords. Employers don’t always name them in the title.",
      "Remote roles open across India also appear when you search one city.",
      "Link your GitHub profile to fill in public details once.",
    ],
  },
  {
    slug: "engineering",
    name: "Civil & mechanical",
    title: "Civil & Mechanical Engineering Jobs in India",
    description:
      "Find civil, site, structural, mechanical and electrical engineering jobs in India. Compare requirements and track every application for free.",
    intro:
      "Site and design work use different titles for the same discipline. A civil engineer search on UpNext also looks at site, geotechnical, structural and BIM roles.",
    count: 228,
    noun: "civil, site, mechanical and electrical engineering openings",
    employers: ["AECOM", "Assystem", "PhonePe", "Ramboll", "Bosch Group", "Egis"],
    roles: ["Civil engineer", "Site engineer", "Mechanical engineer", "Electrical engineer", "Quality manager", "Production manager", "Electrician", "Technician"],
    tips: [
      "Add software such as Revit or AutoCAD as a keyword.",
      "Check whether the job is at a site, an office or both. Location alone may not say.",
      "Design consultancies and contractors describe similar work differently, so read past the title.",
    ],
  },
  {
    slug: "design",
    name: "Design & creative",
    title: "Design Jobs in India: Graphic, UX & Video",
    description:
      "Browse graphic design, UI/UX, interior design and video editing jobs in India. Keep your portfolio and applications together with UpNext.",
    intro:
      "Designer can mean a brand, an app, a building or a bridge. UpNext keeps visual, interior and engineering design apart when it suggests related roles.",
    count: 498,
    noun: "design and video openings, including engineering design",
    employers: ["Assystem", "AECOM", "Ramboll", "Bosch Group", "Egis", "Renesas Electronics"],
    roles: ["Graphic designer", "UI designer", "UX designer", "Product designer", "Interior designer", "Video editor", "Photographer"],
    tips: [
      "Search the exact discipline. Designer on its own includes engineering design.",
      "Keep one public portfolio link in your profile.",
      "Ask whether a design task is paid before you spend a weekend on it.",
    ],
  },
  {
    slug: "internships",
    name: "Internships",
    title: "Internships in India: Paid, Remote & Summer",
    description:
      "Search live internships in India by role, city and start month. See stated stipends and eligibility, then track applications with UpNext for free.",
    intro:
      "Filter by start month and graduation year to skip internships you can’t take. UpNext reads both from the listing when the employer states them.",
    count: 480,
    noun: "internships",
    employers: ["employers on Unstop, Himalayas and Amazon, plus company career pages"],
    roles: ["Marketing intern", "Software engineer intern", "HR intern", "Finance intern", "Sales intern", "Design intern", "Data analyst intern"],
    query: "&type=Internship",
    tips: [
      "Set your preferred start month. Internships that mention it move to the top.",
      "Check the graduation year in the eligibility section before you apply.",
      "Never pay a fee to secure an internship.",
    ],
  },
];

const escape = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const search = (role, extra = "") =>
  escape("/app/?role=" + encodeURIComponent(role) + "&location=India" + extra + "#jobs");
const list = (items) => new Intl.ListFormat("en", { type: "conjunction" }).format(items);

function layout({ path, title, description, crumbs, body }) {
  const url = site + path;
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(([name, at], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: site + at,
    })),
  };
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#f5f5f7" />
    <title>${escape(title)} | UpNext</title>
    <meta name="description" content="${escape(description)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="UpNext" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${site}/share.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/upnext.svg" />
    <link rel="stylesheet" href="/jobs/page.css" />
    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
  </head>
  <body>
    <header>
      <a class="brand" href="/"><img src="/upnext.svg" width="28" height="28" alt="" />UpNext</a>
      <nav aria-label="Main"><a href="/jobs/">All professions</a><a class="pill" href="/app/">Get started</a></nav>
    </header>
    <main>
      <nav class="crumbs" aria-label="Breadcrumb">${crumbs
        .map(([name, at], i) =>
          i < crumbs.length - 1 ? `<a href="${at}">${escape(name)}</a> / ` : `<span>${escape(name)}</span>`,
        )
        .join("")}</nav>
${body}
    </main>
    <footer>
      <p>UpNext is a free, open-source job search app. Employers supply the listings.</p>
      <a href="/">About UpNext</a><a href="/jobs/">Jobs by profession</a><a href="/app/#jobs">Live jobs</a>
    </footer>
  </body>
</html>
`;
}

function rolePage(page) {
  const others = pages.filter((p) => p !== page);
  const all = page.query ? "/app/?location=India" + escape(page.query) + "#jobs" : search(page.roles.slice(0, 4).join(", "));
  return layout({
    path: `/jobs/${page.slug}/`,
    title: page.title,
    description: page.description,
    crumbs: [["UpNext", "/"], ["Jobs", "/jobs/"], [page.name, `/jobs/${page.slug}/`]],
    body: `      <h1>${escape(page.title)}</h1>
      <p class="lead">${escape(page.intro)}</p>
      <p><a class="pill large" href="${all}">See live jobs</a></p>
      <p class="fact">When we checked on ${checked}, UpNext found <b>${page.count}</b> ${escape(page.noun)} in India. Listings came from ${escape(list(page.employers))}${page.employers.length > 1 ? ", among others" : ""}. The live search shows today’s number.</p>
      <h2>Search by title</h2>
      <ul class="links">${page.roles.map((role) => `<li><a href="${search(role, page.query && "&type=Internship")}">${escape(role)}</a></li>`).join("")}</ul>
      <h2>Get better results</h2>
      <ul>${page.tips.map((tip) => `<li>${escape(tip)}</li>`).join("")}</ul>
      <h2>How UpNext helps</h2>
      <ol>
        <li><b>Search once.</b> UpNext checks public company job boards together and links to the original listing.</li>
        <li><b>See why it fits.</b> Each job shows what matches and what to confirm. Close matches say why they’re there.</li>
        <li><b>Apply and keep track.</b> Prepare an application, review every answer, and set follow-up reminders.</li>
      </ol>
      <h2>Other professions</h2>
      <ul class="links">${others.map((p) => `<li><a href="/jobs/${p.slug}/">${escape(p.name)}</a></li>`).join("")}</ul>`,
  });
}

const hub = () =>
  layout({
    path: "/jobs/",
    title: "Jobs in India by Profession",
    description:
      "Browse live jobs in India by profession, from sales, HR and hospitality to software, management and director roles. Free, with no sign-up to browse.",
    crumbs: [["UpNext", "/"], ["Jobs", "/jobs/"]],
    body: `      <h1>Jobs in India by profession</h1>
      <p class="lead">Every profession and every level, from a first internship to the boardroom. Choose a field, or search any title in the app.</p>
      <p><a class="pill large" href="/app/?location=India#jobs">Search all jobs</a></p>
      <ul class="cards">${pages
        .map((p) => `<li><a href="/jobs/${p.slug}/"><b>${escape(p.name)}</b><span>${escape(list(p.roles.slice(0, 3)))}</span></a></li>`)
        .join("")}</ul>
      <p class="fact">On ${checked}, UpNext found 13,356 openings in India across the job boards it checks. 2,134 were listed as remote.</p>`,
  });

// Public by design: proves to Bing and other IndexNow engines that we own the site.
const indexNow = "fb876046eaf441eda9f6ccdcf0e09392";
const plain = "text/plain; charset=utf-8";
const html = "text/html; charset=utf-8";
export function staticPages() {
  const paths = ["/", "/jobs/", ...pages.map((p) => `/jobs/${p.slug}/`)];
  const files = {
    "robots.txt": [plain, `User-agent: *\nDisallow: /api/\n\nSitemap: ${site}/sitemap.xml\n`],
    [indexNow + ".txt"]: [plain, indexNow],
    "sitemap.xml": [
      "application/xml; charset=utf-8",
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
        .map((path) => `  <url><loc>${site}${path}</loc><lastmod>${modified}</lastmod></url>`)
        .join("\n")}\n</urlset>\n`,
    ],
    "jobs/page.css": ["text/css; charset=utf-8", readFileSync(new URL("../src/role-pages.css", import.meta.url), "utf8")],
    "jobs/index.html": [html, hub()],
  };
  for (const page of pages) files[`jobs/${page.slug}/index.html`] = [html, rolePage(page)];
  return files;
}

// Write the pages with the build, and serve the same ones in development.
export const rolePages = () => ({
  name: "upnext-role-pages",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = req.url.split("?")[0].slice(1);
      const file = staticPages()[path.endsWith("/") ? path + "index.html" : path];
      if (!file) return next();
      res.setHeader("Content-Type", file[0]);
      res.end(file[1]);
    });
  },
  generateBundle() {
    if (this.environment && this.environment.name !== "client") return;
    for (const [fileName, [, source]] of Object.entries(staticPages()))
      this.emitFile({ type: "asset", fileName, source });
  },
});
