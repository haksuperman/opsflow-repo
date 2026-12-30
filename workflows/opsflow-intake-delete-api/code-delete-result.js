// Code - Jira 삭제 결과 (opsflow-intake-delete-api)
// Mode: Run Once for All Items, Language: JavaScript
// 앞 노드: Jira - 이슈 삭제 → (이 노드)
// Jira가 삭제를 확인해 준 때(204)와 그사이 이미 지워진 때(404)만 OpsFlow 기록을 정리한다.
// 응답을 받지 못했으면 지워졌는지 알 수 없으므로 정리하지 않는다. 화면에서 키를 다시 넣으면 다시 확인한다.
const res = $input.first().json;
const code = Number(res.statusCode ?? 0);
const deleted = !res.error && (code === 204 || code === 404);
const reason = deleted ? "" : code === 401 || code === 403 ? "no_delete_permission" : "delete_unconfirmed";
return [{ json: { deleted, reason } }];
