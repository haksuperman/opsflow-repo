// Code - 이슈 확인 결과 (opsflow-intake-delete-api)
// Mode: Run Once for All Items, Language: JavaScript
// 앞 노드: Jira - 봇 권한 조회 → Jira - 이슈 조회 → (이 노드)
// 출력: { ok, http, reason, run, in_jira, issue }
//   ok = false면 다음 If가 http 코드와 reason으로 답한다. run = true면 삭제를 이어 간다.
// Jira는 권한이 없을 때도 404를 준다. 그래서 봇이 스페이스를 볼 수 있을 때의 404만 「이미 삭제됨」으로 본다.
const req = $("Code - 삭제 요청 검증").first().json;
const target = $("Postgres - 삭제 권한과 대상 확인").first().json;
const perm = $("Jira - 봇 권한 조회").first().json;
const res = $input.first().json;
const fail = (http, reason) => [{ json: { ok: false, http, reason, run: false } }];
const can = name => perm.body?.permissions?.[name]?.havePermission === true;

if (perm.error || perm.statusCode !== 200 || !can("BROWSE_PROJECTS")) return fail(502, "jira_unavailable");

const run = req.action === "delete";
if (res.statusCode === 404) {
  return [{ json: { ok: true, http: 200, reason: "", run, in_jira: false, issue: { key: req.key, gone: true } } }];
}
const issue = res.body;
if (res.error || res.statusCode !== 200 || !issue?.fields) return fail(502, "jira_unavailable");
// 다른 스페이스로 옮긴 이슈는 옛 키로도 열린다. 화면에 적은 키와 다른 이슈를 지우지 않도록 막는다.
if (issue.key !== req.key) return fail(409, "moved");
if (!target.registered) return fail(404, "not_opsflow");
if (!can("DELETE_ISSUES")) return fail(502, "no_delete_permission");

const f = issue.fields;
if (f.subtasks?.length) return fail(409, "has_subtasks");
const customerId = Object.entries(issue.names ?? {}).find(([, name]) => name === "고객사")?.[0];
return [{ json: {
  ok: true, http: 200, reason: "", run, in_jira: true,
  issue: {
    key: issue.key, gone: false,
    title: f.summary ?? "",
    customer: f[customerId]?.value ?? "",
    state: f.status?.name ?? "",
    assignee: f.assignee?.displayName ?? "",
    created: f.created ?? "",
    comments: f.comment?.total ?? 0,
    attachments: f.attachment?.length ?? 0
  }
} }];
