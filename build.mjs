#!/usr/bin/env node
/*
 * build.mjs — generates index.html, the bilingual projects page for
 * https://younus-ms.github.io
 *
 * What it reads (all public):
 *   GET https://api.github.com/users/younus-ms/repos?type=public
 *        name, description, language, topics, default branch
 *   GET https://raw.githubusercontent.com/younus-ms/<repo>/<branch>/README.md
 *        the Arabic and English project name and one-line description
 *
 * Usage:  node build.mjs
 *         GITHUB_TOKEN=... node build.mjs      (raises the API rate limit)
 *
 * No dependencies. Node 18+ (global fetch).
 */

import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OWNER = 'younus-ms';
const SITE = 'https://younus-ms.github.io';
const TOKEN = process.env.GITHUB_TOKEN || '';

/* Repositories that are not projects: the account's profile README and this
 * Pages repository itself. */
const NOT_A_PROJECT = new Set(['younus-ms', 'younus-ms.github.io']);

/* Names and groups that the automatic rules cannot get right, usually because
 * the README has no clean Arabic heading or no topics yet. Keys are repo names.
 * Add an entry here when a new repo lands in the wrong place or shows a
 * half-English name. */
const OVERRIDES = {
  mishi: { nameAr: 'مِشية', nameEn: 'Mishi' },
  'world-bank-development-indicators': { nameAr: 'البنك الدولي — مؤشرات التنمية' },
  europeana: { nameAr: 'يوروبيانا', nameEn: 'Europeana' },
  'java-development-lab': { nameAr: 'مختبر تدريب جافا' },
  minisiem: { nameAr: 'ميني سيم', nameEn: 'MiniSIEM' },
  'secure-coding': { nameAr: 'استوديو الكود الآمن', nameEn: 'SecureCode Studio' },
  'natural-earth-map-data': { nameAr: 'بيانات الخرائط الطبيعية', nameEn: 'Natural Earth map data' },
  'nasa-ceres-top-of-atmosphere-radiation': { nameAr: 'توازن الإشعاع الأرضي — ناسا', nameEn: 'NASA CERES radiation balance' },
  'sportsr-sports-and-athletics-datasets': { group: 'data', nameAr: 'بيانات الرياضة والألعاب', nameEn: 'sportsR' },
  'ember-electricity': { nameAr: 'إمبر — كهرباء العالم', nameEn: 'Ember electricity data' },
  'unicef-open-data': { nameAr: 'أطفال مصر والعالم — يونيسف', nameEn: 'UNICEF open data' },
  zenodo: { nameAr: 'مستودع زينودو', nameEn: 'Zenodo' },
  'agent-office-plan': { nameAr: 'خطة عمل Agent Office', nameEn: 'Agent Office Plan' },
  premo: { nameAr: 'PreMo — تجهيز بيانات', nameEn: 'PreMo data preparation' },
  'lab-shield-linux': { nameAr: 'معمل ودرع لينكس', nameEn: 'Lab and Shield Linux' },
  'ai-ml-lab': { nameEn: 'AI / ML Lab' },
  'moore-law-lab': { nameAr: 'معمل قانون مور', nameEn: "Moore's Law Lab" },
  'dive-sub-lab': { nameEn: 'Diving and Submarine Lab' },
  'h01-brain-cube': { nameAr: 'مكعب المليمتر', nameEn: 'H01 brain cube' },
  'mishi-android': { nameAr: 'مِشي — تطبيق أندرويد', nameEn: 'Mishi Android app' },
  'copernicus-global-climate-change-indicators': { nameEn: 'Copernicus climate change indicators' },
  'dataversenl-dataset-inventory': { nameEn: 'DataverseNL dataset inventory' },
  'dryad-7t-ex-vivo-brain-mri-dataset': { nameEn: 'Dryad 7T ex vivo brain MRI' },
  'esa-cci-greenhouse-gases-co2-and-ch4': { nameEn: 'ESA CCI greenhouse gases: CO2 and CH4' },
  'google-earth-engine-data-catalog': { nameEn: 'Google Earth Engine data catalog' },
  'mobility-database-gtfs': { nameEn: 'Mobility Database GTFS' },
  'qatar-digital-library': { nameEn: 'Qatar Digital Library' },
  'qnl-arabic-ocr-corpus': { nameEn: 'QNL Arabic OCR corpus' },
  're3data-research-data-repository-registry': { nameEn: 're3data research data repository registry' },
  'un-population-division-data-portal-api': { nameEn: 'UN Population Division data portal' },
  'arab-development-portal-population-indicators': { nameEn: 'Arab Development Portal population indicators' },
  'egypt-idsc-data-dashboards': { nameEn: 'Egypt IDSC data dashboards' },
  'escwa-arab-population-and-housing-censuses': { nameEn: 'ESCWA Arab population and housing censuses' },
  'fao-giews-food-price-and-early-warning-data': { nameEn: 'FAO GIEWS food prices and early warning' },
  'mens-olympic-basketball-atlas': { nameEn: "Men's Olympic basketball atlas" },
  'nasa-earthdata-catalogue-atlas': { nameEn: 'NASA Earthdata catalogue atlas' },
  'nasa-nex-gddp-egypt-climate-projections': { nameEn: 'NASA NEX-GDDP-CMIP6 v2.0' },
  'nasa-gibs-imagery-atlas': { nameEn: 'NASA GIBS imagery atlas' },
  'un-population-census-datasets': { nameEn: 'UN Population census datasets' },
  'who-afro-data-portal': { nameEn: 'WHO AFRO data portal' },
  'who-egypt-health-overview': { nameEn: 'WHO Egypt health overview' },
  'gastat-saudi-open-data': { nameAr: 'البيانات المفتوحة السعودية', nameEn: 'GASTAT Saudi open data' },
  'who-health-gho': { nameEn: 'WHO global health observatory' },
  'gbd-results-ihme': { nameEn: 'GBD results (IHME)' },
  'egypt-ministry-of-electricity-statistics': { nameEn: 'Egypt Ministry of Electricity statistics' },
  'imf-data': { nameAr: 'صندوق النقد الدولي: مصر والعالم', nameEn: 'IMF data' },
  'gdelt-global-event-files': { nameAr: 'أحداث العالم (GDELT)' },
  'barec-10m-arabic-corpus': { nameAr: 'BAREC-10M: مدونة عربية' },
  'who-afro-dataset-catalogue': { nameAr: 'كتالوج بيانات الصحة لأفريقيا' },
  'camelbert-arabic-nlp-models': { nameAr: 'نماذج كامل للعربية', nameEn: 'CAMeLBERT Arabic NLP models' },
  'masader-arabic-nlp-catalogue': { nameAr: 'كتالوج مسادر', nameEn: 'Masader Arabic NLP catalogue' },
  'egypt-education-world-bank-api-and-unesco-uis-sdg-4': { nameAr: 'مؤشرات تعليم مصر', nameEn: 'Egypt education indicators' },
  'openstreetmap-egypt-extract-geofabrik': { nameAr: 'خرائط الشارع المفتوحة — مصر', nameEn: 'OpenStreetMap Egypt extract' },
  'amis-agricultural-market-data': {
    descAr: 'لقطة من قاعدة بيانات AMIS التي تنشرها الفاو: أربعة محاصيل — القمح والأرز والذرة وفول الصويا — لكل واحد ميزان كامل، و105 تحليلات مرقّمة في 12 قسمًا.',
    descEn: 'A snapshot of the FAO-published AMIS database: wheat, rice, maize and soybean, each with a full balance sheet, and 105 numbered analyses in 12 sections.',
  },
  'masader-arabic-nlp-catalogue': {
    descAr: 'تحليل كتالوج «مسادر» للبيانات العربية: 1,164 سجلاً ببياناتها الوصفية (اللهجة والشكل والحجم والترخيص والمهام والجهة والسنة)، و101 تحليل في ثمانية أقسام.',
    descEn: 'An analysis of the Masader catalogue of Arabic datasets: 1,164 records with full metadata (dialect, form, volume, licence, tasks, provider, year), and 101 analyses in eight sections.',
  },
  'egypt-education-world-bank-api-and-unesco-uis-sdg-4': {
    nameAr: 'مؤشرات تعليم مصر',
    nameEn: 'Egypt education indicators',
    descAr: 'مؤشرات تعليم مصر من واجهة البنك الدولي للتنمية وملف اليونسكو للهدف الرابع: 103 تحليلات مرقّمة في أحد عشر قسمًا عن الالتحاق وفجوة النوع.',
    descEn: 'Egypt education indicators from the World Bank development API and the UNESCO SDG 4 profile: 103 numbered analyses on enrolment and the gender gap.',
  },
};

/* Groups, in the order they appear on the page. */
const GROUPS = {
  data: {
    id: 'data',
    ar: 'تطبيقات تحليل البيانات المفتوحة',
    en: 'Open data analysis apps',
    blurbAr: 'تطبيقات تحلّل بيانات رسمية مفتوحة: كل رقم فيها معاد حسابه من الملفات الأصلية، وكل تحليل يطرح سؤالًا ويجيب عنه.',
    blurbEn: 'Apps that analyse official open data: every number is recomputed from the original files, and every analysis asks a question and answers it.',
  },
  apps: {
    id: 'apps',
    ar: 'تطبيقاتي وأدوات المحاكاة',
    en: 'My applications and simulators',
    blurbAr: 'برامج كاملة أبنيها وأستخدمها: وكلاء، أمن، تعليم، صحة، وحسابات، وأدوات محاكاة تعمل دون إنترنت.',
    blurbEn: 'Complete programs I build and use: agents, security, education, health, finance and simulators that run offline.',
  },
  books: {
    id: 'books',
    ar: 'الكتب',
    en: 'The books',
    blurbAr: 'قارئات كتب عربية كاملة، تعمل دون إنترنت والنص كما هو دون تغيير.',
    blurbEn: 'Readers for complete Arabic books, offline, with the text left unchanged.',
  },
  other: {
    id: 'other',
    ar: 'أشياء أخرى',
    en: 'Anything else',
    blurbAr: 'مذكرات بحثية وأدوات صغيرة لا تنتمي إلى بقية الأقسام.',
    blurbEn: 'Research notes and small tools that fit nowhere else.',
  },
};
const GROUP_ORDER = ['data', 'apps', 'books', 'other'];

/* ---------------------------------------------------------------- fetching */

async function gh(path) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'younus-ms-showcase-build',
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${res.status} for ${path}\n${body.slice(0, 400)}`);
  }
  return res.json();
}

async function fetchRepos() {
  const out = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await gh(`/users/${OWNER}/repos?per_page=100&type=public&page=${page}`);
    if (!Array.isArray(batch) || batch.length === 0) break;
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

async function fetchReadme(repo) {
  const branches = [repo.default_branch || 'main', 'main', 'master'];
  for (const branch of [...new Set(branches)]) {
    const url = `https://raw.githubusercontent.com/${OWNER}/${repo.name}/${branch}/README.md`;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'younus-ms-showcase-build' } });
      if (res.ok) return await res.text();
    } catch {
      /* try the next branch */
    }
  }
  return '';
}

/* --------------------------------------------------------------- text work */

const AR = /[\u0600-\u06FF]/;
const hasAr = (s) => AR.test(s || '');
const clean = (s) =>
  (s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function headings(md) {
  return [...md.matchAll(/^#\s+(.+)$/gm)].map((m) => clean(m[1])).filter(Boolean);
}

/* Take the Arabic part of a heading: "Mishi (مِشية) — gait analysis…" → "مِشية",
 * "Agent Office — مكتب الوكلاء" → "مكتب الوكلاء". */
function arabicSide(heading) {
  const parts = heading.split(/\s*·\s*|\s+[—–]\s+|\s+-\s+|\s*\|\s*/);
  const arParts = parts.filter(hasAr);
  let s = arParts.length ? arParts.join(' — ') : heading;
  /* A long joined heading is usually the Arabic name plus its tagline; keep the
   * first Arabic segment then. */
  if (s.length > 34 && arParts.length > 1) s = arParts[0];
  const paren = s.match(/^[^()\u0600-\u06FF]*\(([^)]*[\u0600-\u06FF][^)]*)\)\s*$/);
  if (paren) s = paren[1];
  return clean(s);
}

const KEEP = {
  ai: 'AI', ml: 'ML', dl: 'DL', llm: 'LLM', pdpl: 'PDPL', ucdp: 'UCDP', faostat: 'FAOSTAT',
  unicef: 'UNICEF', nasa: 'NASA', ceres: 'CERES', siem: 'SIEM', pwa: 'PWA', api: 'API',
  sql: 'SQL', html: 'HTML', ui: 'UI', ar: 'AR', en: 'EN', cs: 'CS', eps: 'EPS', mri: 'MRI',
  co2: 'CO2', ch4: 'CH4', gtfs: 'GTFS', ocr: 'OCR', qnl: 'QNL', esa: 'ESA', cci: 'CCI',
  nlp: 'NLP', un: 'UN', hdx: 'HDX', acled: 'ACLED', barec: 'BAREC', capmas: 'CAPMAS',
  cbe: 'CBE', eia: 'EIA', fao: 'FAO', gbd: 'GBD', gdelt: 'GDELT', gastat: 'GASTAT',
  iea: 'IEA', ihme: 'IHME', imf: 'IMF', noaa: 'NOAA', unodc: 'UNODC', unesco: 'UNESCO',
  uae: 'UAE', who: 'WHO', esmap: 'ESMAP', idsc: 'IDSC', escwa: 'ESCWA', giews: 'GIEWS',
  openaire: 'OpenAIRE', openiti: 'OpenITI', statsbomb: 'StatsBomb', '10m': '10M',
};
const SMALL = new Set(['of', 'and', 'for', 'the', 'in', 'via', 'to', 'a', 'an', 'on', 'at', 'by']);

function prettify(name) {
  return name
    .split('-')
    .map((w, i) => {
      const low = w.toLowerCase();
      if (KEEP[low]) return KEEP[low];
      if (i > 0 && SMALL.has(low)) return low;
      if (w.length <= 2) return w.toUpperCase();
      return w[0].toUpperCase() + w.slice(1);
    })
    .join(' ');
}

function quoteLines(md) {
  return [...md.matchAll(/^>[ \t]?(.*)$/gm)].map((m) => clean(m[1])).filter((s) => s.length > 8);
}

/* Lines that are never a description: images, links, tables, headings, bullets
 * and the bold labels these READMEs use ("**أسئلة يجيبها:**", "**الملف:**"). */
const NOISE = /^\s*(#|\||!\[|```|<|[-*+]\s)|\]\(|^\s*\*\*[^*]{1,45}[::]\*\*/;

function paragraphs(md) {
  return md
    .split(/\n\s*\n/)
    .map((block) =>
      clean(
        block
          .split('\n')
          .filter((line) => !NOISE.test(line))
          .join(' '),
      ),
    )
    .filter((p) => p.length > 20 && !/^https?:/.test(p));
}

/* The first real paragraph of the README's Arabic section ("## العربية",
 * "## بالعربي", "### إيه ده؟"), where most of these repos say what the app does. */
function arabicSectionParagraphs(md) {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => /^#{1,4}\s*(العربية|بالعربي|العربي|ما هذا|إيه ده|ايه ده)\s*$/.test(l.trim()));
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^##\s/.test(l));
  return paragraphs((end === -1 ? rest : rest.slice(0, end)).join('\n'));
}

function pick(lines, wantArabic) {
  const hit = lines.find((l) => hasAr(l) === wantArabic && l.length >= 12 && !/^https?:/.test(l));
  return hit || '';
}

/* One-line descriptions from the repo description, split on the "AR | EN"
 * separator that most of these repos use. */
function splitDescription(desc) {
  const d = clean(desc);
  if (!d) return { ar: '', en: '' };
  const sep = d.indexOf(' | ');
  if (sep > 0) {
    const left = d.slice(0, sep).trim();
    const right = d.slice(sep + 3).trim();
    if (hasAr(left) && !hasAr(right)) return { ar: left, en: right };
    if (!hasAr(left) && hasAr(right)) return { ar: right, en: left };
  }
  return hasAr(d) ? { ar: d, en: '' } : { ar: '', en: d };
}

function projectName(repo, md, overrides) {
  const hs = headings(md);
  let ar = overrides.nameAr || '';
  let en = overrides.nameEn || '';
  if (!ar) {
    const h = hs.find(hasAr);
    ar = h ? arabicSide(h) : '';
  }
  if (!ar) {
    const d = splitDescription(repo.description).ar;
    if (d) ar = d.split(/[:—–]/)[0].trim();
  }
  if (!en) {
    const h = hs.find(
      (x) => !hasAr(x) && !x.includes('://') && !/^(open|cd|npm|git|python|node)\b/i.test(x) && x.length < 60,
    );
    en = h || prettify(repo.name);
  }
  /* Drop a "— 100 interactive stations" tagline from the English name. */
  en = clean(en.replace(/\s*[—–|]\s*(?:\d|١٠٠).*$/, ''));
  en = clean(en.replace(/\s*\(\s*(?:English|Arabic|عربي|إنجليزي)[^)]*\)?\s*$/i, ''));
  return { ar: ar || en, en: en || ar };
}

function describe(repo, md, overrides) {
  const fromDesc = splitDescription(repo.description);
  const quotes = quoteLines(md);
  const arSection = arabicSectionParagraphs(md);
  const paras = paragraphs(md);
  let ar = overrides.descAr || fromDesc.ar || pick(arSection, true) || pick(quotes, true) || pick(paras, true);
  let en = overrides.descEn || fromDesc.en || pick(quotes, false) || pick(paras, false) || clean(repo.description);
  /* These READMEs open with the same housekeeping sentence; it says nothing
   * about what the app analyses, so drop it and keep the specific part. */
  const stripBoilerplate = (s) => {
    const ar = s.replace(/^تطبيق واحد[^.\n]{0,160}\.\s*/, '').replace(/^جواه\s+/, '');
    const en = s.replace(
      /^One HTML file that opens with a double click, works fully offline,? and holds\s+/i,
      '',
    );
    const en2 = en.replace(/^(an?|the)\s/, (m) => m.toLowerCase());
    return s === ar ? en2 : ar;
  };
  const clamp = (s) => {
    if (s.length <= 210) return s;
    const cut = s.slice(0, 205);
    const at = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('،'), cut.lastIndexOf(' '));
    return (at > 120 ? cut.slice(0, at) : cut).replace(/[.،]$/, '') + '…';
  };
  const tidy = (s) =>
    s
      .replace(/\s*\|+\s*$/, '')
      .replace(/\s+([.،؛:!؟])/g, '$1')
      .replace(/[ \t]+/g, ' ')
      .trim();
  ar = clamp(tidy(stripBoilerplate(ar)).replace(/\s+[—–]\s+[^\u0600-\u06FF]{6,}$/, ''));
  en = clamp(tidy(stripBoilerplate(en)));
  return { ar: ar || en, en: en || ar };
}

/* Repositories whose topics have not been set yet but whose names say plainly
 * that they belong with the open data analyses. */
const DATA_NAME_HINTS = /(open-data|open-transit|openstreetmap|-data$|-data-|dataset|catalogue|catalog|indicators|atlas|smithsonian|masader|camelbert|amis-|world-bank|unesco|unicef|faostat|zenodo|europeana|ucdp|ember-|nasa-|natural-earth|sportsr)/i;

const ANALYSES = /\d[\d,.]*\s*(?:تحليل|تحليلات|تحليلًا)|\b\d+\s+analyses?\b/i;

function groupOf(repo, overrides, desc = { ar: '', en: '' }) {
  if (overrides.group) return overrides.group;
  const t = new Set((repo.topics || []).map((x) => x.toLowerCase()));
  if (t.has('documentation') || t.has('product-plan') || t.has('dataset') || t.has('data-processing')) return 'other';
  if (t.has('quran') || t.has('tafsir') || t.has('tajweed')) return 'books';
  if (t.has('reader') && t.has('arabic')) return 'books';
  if (t.has('open-data') || t.has('data-analysis') || t.has('interactive-map')) return 'data';
  if (DATA_NAME_HINTS.test(repo.name)) return 'data';
  /* The open data apps all say how many analyses they carry; the labs count
   * stations instead, so this separates the two families when topics are absent. */
  if (ANALYSES.test(`${desc.ar} ${desc.en}`)) return 'data';
  return 'apps';
}

/* ------------------------------------------------------------------ markup */

const esc = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const toAr = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[+d]);

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function hue(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

function card(p) {
  const topics = p.topics.slice(0, 5).map((t) => `<li>${esc(t)}</li>`).join('');
  const lang = p.language ? `<span class="badge">${esc(p.language)}</span>` : '';
  const initial = (p.nameAr.match(AR) || ['·'])[0];
  return `
      <article class="card">
        <div class="card-top">
          <span class="mono" aria-hidden="true" style="--hue:${hue(p.repo)}">${esc(initial)}</span>
          <h3 class="name">
            <a href="${esc(p.url)}"><span class="n-ar">${esc(p.nameAr)}</span><span class="n-en">${esc(p.nameEn)}</span></a>
          </h3>
        </div>
        <p class="desc ar-only">${esc(p.descAr)}</p>
        <p class="desc en-only">${esc(p.descEn)}</p>
        ${topics ? `<ul class="topics">${topics}</ul>` : ''}
        <div class="card-foot">
          ${lang}
          <a class="repo" href="${esc(p.url)}" target="_blank" rel="noopener">
            <span class="ar-only">المستودع على GitHub</span><span class="en-only">Repository on GitHub</span><span aria-hidden="true">↗</span>
          </a>
        </div>
      </article>`;
}

function section(g, projects, index) {
  const cards = projects.map(card).join('\n');
  return `
    <section id="${g.id}" class="group" aria-labelledby="${g.id}-h">
      <div class="group-head">
        <h2 id="${g.id}-h"><span class="ar-only">${esc(g.ar)}</span><span class="en-only">${esc(g.en)}</span></h2>
        <span class="count"><span class="ar-only">${toAr(projects.length)}</span><span class="en-only">${projects.length}</span></span>
      </div>
      <p class="blurb"><span class="ar-only">${esc(g.blurbAr)}</span><span class="en-only">${esc(g.blurbEn)}</span></p>
      <div class="grid">${cards}
      </div>
    </section>`;
}

function page(projects, now) {
  const byGroup = new Map(GROUP_ORDER.map((k) => [k, []]));
  for (const p of projects) byGroup.get(p.group).push(p);
  for (const list of byGroup.values()) list.sort((a, b) => a.nameEn.localeCompare(b.nameEn, 'en'));
  const used = GROUP_ORDER.filter((k) => byGroup.get(k).length);
  const total = projects.length;

  const nav = used
    .map(
      (k) =>
        `<a href="#${k}"><span class="ar-only">${esc(GROUPS[k].ar)}</span><span class="en-only">${esc(GROUPS[k].en)}</span> <span class="nav-count"><span class="ar-only">${toAr(byGroup.get(k).length)}</span><span class="en-only">${byGroup.get(k).length}</span></span></a>`,
    )
    .join('\n        ');

  const sections = used.map((k) => section(GROUPS[k], byGroup.get(k))).join('\n');

  const dateAr = `${toAr(now.getDate())} ${MONTHS_AR[now.getMonth()]} ${toAr(now.getFullYear())}`;
  const dateEn = `${now.getDate()} ${MONTHS_EN[now.getMonth()]} ${now.getFullYear()}`;

  return `<!doctype html>
<html lang="ar" dir="rtl" data-lang="ar">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>محمد سالم — المشاريع · Mohamed Salem — Projects</title>
<meta name="description" content="مشاريع محمد سالم على GitHub: تطبيقات تحليل بيانات مفتوحة، وأدوات محاكاة، وكتب عربية تعمل دون إنترنت. Projects by Mohamed Salem on GitHub.">
<meta name="color-scheme" content="light dark">
<script>
(function(){var l=null;try{l=localStorage.getItem('younus-projects-lang');}catch(e){}var m=location.search.match(/[?&]lang=(ar|en)(?:&|$)/);if(m){l=m[1];}if(l==='ar'||l==='en'){var r=document.documentElement;r.setAttribute('data-lang',l);r.setAttribute('lang',l);r.setAttribute('dir',l==='ar'?'rtl':'ltr');}})();
</script>
<style>
:root{
  --bg:#fbfaf7; --panel:#ffffff; --ink:#16181d; --muted:#5d6470; --line:#e3e0d8;
  --accent:#0f766e; --accent-soft:#e6f2f0; --chip:#f0ede6;
  --shadow:0 1px 2px rgba(20,22,26,.05), 0 8px 24px rgba(20,22,26,.05);
  --radius:14px;
}
@media (prefers-color-scheme: dark){
  :root{ --bg:#101317; --panel:#171b21; --ink:#eceff3; --muted:#a2aab6; --line:#262c34;
         --accent:#5eead4; --accent-soft:#12312e; --chip:#1e242c;
         --shadow:0 1px 2px rgba(0,0,0,.4), 0 8px 24px rgba(0,0,0,.35); }
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0; background:var(--bg); color:var(--ink);
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Arabic","Noto Naskh Arabic",Tahoma,Arial,sans-serif;
  font-size:16px; line-height:1.65;
}
a{color:inherit}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px}
[data-lang="ar"] .en-only{display:none}
[data-lang="en"] .ar-only{display:none}

header.hero{border-bottom:1px solid var(--line);background:linear-gradient(180deg,var(--accent-soft),transparent 70%)}
.hero-inner{padding:44px 0 30px;display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start;justify-content:space-between}
h1{margin:0;font-size:clamp(1.6rem,4vw,2.3rem);line-height:1.25;letter-spacing:-.01em}
h1 .n-alt{font-weight:500;font-size:.62em;color:var(--muted);margin-inline-start:.5em}
.tagline{margin:.55rem 0 0;max-width:44ch;color:var(--ink);font-size:1.02rem}
.about{margin:1.1rem 0 0;max-width:62ch;color:var(--muted)}
.meta{margin:1rem 0 0;color:var(--muted);font-size:.94rem}
.meta a{color:var(--accent);text-decoration:none;font-weight:600}
.meta a:hover{text-decoration:underline}

.lang-switch{display:flex;align-self:flex-start;gap:4px;padding:4px;background:var(--panel);border:1px solid var(--line);border-radius:999px;box-shadow:var(--shadow)}
.lang-switch button{
  font:inherit;font-size:.9rem;border:0;background:transparent;color:var(--muted);
  padding:.35rem .85rem;border-radius:999px;cursor:pointer
}
.lang-switch button[aria-pressed="true"]{background:var(--accent);color:#fff}
@media (prefers-color-scheme: dark){ .lang-switch button[aria-pressed="true"]{color:#08201d} }

nav.jump{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
nav.jump .wrap{display:flex;gap:6px;overflow-x:auto;padding:10px 20px;scrollbar-width:none}
nav.jump .wrap::-webkit-scrollbar{display:none}
nav.jump a{
  flex:0 0 auto;text-decoration:none;font-size:.9rem;color:var(--muted);
  border:1px solid var(--line);border-radius:999px;padding:.3rem .75rem;background:var(--panel);white-space:nowrap
}
nav.jump a:hover{color:var(--ink);border-color:var(--accent)}
.nav-count{color:var(--accent);font-weight:600}

main{padding:8px 0 20px}
.group{padding:34px 0 6px;scroll-margin-top:64px}
.group-head{display:flex;align-items:baseline;gap:.6rem;flex-wrap:wrap}
h2{margin:0;font-size:clamp(1.2rem,2.6vw,1.5rem);letter-spacing:-.01em}
.count{font-size:.9rem;color:var(--accent);font-weight:700;background:var(--accent-soft);border-radius:999px;padding:.1rem .6rem}
.blurb{margin:.35rem 0 1.2rem;color:var(--muted);max-width:70ch}

.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.card{
  display:flex;flex-direction:column;gap:.7rem;background:var(--panel);border:1px solid var(--line);
  border-radius:var(--radius);padding:18px;box-shadow:var(--shadow);transition:transform .15s ease,border-color .15s ease
}
.card:hover{transform:translateY(-2px);border-color:var(--accent)}
.card-top{display:flex;gap:.7rem;align-items:flex-start}
.mono{
  flex:0 0 auto;width:38px;height:38px;border-radius:11px;display:grid;place-items:center;
  font-weight:700;font-size:1.05rem;line-height:1;
  background:hsl(var(--hue) 45% 92%);color:hsl(var(--hue) 45% 28%);
  border:1px solid hsl(var(--hue) 30% 84%)
}
@media (prefers-color-scheme: dark){
  .mono{background:hsl(var(--hue) 32% 20%);color:hsl(var(--hue) 60% 78%);border-color:hsl(var(--hue) 25% 28%)}
}
.name{margin:0;font-size:1.05rem;line-height:1.4;font-weight:700}
.name a{text-decoration:none;display:flex;flex-direction:column;gap:.1rem}
.name a:hover .n-ar,.name a:hover .n-en{color:var(--accent)}
.name .n-ar,.name .n-en{display:block}
.name .n-en{font-weight:500;font-size:.82em;color:var(--muted)}
[data-lang="en"] .name .n-en{font-weight:700;font-size:1em;color:inherit;order:1}
[data-lang="en"] .name .n-ar{font-weight:500;font-size:.82em;color:var(--muted);order:2}
[dir="rtl"] .name .n-en{direction:ltr;text-align:right}
[dir="ltr"] .name .n-ar{direction:rtl;text-align:left}

.desc{margin:0;font-size:.95rem;color:var(--ink)}
.topics{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:0;padding:0}
.topics li{
  font-size:.76rem;color:var(--muted);background:var(--chip);border-radius:6px;padding:.1rem .45rem;
  direction:ltr;unicode-bidi:isolate
}
.card-foot{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:.6rem;padding-top:.7rem;border-top:1px dashed var(--line)}
.badge{font-size:.76rem;font-weight:600;color:var(--accent);background:var(--accent-soft);border-radius:6px;padding:.1rem .45rem;direction:ltr}
.repo{font-size:.86rem;font-weight:600;color:var(--accent);text-decoration:none;display:inline-flex;gap:.3rem;align-items:center}
.repo:hover{text-decoration:underline}

footer{border-top:1px solid var(--line);margin-top:34px;padding:22px 0 40px;color:var(--muted);font-size:.9rem}
footer a{color:var(--accent);text-decoration:none}
footer a:hover{text-decoration:underline}

@media (max-width:520px){
  .wrap{padding:0 16px}
  .hero-inner{padding:30px 0 22px;flex-direction:column;align-items:flex-start}
  nav.jump .wrap{padding:8px 16px}
  .grid{grid-template-columns:1fr}
  .card{padding:16px}
}
</style>
</head>
<body>
<header class="hero">
  <div class="wrap hero-inner">
    <div>
      <h1><span class="ar-only">محمد سالم</span><span class="en-only">Mohamed Salem</span>
        <span class="n-alt ar-only" dir="ltr">Mohamed Salem</span><span class="n-alt en-only" dir="rtl">محمد سالم</span></h1>
      <p class="tagline ar-only">مدرّب في الذكاء الاصطناعي والأمن السيبراني. أبني أدوات عربية أولًا: أنظمة متعددة الوكلاء، ودعم قراءة لذوي الديسلكسيا، ومصاحف تعمل دون إنترنت.</p>
      <p class="tagline en-only">AI and cyber-security instructor. I build Arabic-first AI tools: multi-agent systems, dyslexia reading support, offline Quran apps.</p>
      <p class="about ar-only">هذه الصفحة فهرس مشاريعي على GitHub. كل مشروع منشور بكوده كاملًا، لا ملفات مضغوطة: افتح أي مشروع، اقرأ الكود، أو شغّله عندك.</p>
      <p class="about en-only">This page indexes my projects on GitHub. Every project is published as its full source, not an archive: open one, read the code, or run it yourself.</p>
      <p class="meta">
        <span class="ar-only">${toAr(total)} مشروعًا · </span><span class="en-only">${total} projects · </span>
        <a href="https://github.com/${OWNER}" target="_blank" rel="noopener">github.com/${OWNER}</a>
      </p>
    </div>
    <div class="lang-switch" role="group" aria-label="Language / اللغة">
      <button type="button" data-set-lang="ar" aria-pressed="true" lang="ar">العربية</button>
      <button type="button" data-set-lang="en" aria-pressed="false" lang="en">English</button>
    </div>
  </div>
</header>

<nav class="jump" aria-label="Sections / الأقسام">
  <div class="wrap">
        ${nav}
  </div>
</nav>

<main class="wrap">
${sections}
</main>

<footer>
  <div class="wrap">
    <span class="ar-only">آخر تحديث: ${dateAr} · الصفحة مولّدة آليًا من مستودعات GitHub.</span>
    <span class="en-only">Last updated: ${dateEn} · Generated from the GitHub repositories.</span>
    <a href="https://github.com/${OWNER}/${OWNER}.github.io" target="_blank" rel="noopener">
      <span class="ar-only"> · كود هذه الصفحة</span><span class="en-only"> · Page source</span>
    </a>
  </div>
</footer>

<script>
(function(){
  var KEY='younus-projects-lang';
  var root=document.documentElement;
  function apply(l){
    root.setAttribute('data-lang',l);
    root.setAttribute('lang',l);
    root.setAttribute('dir',l==='ar'?'rtl':'ltr');
    var btns=document.querySelectorAll('[data-set-lang]');
    for(var i=0;i<btns.length;i++){
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-set-lang')===l ? 'true':'false');
    }
  }
  var btns=document.querySelectorAll('[data-set-lang]');
  apply(root.getAttribute('data-lang') || 'ar');
  for(var i=0;i<btns.length;i++){
    btns[i].addEventListener('click',function(){
      var l=this.getAttribute('data-set-lang');
      apply(l);
      try{localStorage.setItem(KEY,l);}catch(e){}
    });
  }
})();
</script>
</body>
</html>
`;
}

/* -------------------------------------------------------------------- main */

const here = dirname(fileURLToPath(import.meta.url));

const repos = (await fetchRepos()).filter((r) => !r.private && !NOT_A_PROJECT.has(r.name));
console.log(`public repos (projects): ${repos.length}`);

const projects = [];
for (const repo of repos) {
  const md = await fetchReadme(repo);
  const ov = OVERRIDES[repo.name] || {};
  const names = projectName(repo, md, ov);
  const desc = describe(repo, md, ov);
  projects.push({
    repo: repo.name,
    url: repo.html_url,
    language: repo.language || '',
    topics: repo.topics || [],
    nameAr: names.ar,
    nameEn: names.en,
    descAr: desc.ar,
    descEn: desc.en,
    group: groupOf(repo, ov, desc),
  });
  process.stdout.write('.');
}
process.stdout.write('\n');

const html = page(projects, new Date());
await writeFile(join(here, 'index.html'), html, 'utf8');

const counts = GROUP_ORDER.map((k) => `${k}=${projects.filter((p) => p.group === k).length}`).join(' ');
console.log(`wrote index.html: ${projects.length} projects (${counts})`);

/* A plain data snapshot next to the page, so a diff shows what changed. */
await writeFile(
  join(here, 'projects.json'),
  JSON.stringify(projects, null, 2) + '\n',
  'utf8',
);
