// Code - 첨부 요청 검증 (opsflow-intake-attach-api)
// Mode: Run Once for All Items, Language: JavaScript
// 앞 노드: Webhook - 첨부 요청 수신 → (이 노드)
// 접수 웹이 Jira 이슈를 만든 뒤 multipart로 보낸다. 요청은 두 가지다.
//   파일 첨부(mode: file)          intake_id, jira_key, file (파일 하나씩)
//   본문 사진 표시(mode: pictures)  intake_id, jira_key, pictures (사진을 다 올린 뒤 한 번)
//     pictures: [{ id: Jira 첨부 ID, mark: "[사진 1: 이름]", width, height }]
// 파일은 저장하지 않고 Jira 첨부로만 넘긴다(ML-10). 여기서는 값만 확인하고, 파일은 뒤의 노드가 Webhook에서 다시 꺼낸다.
const item = $("Webhook - 첨부 요청 수신").first();
const body = item.json.body ?? {};
const str = v => typeof v === "string" ? v.trim() : "";
const errors = {};

const intake_id = str(body.intake_id);
if (!/^opsflow-\d+$/.test(intake_id)) errors.intake_id = "접수 ID 형식이 올바르지 않습니다.";
const jira_key = str(body.jira_key);
if (!/^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/.test(jira_key)) errors.jira_key = "Jira 이슈 키 형식이 올바르지 않습니다.";

const mode = body.pictures === undefined ? "file" : "pictures";
const keys = Object.keys(item.binary ?? {});
let pictures = [];
if (mode === "pictures") {
  try { pictures = JSON.parse(body.pictures); } catch { pictures = null; }
  const size = n => Number.isInteger(n) && n >= 1 && n <= 10000;
  const good = p => p && /^\d{1,18}$/.test(p.id) && /^\[사진 \d{1,3}: [^\[\]\n]{1,100}\]$/.test(p.mark) && size(p.width) && size(p.height);
  if (!Array.isArray(pictures) || !pictures.length || pictures.length > 100 || !pictures.every(good)) {
    errors.pictures = "본문 사진 정보가 올바르지 않습니다.";
    pictures = [];
  }
} else if (keys.length !== 1) {
  // multipart 파일 필드 이름은 n8n 버전에 따라 file, file0 등으로 들어온다. 첫 파일 하나만 쓴다.
  errors.file = "파일은 요청마다 하나씩 보내야 합니다.";
}
const file = keys.length ? item.binary[keys[0]] : null;

return [{ json: {
  ok: Object.keys(errors).length === 0, errors,
  mode, intake_id, jira_key,
  pictures: pictures.map(p => ({ id: String(p.id), mark: p.mark, width: p.width, height: p.height })),
  binary_key: keys[0] ?? "",
  file_name: file?.fileName ?? ""
} }];
