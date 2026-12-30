// Code - 표시할 사진 고르기 (opsflow-intake-attach-api)
// Mode: Run Once for All Items, Language: JavaScript
// 앞 노드: Jira - 이슈 설명 조회 → (이 노드) → Jira - 사진 위치 조회(사진마다 한 번)
// 이 이슈에 실제로 붙어 있는 첨부만 남긴다. 다른 이슈의 첨부 ID를 보내도 설명에 들어가지 않는다.
const issue = $input.first().json;
const mine = new Set((issue.fields?.attachment ?? []).map(a => String(a.id)));
const list = $("Code - 첨부 요청 검증").first().json.pictures.filter(p => mine.has(p.id));
if (!list.length) throw new Error("이 이슈에 붙어 있는 사진이 없습니다.");
return list.map(p => ({ json: p }));
