-- Postgres - 삭제 권한과 대상 확인 (opsflow-intake-delete-api)
-- Query Parameters (Expression): {{ [ $json.login, $json.key ] }}
-- 읽기만 한다. 항상 한 줄을 돌려준다.
--   allowed     켜져 있는 관리자나 운영자
--   registered  OpsFlow가 등록한 이슈(등록 기록이 있음)
--   known       등록 기록이나 유사 이슈·AI 판단 데이터가 하나라도 있음(Jira에서 먼저 지운 이슈를 정리할 때 씀)
WITH reg AS (
  SELECT EXISTS (SELECT 1 FROM jira_submission_guard WHERE jira_key = $2)
      OR EXISTS (SELECT 1 FROM mail_message WHERE jira_key = $2)
      OR EXISTS (SELECT 1 FROM jsm_request WHERE jira_key = $2) AS registered
)
SELECT EXISTS (SELECT 1 FROM opsflow_member WHERE login = $1 AND enabled AND role IN ('admin', 'operator')) AS allowed,
       registered,
       registered
         OR EXISTS (SELECT 1 FROM similar_issue_card WHERE issue_key = $2)
         OR EXISTS (SELECT 1 FROM similar_issue_run WHERE issue_key = $2)
         OR EXISTS (SELECT 1 FROM similar_issue_link WHERE $2 IN (new_issue_key, open_issue_key))
         OR EXISTS (SELECT 1 FROM ai_issue_insight WHERE issue_key = $2) AS known
  FROM reg;
