// Code - 사진 넣은 설명 구성 (opsflow-intake-attach-api)
// Mode: Run Once for All Items, Language: JavaScript
// 앞 노드: Jira - 사진 위치 조회 → (이 노드) → Jira - 설명 수정
// 설명의 구분선 아래 원문에서 「[사진 1: 이름]」 표시를 그 사진으로 바꾼다. 나머지 내용은 그대로 둔다.
// Jira 설명은 첨부 ID가 아니라 미디어 ID로 사진을 가리킨다. 첨부 내용 주소가 돌려주는 Location 헤더의 /file/<미디어 ID>/에서 읽는다.
const pictures = $("Code - 표시할 사진 고르기").all().map(i => i.json);
const found = new Map();
$input.all().forEach((item, i) => {
  const from = item.pairedItem?.item ?? i;
  const m = /\/file\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\b/i.exec(String(item.json.headers?.location ?? ""));
  const p = pictures[from];
  if (m && p) found.set(p.mark, { ...p, media: m[1] });
});
if (!found.size) throw new Error("사진의 미디어 ID를 찾지 못했습니다.");

const description = $("Jira - 이슈 설명 조회").first().json.fields?.description;
const picture = p => ({
  type: "mediaSingle", attrs: { layout: "align-start" },
  content: [{ type: "media", attrs: { type: "file", id: p.media, collection: "", alt: p.mark.replace(/^\[사진 \d+: |\]$/g, ""), width: p.width, height: p.height } }]
});

// 문단 안의 표시를 사진으로 바꾼다. 사진은 문단 안에 들어갈 수 없어, 표시 앞뒤 글은 각각 문단으로 나눈다.
function splitParagraph(node, use, placed) {
  const out = [];
  let line = [];
  const flush = () => {
    while (line[0]?.type === "hardBreak") line.shift();
    while (line.at(-1)?.type === "hardBreak") line.pop();
    if (line.length) out.push({ ...node, content: line });
    line = [];
  };
  for (const part of node.content ?? []) {
    if (part.type !== "text") { line.push(part); continue; }
    for (const text of part.text.split(/(\[사진 \d{1,3}: [^\[\]\n]{1,100}\])/)) {
      if (use.has(text)) { flush(); out.push(picture(use.get(text))); placed.add(text); }
      else if (text) line.push({ ...part, text });
    }
  }
  flush();
  return out;
}
const replace = (nodes, use, placed) => nodes.flatMap(n =>
  n.type === "paragraph" ? (n.content?.some(c => c.type === "text" && c.text.includes("[사진 ")) ? splitParagraph(n, use, placed) : [n])
  : ["table", "tableRow", "tableCell", "tableHeader"].includes(n.type) ? [{ ...n, content: replace(n.content ?? [], use, placed) }]
  : [n]);

const blocks = description?.content ?? [];
const start = blocks.findIndex(n => n.type === "rule") + 1;
// Jira는 설명을 ADF JSON 길이로 세어 32,767자까지만 받는다. 넘으면 뒤쪽 사진부터 표시 글자로 남긴다.
for (let list = [...found.values()]; start && list.length; list = list.slice(0, -1)) {
  const placed = new Set();
  const doc = { ...description, content: [...blocks.slice(0, start), ...replace(blocks.slice(start), new Map(list.map(p => [p.mark, p])), placed)] };
  if (!placed.size) break;
  if (JSON.stringify(doc).length <= 32000) return [{ json: { placed: placed.size, fields: { description: doc } } }];
}
throw new Error("원문에서 사진 자리를 찾지 못했거나 설명이 너무 깁니다.");
