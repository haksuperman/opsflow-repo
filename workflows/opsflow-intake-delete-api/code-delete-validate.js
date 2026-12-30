// Code - 삭제 요청 검증 (opsflow-intake-delete-api)
// Mode: Run Once for All Items, Language: JavaScript
// 앞 노드: Webhook - 삭제 요청 수신 → (이 노드)
// 설정 화면이 보내는 요청은 두 가지다.
//   action: "check"   이슈 키가 어떤 이슈인지 보여 준다. 아무것도 바꾸지 않는다.
//   action: "delete"  Jira 이슈를 삭제하고 OpsFlow 기록을 정리한다.
// login은 nginx가 로그인 쿠키를 확인한 뒤 붙이는 X-OpsFlow-User 헤더다. 요청 본문의 값은 쓰지 않는다.
const { body = {}, headers = {} } = $("Webhook - 삭제 요청 수신").first().json;
const str = v => typeof v === "string" ? v.trim() : "";
const errors = {};

const key = str(body.key).toUpperCase();
if (!/^[A-Z][A-Z0-9_]{0,9}-[1-9][0-9]{0,8}$/.test(key)) errors.key = "Jira 이슈 키 형식이 올바르지 않습니다.";
const action = str(body.action);
if (action !== "check" && action !== "delete") errors.action = "할 일이 올바르지 않습니다.";
const login = str(headers["x-opsflow-user"]);
if (!/^[A-Za-z0-9._@-]{2,64}$/.test(login)) errors.login = "로그인 정보가 없습니다.";

return [{ json: { ok: Object.keys(errors).length === 0, errors, key, action, login, project: key.replace(/-\d+$/, "") } }];
