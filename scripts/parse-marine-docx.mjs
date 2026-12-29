import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DOCX_PATH = 'D:\\serein\\Desktop\\软件\\船舶辅机\\船舶辅机复习题-2026.docx';
const ROOT = path.resolve(process.cwd());

function extractDocxXml(docxPath) {
  const buf = fs.readFileSync(docxPath);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error('Zip EOCD not found');
  const cdOff = buf.readUInt32LE(eocd + 16);
  const cnt = buf.readUInt16LE(eocd + 10);
  let off = cdOff;
  for (let i = 0; i < cnt; i++) {
    const comp = buf.readUInt16LE(off + 10);
    const csz = buf.readUInt32LE(off + 20);
    const nl = buf.readUInt16LE(off + 28);
    const el = buf.readUInt16LE(off + 30);
    const cl = buf.readUInt16LE(off + 32);
    const lho = buf.readUInt32LE(off + 42);
    const name = buf.subarray(off + 46, off + 46 + nl).toString('utf8');
    off += 46 + nl + el + cl;
    if (name === 'word/document.xml') {
      const lnl = buf.readUInt16LE(lho + 26);
      const lel = buf.readUInt16LE(lho + 28);
      const data = buf.subarray(lho + 30 + lnl + lel, lho + 30 + lnl + lel + csz);
      return comp === 0 ? data.toString('utf8') : zlib.inflateRawSync(data).toString('utf8');
    }
  }
  throw new Error('word/document.xml not found');
}

function decodeXml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractParagraphText(pXml) {
  const tokens = [];
  const re = /<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g;
  let m;
  while ((m = re.exec(pXml)) !== null) {
    const rXml = m[1];
    const isSup = /<w:vertAlign\s+w:val="superscript"/.test(rXml);
    const tParts = [];
    const innerRe = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:(br|tab)\b[^>]*\/>/g;
    let im;
    while ((im = innerRe.exec(rXml)) !== null) {
      if (im[1] !== undefined) tParts.push(decodeXml(im[1]));
      else if (im[2] === 'br') tParts.push('\n');
      else if (im[2] === 'tab') tParts.push(' ');
    }
    let chunk = tParts.join('');
    if (isSup && chunk === '3') chunk = '³';
    if (isSup && chunk === '2') chunk = '²';
    tokens.push(chunk);
  }
  return tokens.join('').replace(/\u00A0/g, ' ').replace(/\u200B/g, '').replace(/\u3000/g, ' ');
}

const xml = extractDocxXml(DOCX_PATH);
const pList = [...xml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)].map(m => ({
  xml: m[1],
  text: extractParagraphText(m[1]).trim()
}));

// 1. Parse answer key (P[2004] .. P[2053])
const answerMap = {};
for (let i = 2004; i <= 2054; i++) {
  const line = pList[i]?.text || '';
  const matches = [...line.matchAll(/(\d+)\s*\.\s*([A-D])/g)];
  for (const m of matches) {
    answerMap[Number(m[1])] = m[2];
  }
}
if (Object.keys(answerMap).length !== 400) {
  throw new Error(`Expected 400 answers, got ${Object.keys(answerMap).length}`);
}

// 2. Parse 400 MCQs (P[2] .. P[2002])
const rawMcq = [];
let curQ = null;
let curOpt = null;

for (let i = 2; i <= 2002; i++) {
  const line = pList[i]?.text || '';
  if (!line) continue;

  const qMatch = line.match(/^(\d+)[.．、]\s*(.*)$/);
  const optMatch = line.match(/^([A-D])[.．、]\s*(.*)$/);

  if (qMatch && Number(qMatch[1]) === rawMcq.length + (curQ ? 2 : 1)) {
    if (curQ) rawMcq.push(curQ);
    curQ = {
      no: Number(qMatch[1]),
      stem: qMatch[2].replace(/_+/g, '（  ）').trim(),
      options: []
    };
    curOpt = null;
  } else if (optMatch && curQ) {
    curOpt = { key: optMatch[1], text: optMatch[2].trim() };
    curQ.options.push(curOpt);
  } else if (curOpt) {
    curOpt.text += ' ' + line;
  } else if (curQ) {
    curQ.stem += ' ' + line.replace(/_+/g, '（  ）');
  }
}
if (curQ) rawMcq.push(curQ);

if (rawMcq.length !== 400) {
  throw new Error(`Expected 400 MCQs, got ${rawMcq.length}`);
}

const CHAPTERS = [
  { id: 'ch1', name: '船用泵', desc: '往复泵、齿轮泵、螺杆泵、叶片泵、离心泵、旋涡泵、喷射泵', start: 1, end: 102 },
  { id: 'ch2', name: '船用空压机', desc: '活塞式空压机结构、热力参数、级差式与管理', start: 103, end: 120 },
  { id: 'ch3', name: '液压与甲板机械', desc: '控制阀、液压泵与马达、油箱滤器、舵机起货机锚机', start: 121, end: 240 },
  { id: 'ch4', name: '船用制冷装置', desc: '蒸汽压缩制冷循环、热力膨胀阀、冷库及运维管理', start: 241, end: 307 },
  { id: 'ch5', name: '船用空调系统', desc: '湿空气焓湿、布风器、分区再热与双脉冲调节', start: 308, end: 340 },
  { id: 'ch6', name: '船用辅锅炉', desc: '烟管/水管/废气锅炉、喷油器、汽水系统与炉水管理', start: 341, end: 385 },
  { id: 'ch7', name: '海水淡化装置', desc: '真空沸腾式造水机、产水量与含盐量控制', start: 386, end: 400 }
];

const tips = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/mcqTips.json'), 'utf8'));

const mcq = rawMcq.map(q => {
  if (q.options.length !== 4 || q.options.some(o => !o.text)) {
    throw new Error(`Invalid options at Q${q.no}: ${JSON.stringify(q)}`);
  }
  const ans = answerMap[q.no];
  if (!['A', 'B', 'C', 'D'].includes(ans)) {
    throw new Error(`Invalid answer at Q${q.no}: ${ans}`);
  }
  const ch = CHAPTERS.find(c => q.no >= c.start && q.no <= c.end);
  if (!ch) throw new Error(`No chapter matched Q${q.no}`);
  const item = {
    id: `m${String(q.no).padStart(3, '0')}`,
    no: q.no,
    chapterId: ch.id,
    chapterName: ch.name,
    stem: q.stem.replace(/\s+/g, ' ').trim(),
    options: q.options.map(o => ({ key: o.key, text: o.text.replace(/\s+/g, ' ').trim() })),
    answer: ans
  };
  if (tips[String(q.no)]) {
    item.tip = tips[String(q.no)];
  }
  return item;
});

// 3. Parse 10 Short Answers (P[2074] .. P[2130])
const shortDefs = [
  { no: 1, stemP: 2074, ansPs: [2076, 2077], stemImage: './diagrams/sa-1.png', needSketch: true },
  { no: 2, stemP: 2079, ansPs: [2080, 2081], answerImage: './diagrams/sa-2.png', needSketch: true },
  { no: 3, stemP: 2083, ansPs: [2084, 2085], answerImage: './diagrams/sa-3.png', needSketch: true },
  { no: 4, stemP: 2087, ansPs: [2088, 2089], answerImage: './diagrams/sa-4.png', needSketch: true },
  { no: 5, stemP: 2091, ansPs: [2093], stemImage: './diagrams/sa-5.png', needSketch: false },
  { no: 6, stemP: 2095, ansPs: [2096, 2097, 2098, 2099, 2100, 2101], needSketch: false },
  { no: 7, stemP: 2103, ansPs: [2104, 2105], answerImage: './diagrams/sa-7.png', needSketch: true },
  { no: 8, stemP: 2107, ansPs: [2108, 2109, 2110, 2111, 2112, 2113], needSketch: false },
  { no: 9, stemP: 2115, ansPs: [2116, 2117, 2118, 2119, 2120], needSketch: false },
  { no: 10, stemP: 2122, ansPs: [2123, 2124, 2125, 2126, 2127, 2128, 2129, 2130], needSketch: false }
];

const shortAnswers = shortDefs.map(def => {
  const rawStem = pList[def.stemP].text;
  let points = 5;
  const ptM = rawStem.match(/[（(]\s*(\d+)\s*分\s*[)）]\s*$/);
  if (ptM) points = Number(ptM[1]);
  const stem = rawStem.replace(/^\d+\.\s*/, '').replace(/[（(]\s*\d+\s*分\s*[)）]\s*$/, '').trim();
  const ansLines = def.ansPs
    .map(idx => pList[idx].text.replace(/^答[:：]\s*/, '').trim())
    .filter(Boolean);
  const answer = ansLines.join('\n');
  return {
    id: `sa${String(def.no).padStart(2, '0')}`,
    no: def.no,
    points,
    stem,
    answer,
    stemImage: def.stemImage || null,
    answerImage: def.answerImage || null,
    needSketch: def.needSketch
  };
});

const diagrams = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/diagramsMeta.json'), 'utf8'));

const chapters = CHAPTERS.map(c => ({
  id: c.id,
  name: c.name,
  desc: c.desc,
  start: c.start,
  end: c.end,
  count: c.end - c.start + 1
}));

const bank = {
  title: '船舶辅机复习题（2026）',
  chapters,
  mcq,
  diagrams,
  shortAnswers
};

const outPath = path.join(ROOT, 'src/data/marineBank.json');
fs.writeFileSync(outPath, JSON.stringify(bank, null, 2), 'utf8');
console.log('Generated marineBank.json:', {
  chapters: chapters.length,
  mcq: mcq.length,
  tipsCount: mcq.filter(x => x.tip).length,
  diagrams: diagrams.length,
  shortAnswers: shortAnswers.length
});
