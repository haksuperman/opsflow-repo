-- OpsFlow Phase 4D: several issues from one JSM request (opsflow database, owner opsflow_n8n)
-- JSM 요청 하나를 고객사별 이슈 여러 건으로 나눠 등록할 수 있게, 요청 번호마다 순번(seq)을 두고 고객사를 함께 기록합니다.
-- 확인 없이 다시 등록하는 것은 등록 API(2J)가 막고, 동시에 들어온 같은 등록은 기본 키(jsm_key, seq)가 하나만 남깁니다.
-- 고객사가 빈 값('')인 행은 이 마이그레이션 전에 기록된 요청입니다.
-- opsflow_n8n(테이블 소유자)으로 0014 다음에 실행합니다. Safe to run twice. / 두 번 실행해도 됩니다.
BEGIN;

ALTER TABLE jsm_request ADD COLUMN IF NOT EXISTS seq integer NOT NULL DEFAULT 1 CHECK (seq > 0);
ALTER TABLE jsm_request ADD COLUMN IF NOT EXISTS customer text NOT NULL DEFAULT '';

ALTER TABLE jsm_request DROP CONSTRAINT IF EXISTS jsm_request_pkey;
ALTER TABLE jsm_request ADD CONSTRAINT jsm_request_pkey PRIMARY KEY (jsm_key, seq);

COMMIT;
