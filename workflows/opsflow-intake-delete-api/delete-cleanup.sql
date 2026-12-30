-- Postgres - 관련 기록 정리 (opsflow-intake-delete-api)
-- Query Parameters (Expression):
--   {{ [ $('Code - 삭제 요청 검증').first().json.login, $('Code - 삭제 요청 검증').first().json.key, JSON.stringify($('Code - 이슈 확인 결과').first().json.issue) ] }}
-- 문장 하나라서 모두 지우거나 하나도 지우지 않는다. 변경 기록도 같은 문장에서 남긴다.
-- similar_issue_card를 지우면 그 행의 벡터(embedding)와 인덱스 항목도 함께 없어진다.
-- 발송 이력(alert_sent)은 실제로 보낸 알림의 기록이라 지우지 않는다.
WITH guard AS (
  DELETE FROM jira_submission_guard WHERE jira_key = $2 RETURNING 1
), mail AS (
  DELETE FROM mail_message WHERE jira_key = $2 RETURNING 1
), jsm AS (
  DELETE FROM jsm_request WHERE jira_key = $2 RETURNING 1
), card AS (
  DELETE FROM similar_issue_card WHERE issue_key = $2 RETURNING 1
), run AS (
  DELETE FROM similar_issue_run WHERE issue_key = $2 RETURNING 1
), link AS (
  DELETE FROM similar_issue_link WHERE new_issue_key = $2 OR open_issue_key = $2 RETURNING 1
), insight AS (
  DELETE FROM ai_issue_insight WHERE issue_key = $2 RETURNING 1
)
INSERT INTO admin_audit (actor, action, target, before, after)
SELECT $1,
       CASE WHEN ($3::jsonb->>'gone')::boolean THEN 'issue.cleanup' ELSE 'issue.delete' END,
       $2,
       $3::jsonb,
       jsonb_build_object(
         'submission', (SELECT count(*) FROM guard), 'mail', (SELECT count(*) FROM mail), 'jsm', (SELECT count(*) FROM jsm),
         'similar_card', (SELECT count(*) FROM card), 'similar_run', (SELECT count(*) FROM run),
         'similar_link', (SELECT count(*) FROM link), 'ai_insight', (SELECT count(*) FROM insight))
RETURNING id AS audit_id, after AS removed;
