# Phase 6 guide: settings page

[English](#phase-6-guide-settings-page) · [한국어](#한국어) · [All phases](README.md)

## Scope

- **What you set up:** on the settings page built in [Phase 3](phase-3.md): customers and their Slack channels and owners (6.1), holidays, members and the Jira address (6.2), Slack names next to IDs (6.3), the optional quiet-failure alert (6.4, off by default), and deleting an issue registered by mistake (6.6).
- **Not built:** 6.5, picking owners from a Slack list.
- Requirements: AD-01 to AD-11 in [5. Admin page](../requirements.md#5-admin-page) and MB-01 to MB-06 in [6. Sign-in and members](../requirements.md#6-sign-in-and-members).

## Before you start

- [Phase 3](phase-3.md) is complete: you can sign in and open the settings page.
- [Phase 5](README.md#build-order-for-a-new-setup) is complete: the alert workflows and their tables exist.

## Steps

### 6.1 Connect a customer from the settings page

Do this after [Phase 5A, step 2A.2](phase-5a.md) (Slack app). `admin` and `operator` members connect a customer to a Slack channel, set its owners, send a test message and disconnect it.

- **Where:** VM shell in `<OPS_DIR>`, then the browser, `/admin/`.
- **Do:**
  1. If the Slack token was left empty in 3.4, paste the block below.
  2. In **고객사 연결**, pick a customer that shows *채널 없음* and click **연결하기**.
  3. **Slack 채널 ID** `<TEST_CHANNEL_ID>`, **정 담당 멤버 ID** `<OWNER_SLACK_MEMBER_ID>`, **변경 사유** `연결 확인`.
  4. Click **테스트 메시지** and check in Slack that the message mentions the right person. Click **저장**.
  5. To take the test connection away, open the customer again (**수정**) → **연결 해제** → **해제**, type a reason and click **해제** again.
- **Paste:**

  ```bash
  cd <OPS_DIR>
  read -r -s -p 'Slack bot token: ' v; echo
  sudo sed -i '/^OPSFLOW_SLACK_BOT_TOKEN=/d' .env
  printf 'OPSFLOW_SLACK_BOT_TOKEN=%s\n' "$v" | sudo tee -a .env >/dev/null; unset v
  sudo docker compose up -d backend
  ```

- **Success:** a green note *테스트 메시지를 보냈습니다…*; then *… 연결을 저장했습니다.* and *연결됨*; **변경 기록** shows `route.test` and `route.create` (`route.delete` after sub-step 5).
- **If it fails:** *보내지 못했습니다(not_in_channel)…*: run `/invite @OpsFlow` in the channel. *(not_configured)*: the token is missing; do sub-step 1. *(invalid_auth)*: the token is wrong. A field turns red: the value is a name instead of an ID.

> **Placeholders**
> - `<TEST_CHANNEL_ID>`: a Slack channel for this check with the bot invited (`/invite @OpsFlow`), not a customer's channel. Slack → the channel name → **About** → **Channel ID** (starts with `C`).
> - `<OWNER_SLACK_MEMBER_ID>`: your own Slack member ID: your profile → **⋮** → **Copy member ID** ([Phase 5C, step 5C.3](phase-5c.md#5c3-set-each-customers-owners)).

### 6.2 Use holidays, members and the Jira address

Who may change what on the settings page:

| Action | What it changes | Roles |
| --- | --- | --- |
| Global switch **켜기** (shown only when one is off) | `alert_setting.enabled`, `ai_enabled`, `check_enabled`; turning one off is refused | `admin` |
| Per-customer **이 고객사 알림 받기** (special cases only) | `alert_route.enabled` (step 6.1) | `admin`, `operator` |
| Jira link address **바꾸기** | `alert_setting.jira_site_url` | `admin` |
| **휴무일** add and delete | `alert_holiday` | `admin`, `operator` |
| **회원** add and change | `opsflow_member`; the last enabled `admin` cannot be demoted or turned off | `admin` |

Every change writes one `admin_audit` row with the previous and new values.

- **Where:** the browser, `/admin/`, signed in with an `admin` member.
- **Do:**
  1. **Jira 링크 주소** → **바꾸기**: check that the box shows `https://<JIRA_SITE>` and click **취소**.
  2. **휴무일**: pick a date, type a name and click **추가**; then **삭제** it. Add the public holidays of the year before the briefing goes live.
  3. **회원**: open your own row, choose another role and click **저장**: while you are the only admin it answers *마지막 관리자입니다…*. Click **취소**.
- **Success:** each change shows a short note at the bottom and appears in **변경 기록** (`holiday.add`, `holiday.delete`).
- **If it fails:** *관리자만 바꿀 수 있는 설정입니다*: the signed-in member is not `admin`. `permission denied for table …` in `sudo docker compose logs backend`: a migration of [Phase 1C, step 1C.7](phase-1c.md#1c7-create-every-table) is missing.

> **Placeholder** `<JIRA_SITE>`: see [Phase 2B, step 2B.4](phase-2b.md#2b4-read-create-metadata-and-note-the-ids).
>
> **Note:** a member added here still needs a line in the sign-in file ([admin manual, *Add a person*](../operations-runbook.md)).

### 6.3 Show Slack names next to IDs

The settings page shows `이름(ID)` for each channel and owner. `backend` asks Slack and remembers names for ten minutes.

- **Where:** Slack app settings, then the browser.
- **Do:** in **OAuth & Permissions** → **Bot Token Scopes**, check that `users:read`, `channels:read` and `groups:read` are there; add what is missing and click **Reinstall to Workspace**. Then reload `/admin/`.
- **Success:** **고객사 연결** shows names with IDs in brackets; in **수정** a check mark and the name appear under each ID.
- **If it fails:** a yellow note *Slack 이름을 보려면 봇에 … 권한이 필요합니다*: that scope is missing or the app was not reinstalled; IDs still work. *Slack에서 찾지 못함*: the ID is wrong or from another workspace.

### 6.4 Turn on the quiet-failure alert (optional, off)

Off by default: while `OPSFLOW_OPS_CHANNEL_ID` is empty, `backend` does not watch, and people check the runs with the [admin manual](../operations-runbook.md) (*Check every business day*). When it is on, `backend` checks every five minutes, apart from n8n, so it also notices when n8n is down. On a business day it posts once to an operations channel when:

| Run | Deadline (KST) | Alert when | Not expected when |
| --- | --- | --- | --- |
| Morning briefing (09:00) | 09:30 | no `alert_run` row today, or the last one has customers it could not send to | **알림** switch off |
| Daytime check (14:00) | 14:30 | the same for the check | **알림** or **업무 중 확인** switch off |

Each kind is posted at most once a day. The watch does not cover `backend` itself being down.

- **Where:** Slack, then VM shell in `<OPS_DIR>`.
- **Do:** create a private Slack channel for OpsFlow operations, add the people who should be told, run `/invite @OpsFlow` in it and copy its channel ID (channel name → **About** → **Channel ID**). Then paste the block.
- **Paste:**

  ```bash
  cd <OPS_DIR>
  read -r -p 'ops channel ID: ' v
  sudo sed -i '/^OPSFLOW_OPS_CHANNEL_ID=/d' .env
  printf 'OPSFLOW_OPS_CHANNEL_ID=%s\n' "$v" | sudo tee -a .env >/dev/null; unset v
  sudo docker compose up -d backend
  sleep 5; sudo docker compose logs --tail 5 backend
  ```

- **Success:** the log shows `watch on: briefing 09:30, check 14:30 KST`.
- **If it fails:** `watch off: OPSFLOW_OPS_CHANNEL_ID not set`: the ID is missing or is a channel name; it starts with `C` or `G`. `slack not_in_channel`: run `/invite @OpsFlow` in the channel. `slack not_configured`: the Slack token is missing (6.1).

### 6.6 Delete an issue registered by mistake

An `admin` or `operator` types an issue key on the settings page, sees its title, and deletes it. The Jira issue goes first; then OpsFlow's own records go in one step, so the same mail or JSM request can be registered again.

| Deleted | Kept |
| --- | --- |
| The Jira issue with its comments and attachments | Similar-issue comments already left on other issues |
| Registration records: `jira_submission_guard`, `mail_message`, `jsm_request` | Slack messages and `alert_sent`, the record of alerts sent |
| Similar-issue data: `similar_issue_card` (the vector is in this row), `similar_issue_run`, `similar_issue_link` | `admin_audit`, with who deleted which issue and its title |
| The AI judgement: `ai_issue_insight` | |

Workflow `opsflow-intake-delete-api`:

| Node | What it does |
| --- | --- |
| `Webhook - 삭제 요청 수신` → `Code - 삭제 요청 검증` | Receives `action` (`check` or `delete`) and `key`. The signed-in ID comes from nginx, not from the page |
| `Postgres - 삭제 권한과 대상 확인` | Checks the role in `opsflow_member` and that OpsFlow has records of the key ([`delete-target.sql`](../../workflows/opsflow-intake-delete-api/delete-target.sql)) |
| `Jira - 봇 권한 조회`, `Jira - 이슈 조회` → `Code - 이슈 확인 결과` | Reads the issue. Stops when it was not registered by OpsFlow, has subtasks, moved to another space, or `opsflow-bot` may not delete it. Jira also answers 404 when it may not show an issue, so a 404 counts as *already deleted* only while the bot can see the space |
| `If - 삭제 실행` | For `check`, answers with the title and changes nothing |
| `Jira - 이슈 삭제` → `Code - Jira 삭제 결과` | Deletes the issue. Goes on only when Jira confirms it |
| `Postgres - 관련 기록 정리` | Deletes the records and writes one `admin_audit` row in one statement ([`delete-cleanup.sql`](../../workflows/opsflow-intake-delete-api/delete-cleanup.sql)) |

**A deleted Jira issue cannot be restored.** Check with a synthetic issue first.

- **Where:** Jira, then n8n, then the VM shell, then the browser.
- **Do:**
  1. Give `opsflow-bot` a role of its own that may delete issues. The member role (구성원) cannot, and people keep that role unchanged.
     1. Jira → the request space → **스페이스 설정** (Space settings) → **액세스** (Access) → the gear at the top right → **역할 관리** (Manage roles) → **구성원** (Member) → **복제** (Duplicate).
     2. Name `OpsFlow Bot`, description `OpsFlow 연동 계정 전용. 구성원 권한에 업무 항목 삭제를 더함`. Under *이슈 관리*, tick only **이슈 삭제** (Delete issues) and leave the rest as it is. Leave the assignment box at the bottom empty and click **만들기** (Create).
     3. In the access list, open the role of `opsflow-bot` and tick `OpsFlow Bot`. **구성원** may stay ticked: the permissions add up, and the row shows *여러 (2개 역할)*.

     The token needs no change: `write:jira-work` includes deleting issues.
  2. Open the current [`setup.html`](../../workflows/setup.html) as in [Phase 2B, step 2B.8b](phase-2b.md#2b8b-enter-your-values-and-copy-the-workflows), enter your values, and paste `opsflow-intake-delete-api` as a new workflow with the tags `opsflow`, `intake`, `api`.
  3. **Publish** it. **Version name** `v1.0.0 - 최초 배포`, **Describe changes** `잘못 등록한 이슈 확인과 삭제, 관련 기록 정리`.
  4. Put the nginx template and the page on the VM with the block of [admin manual, *Apply a change from GitHub*](../operations-runbook.md#apply-a-change-from-github). There is no migration and no new `.env` value.
  5. Paste the block below in the VM shell. It checks that the path is closed without sign-in.
  6. In the intake web, register one synthetic request and note its key.
  7. Open `/admin/` → **잘못 등록한 이슈 정리** and type the key. Check the title, click **`<ISSUE_KEY>` 삭제**, then **삭제**.
- **Paste:**

  ```bash
  cd <OPS_DIR>
  curl -s -o /dev/null -w 'delete without sign-in %{http_code}\n' -X POST \
    -H 'Content-Type: application/json' -H 'X-OpsFlow-Request: 1' -d '{"action":"check","key":"ABC-1"}' \
    "http://$(sudo grep -oP '^OPSFLOW_WEB_BIND=\K.*' .env || echo 127.0.0.1):8080/api/intake/v1/delete"
  ```

- **Success:** the workflow has 24 nodes and no red warning. The block prints `delete without sign-in 401`. After sub-step 7 a note says *… 이슈를 삭제하고 관련 기록을 정리했습니다*, the key no longer opens in Jira, and **변경 기록** shows `issue.delete`. Typing the key again says *OpsFlow로 등록한 이슈가 아니거나 없는 키입니다*.
- **If it fails:**
  - **복제** or **만들기** is blocked, or Jira asks you to upgrade: the Free plan cannot create or change space roles.
  - *(HTTP 403)*: the **Webhook** node uses another Header Auth credential than the other intake workflows. Pick `opsflow-intake-webhook-key` and publish again.
  - The block prints `404`: nginx still has the old template; do sub-step 4 again.
  - *이슈 삭제 기능이 응답하지 않습니다(HTTP 404)*: the workflow is not published.
  - *OpsFlow 계정에 Jira 이슈 삭제 권한이 없습니다*: do sub-step 1. Also check that `opsflow-bot` has the role `OpsFlow Bot` in the access list.
  - *Jira에서 이슈를 확인하지 못했습니다*: n8n → **Executions** → `opsflow-intake-delete-api`, and look at the output of `Jira - 봇 권한 조회` and `Jira - 이슈 조회`. `401`: the token expired.
  - *Jira 이슈는 삭제됐지만 OpsFlow 기록을 정리하지 못했습니다*: type the same key again. The page says it is already deleted in Jira, and **남은 기록 정리** removes the rest.

> **Placeholder** `<ISSUE_KEY>`: the key of the synthetic issue you registered in sub-step 6, on the intake web's result screen.
>
> **Note:** if `opsflow-similar-card` or `opsflow-similar-suggest` is running at the moment of deletion, it can write its card once more. Type the key again a few minutes later: if anything is left, **남은 기록 정리** appears.

### Update later

To bring in a new version, follow [admin manual, *Apply GitHub changes*](../operations-runbook.md): pull, apply new migrations, then run the blocks of 3.5 and 3.6 again. Then reload the browser with Ctrl+Shift+R.

## Exit check

- An `operator` connects a customer, the test message mentions the right owner, and the change is in `admin_audit`.
- An `operator` can change holidays but not the switches; the last admin cannot be demoted.
- An `operator` deletes a synthetic issue by its key, and the same mail can be registered again. An `engineer` does not see the panel.

## 한국어

### 범위

- **설정하는 것:** [Phase 3](phase-3.md#한국어)에서 만든 설정 화면에서 고객사와 Slack 채널·담당자(6.1), 휴무일·회원·Jira 주소(6.2), ID 옆 Slack 이름(6.3), 선택 기능인 조용한 실패 알림(6.4, 기본으로 꺼 둠), 잘못 등록한 이슈 삭제(6.6).
- **만들지 않은 것:** 6.5, Slack 목록에서 담당자 고르기.
- 요구사항: [5. 관리자 페이지](../requirements.md#5-관리자-페이지)의 AD-01~11과 [6. 로그인과 회원](../requirements.md#6-로그인과-회원)의 MB-01~06.

### 시작 전에

- [Phase 3](phase-3.md#한국어)을 마쳐 로그인하고 설정 화면을 열 수 있습니다.
- [Phase 5](README.md#신규-구축-순서)를 마쳐 알림 워크플로와 테이블이 있습니다.

### 단계

#### 6.1 설정 화면에서 고객사 연결

[Phase 5A의 2A.2](phase-5a.md#한국어)(Slack 앱) 뒤에 합니다. `admin`과 `operator` 회원이 고객사를 Slack 채널에 연결하고, 담당자를 정하고, 테스트 메시지를 보내고, 연결을 해제합니다.

- **화면:** `<OPS_DIR>`의 VM 셸, 이어서 브라우저 `/admin/`.
- **할 일:**
  1. 3.4에서 Slack 토큰을 비워 두었으면 아래 블록을 붙여 넣습니다.
  2. **고객사 연결**에서 *채널 없음*인 고객사를 골라 **연결하기**를 누릅니다.
  3. **Slack 채널 ID** `<TEST_CHANNEL_ID>`, **정 담당 멤버 ID** `<OWNER_SLACK_MEMBER_ID>`, **변경 사유** `연결 확인`.
  4. **테스트 메시지**를 누르고 Slack에서 맞는 사람이 멘션됐는지 본 뒤 **저장**을 누릅니다.
  5. 시험용 연결을 없애려면 고객사를 다시 열고(**수정**) **연결 해제** → **해제**를 누르고, 사유를 넣고 **해제**를 한 번 더 누릅니다.
- **붙여 넣을 내용:**

  ```bash
  cd <OPS_DIR>
  read -r -s -p 'Slack bot token: ' v; echo
  sudo sed -i '/^OPSFLOW_SLACK_BOT_TOKEN=/d' .env
  printf 'OPSFLOW_SLACK_BOT_TOKEN=%s\n' "$v" | sudo tee -a .env >/dev/null; unset v
  sudo docker compose up -d backend
  ```

- **성공 시:** 초록 안내 *테스트 메시지를 보냈습니다…*, 이어서 *… 연결을 저장했습니다.*와 *연결됨*. **변경 기록**에 `route.test`와 `route.create`(5번 뒤에는 `route.delete`)가 있습니다.
- **실패 시 확인:** *보내지 못했습니다(not_in_channel)…*: 채널에서 `/invite @OpsFlow`. *(not_configured)*: 토큰이 없습니다. 1번을 합니다. *(invalid_auth)*: 토큰이 틀렸습니다. 칸이 빨개지면 ID가 아니라 이름을 넣은 것입니다.

> **참고**
> - `<TEST_CHANNEL_ID>`: 봇을 초대한(`/invite @OpsFlow`) 확인용 Slack 채널. 고객사 채널이 아닙니다. Slack → 채널 이름 → **정보** → **채널 ID**(`C`로 시작).
> - `<OWNER_SLACK_MEMBER_ID>`: 내 Slack 멤버 ID. 프로필 → **⋮** → **멤버 ID 복사**([Phase 5C의 5C.3](phase-5c.md#한국어)).

#### 6.2 휴무일·회원·Jira 주소 쓰기

설정 화면에서 누가 무엇을 바꿀 수 있는지는 이렇습니다.

| 작업 | 바뀌는 곳 | 역할 |
| --- | --- | --- |
| 전체 스위치 **켜기**(꺼져 있을 때만 보임) | `alert_setting.enabled`, `ai_enabled`, `check_enabled`. 끄기는 거부 | `admin` |
| 고객사별 **이 고객사 알림 받기**(특수한 경우만) | `alert_route.enabled`(6.1) | `admin`, `operator` |
| Jira 링크 주소 **바꾸기** | `alert_setting.jira_site_url` | `admin` |
| **휴무일** 추가·삭제 | `alert_holiday` | `admin`, `operator` |
| **회원** 추가·변경 | `opsflow_member`. 마지막으로 켜진 `admin`은 역할을 내리거나 끌 수 없음 | `admin` |

모든 변경은 이전 값과 새 값을 담은 `admin_audit` 행 하나를 남깁니다.

- **화면:** `admin` 회원으로 로그인한 브라우저 `/admin/`.
- **할 일:**
  1. **Jira 링크 주소** → **바꾸기**: 상자에 `https://<JIRA_SITE>`가 보이는지 확인하고 **취소**를 누릅니다.
  2. **휴무일**: 날짜를 고르고 이름을 넣어 **추가**, 그다음 **삭제**합니다. 브리핑을 켜기 전에 그해 공휴일을 넣어 둡니다.
  3. **회원**: 내 줄을 열어 다른 역할을 고르고 **저장**: 관리자가 나 하나뿐이면 *마지막 관리자입니다…*로 답합니다. **취소**를 누릅니다.
- **성공 시:** 변경마다 아래쪽에 짧은 안내가 뜨고 **변경 기록**에 남습니다(`holiday.add`, `holiday.delete`).
- **실패 시 확인:** *관리자만 바꿀 수 있는 설정입니다*: 로그인한 회원이 `admin`이 아닙니다. `sudo docker compose logs backend`에 `permission denied for table …`: [Phase 1C의 1C.7](phase-1c.md#1c7-테이블-모두-만들기)에서 빠진 마이그레이션이 있습니다.

> **참고** `<JIRA_SITE>`: [Phase 2B의 2B.4](phase-2b.md#한국어).
>
> 여기서 추가한 회원도 로그인하려면 로그인 파일에 한 줄이 있어야 합니다([관리자 매뉴얼 「사람 추가」](../operations-runbook.md#한국어)).

#### 6.3 Slack ID 옆에 이름 보이기

설정 화면은 채널과 담당자를 `이름(ID)`로 보여 줍니다. `backend`가 Slack에 묻고 이름을 10분 동안 기억합니다.

- **화면:** Slack 앱 설정, 이어서 브라우저.
- **할 일:** **OAuth & Permissions** → **Bot Token Scopes**에 `users:read`, `channels:read`, `groups:read`가 있는지 봅니다. 빠진 것을 넣고 **Reinstall to Workspace**를 누른 뒤 `/admin/`을 새로 고칩니다.
- **성공 시:** **고객사 연결**에 이름과 괄호 안 ID가 보이고, **수정**에서 ID 칸 아래에 체크 표시와 이름이 나옵니다.
- **실패 시 확인:** 노란 안내 *Slack 이름을 보려면 봇에 … 권한이 필요합니다*: 그 권한이 없거나 앱을 다시 설치하지 않았습니다. ID는 그대로 동작합니다. *Slack에서 찾지 못함*: ID가 틀렸거나 다른 워크스페이스의 ID입니다.

#### 6.4 조용한 실패 알림 켜기(선택, 꺼 둠)

기본은 꺼짐입니다. `OPSFLOW_OPS_CHANNEL_ID`가 비어 있으면 `backend`는 감시하지 않고, 사람이 [관리자 매뉴얼](../operations-runbook.md#한국어)(「영업일마다 확인할 것」)로 확인합니다. 켜면 `backend`가 n8n과 따로 5분마다 확인하므로 n8n이 멈춘 것도 알아챕니다. 영업일에 다음 경우 운영 채널에 한 번 알립니다.

| 실행 | 마감(KST) | 알리는 경우 | 기대하지 않는 경우 |
| --- | --- | --- | --- |
| 아침 브리핑(09:00) | 09:30 | 오늘 `alert_run` 기록이 없거나, 마지막 실행에 보내지 못한 고객사가 있음 | **알림** 스위치 꺼짐 |
| 업무 중 확인(14:00) | 14:30 | 확인에 대해 같은 경우 | **알림**이나 **업무 중 확인** 스위치 꺼짐 |

종류마다 하루 한 번만 보냅니다. `backend` 자체가 멈춘 것은 이 감시가 잡지 못합니다.

- **화면:** Slack, 이어서 `<OPS_DIR>`의 VM 셸.
- **할 일:** Slack에 OpsFlow 운영용 비공개 채널을 만들고, 알림을 받을 사람을 넣고, 채널에서 `/invite @OpsFlow`를 실행한 뒤 채널 ID를 복사합니다(채널 이름 → **정보** → **채널 ID**). 그다음 블록을 붙여 넣습니다.
- **붙여 넣을 내용:**

  ```bash
  cd <OPS_DIR>
  read -r -p 'ops channel ID: ' v
  sudo sed -i '/^OPSFLOW_OPS_CHANNEL_ID=/d' .env
  printf 'OPSFLOW_OPS_CHANNEL_ID=%s\n' "$v" | sudo tee -a .env >/dev/null; unset v
  sudo docker compose up -d backend
  sleep 5; sudo docker compose logs --tail 5 backend
  ```

- **성공 시:** 로그에 `watch on: briefing 09:30, check 14:30 KST`가 보입니다.
- **실패 시 확인:** `watch off: OPSFLOW_OPS_CHANNEL_ID not set`: ID가 없거나 채널 이름을 넣었습니다. ID는 `C`나 `G`로 시작합니다. `slack not_in_channel`: 채널에서 `/invite @OpsFlow`. `slack not_configured`: Slack 토큰이 없습니다(6.1).

#### 6.6 잘못 등록한 이슈 삭제하기

`admin`이나 `operator`가 설정 화면에 이슈 키를 넣어 제목을 확인하고 삭제합니다. Jira 이슈를 먼저 지우고, 이어서 OpsFlow 기록을 한 번에 지웁니다. 그래서 같은 메일이나 JSM 요청을 다시 등록할 수 있습니다.

| 지우는 것 | 남는 것 |
| --- | --- |
| Jira 이슈와 그 댓글·첨부 | 다른 이슈에 이미 달린 유사 이슈 댓글 |
| 등록 기록: `jira_submission_guard`, `mail_message`, `jsm_request` | Slack 메시지와 발송 이력 `alert_sent` |
| 유사 이슈 데이터: `similar_issue_card`(벡터가 이 행에 있음), `similar_issue_run`, `similar_issue_link` | `admin_audit`. 누가 어떤 제목의 이슈를 지웠는지 남음 |
| AI 판단: `ai_issue_insight` | |

워크플로 `opsflow-intake-delete-api`:

| 노드 | 하는 일 |
| --- | --- |
| `Webhook - 삭제 요청 수신` → `Code - 삭제 요청 검증` | `action`(`check` 또는 `delete`)과 `key`를 받음. 로그인 ID는 화면이 아니라 nginx가 넘긴 값을 씀 |
| `Postgres - 삭제 권한과 대상 확인` | `opsflow_member`의 역할과, 그 키의 OpsFlow 기록이 있는지 확인([`delete-target.sql`](../../workflows/opsflow-intake-delete-api/delete-target.sql)) |
| `Jira - 봇 권한 조회`, `Jira - 이슈 조회` → `Code - 이슈 확인 결과` | 이슈를 읽음. OpsFlow로 등록하지 않았거나, 하위 작업이 있거나, 다른 스페이스로 옮겼거나, `opsflow-bot`에 삭제 권한이 없으면 멈춤. Jira는 볼 권한이 없을 때도 404를 주므로, 봇이 스페이스를 볼 수 있을 때의 404만 *이미 삭제됨*으로 봄 |
| `If - 삭제 실행` | `check`면 제목을 돌려주고 아무것도 바꾸지 않음 |
| `Jira - 이슈 삭제` → `Code - Jira 삭제 결과` | 이슈를 삭제. Jira가 확인해 준 때만 이어 감 |
| `Postgres - 관련 기록 정리` | 문장 하나로 기록을 지우고 `admin_audit`에 한 줄을 남김([`delete-cleanup.sql`](../../workflows/opsflow-intake-delete-api/delete-cleanup.sql)) |

**삭제한 Jira 이슈는 복구할 수 없습니다.** 가상 이슈로 먼저 확인합니다.

- **화면:** Jira, 이어서 n8n, VM 셸, 브라우저.
- **할 일:**
  1. `opsflow-bot`에 이슈를 삭제할 수 있는 전용 역할을 줍니다. 구성원 역할로는 삭제할 수 없고, 사람들의 구성원 역할은 그대로 둡니다.
     1. Jira → 요청 스페이스 → **스페이스 설정**(Space settings) → **액세스**(Access) → 오른쪽 위 톱니바퀴 → **역할 관리**(Manage roles) → **구성원**(Member) → **복제**(Duplicate).
     2. 이름 `OpsFlow Bot`, 설명 `OpsFlow 연동 계정 전용. 구성원 권한에 업무 항목 삭제를 더함`. *이슈 관리* 아래에서 **이슈 삭제**(Delete issues)만 체크하고 나머지는 그대로 둡니다. 맨 아래 할당 칸은 비워 두고 **만들기**(Create)를 누릅니다.
     3. 액세스 목록에서 `opsflow-bot`의 역할을 열어 `OpsFlow Bot`을 체크합니다. **구성원**은 체크된 채로 두어도 됩니다. 권한이 합쳐지고, 목록에는 *여러 (2개 역할)*로 보입니다.

     토큰은 바꾸지 않습니다. `write:jira-work`에 이슈 삭제가 들어 있습니다.
  2. [Phase 2B의 2B.8b](phase-2b.md#2b8b-값을-넣고-워크플로-복사하기)처럼 최신 [`setup.html`](../../workflows/setup.html)을 열어 값을 넣고, `opsflow-intake-delete-api`를 새 워크플로로 붙여 넣습니다. 태그는 `opsflow`, `intake`, `api`입니다.
  3. **Publish**합니다. **Version name** `v1.0.0 - 최초 배포`, **Describe changes** `잘못 등록한 이슈 확인과 삭제, 관련 기록 정리`.
  4. [관리자 매뉴얼 「GitHub 변경 반영」](../operations-runbook.md#github-변경-반영)의 블록으로 nginx 템플릿과 화면을 VM에 넣습니다. 마이그레이션과 새 `.env` 값은 없습니다.
  5. 아래 블록을 VM 셸에 붙여 넣어, 로그인하지 않으면 경로가 막히는지 확인합니다.
  6. 접수 웹에서 가상 요청 하나를 등록하고 키를 적어 둡니다.
  7. `/admin/` → **잘못 등록한 이슈 정리**에 그 키를 넣습니다. 제목을 확인하고 **`<ISSUE_KEY>` 삭제**, 이어서 **삭제**를 누릅니다.
- **붙여 넣을 내용:**

  ```bash
  cd <OPS_DIR>
  curl -s -o /dev/null -w 'delete without sign-in %{http_code}\n' -X POST \
    -H 'Content-Type: application/json' -H 'X-OpsFlow-Request: 1' -d '{"action":"check","key":"ABC-1"}' \
    "http://$(sudo grep -oP '^OPSFLOW_WEB_BIND=\K.*' .env || echo 127.0.0.1):8080/api/intake/v1/delete"
  ```

- **성공 시:** 워크플로는 노드 24개이고 빨간 경고가 없습니다. 블록은 `delete without sign-in 401`을 보여 줍니다. 7번 뒤에는 *… 이슈를 삭제하고 관련 기록을 정리했습니다*가 뜨고, Jira에서 그 키가 열리지 않으며, **변경 기록**에 `issue.delete`가 있습니다. 같은 키를 다시 넣으면 *OpsFlow로 등록한 이슈가 아니거나 없는 키입니다*가 나옵니다.
- **실패 시 확인:**
  - **복제**나 **만들기**가 막혀 있거나 업그레이드 안내가 뜸: Free 요금제에서는 스페이스 역할을 만들거나 바꿀 수 없습니다.
  - *(HTTP 403)*: **Webhook** 노드의 Header Auth 자격 증명이 다른 접수 워크플로와 다릅니다. `opsflow-intake-webhook-key`를 고르고 다시 Publish합니다.
  - 블록이 `404`: nginx가 예전 템플릿입니다. 4번을 다시 합니다.
  - *이슈 삭제 기능이 응답하지 않습니다(HTTP 404)*: 워크플로를 Publish하지 않았습니다.
  - *OpsFlow 계정에 Jira 이슈 삭제 권한이 없습니다*: 1번을 합니다. 액세스 목록에서 `opsflow-bot`에 `OpsFlow Bot` 역할이 있는지도 봅니다.
  - *Jira에서 이슈를 확인하지 못했습니다*: n8n → **Executions** → `opsflow-intake-delete-api`에서 `Jira - 봇 권한 조회`와 `Jira - 이슈 조회`의 출력을 봅니다. `401`이면 토큰이 만료됐습니다.
  - *Jira 이슈는 삭제됐지만 OpsFlow 기록을 정리하지 못했습니다*: 같은 키를 다시 넣습니다. Jira에서 이미 삭제됐다고 나오고, **남은 기록 정리**가 나머지를 지웁니다.

> **참고** `<ISSUE_KEY>`: 6번에서 등록한 가상 이슈의 키. 접수 웹의 등록 결과 화면에 있습니다.
>
> 삭제하는 순간 `opsflow-similar-card`나 `opsflow-similar-suggest`가 돌고 있으면 그 이슈의 카드를 한 번 더 쓸 수 있습니다. 몇 분 뒤 키를 다시 넣어 봅니다. 남은 것이 있으면 **남은 기록 정리**가 나옵니다.

#### 나중에 갱신하기

새 버전은 [관리자 매뉴얼 「GitHub 변경 반영」](../operations-runbook.md#한국어)대로 넣습니다. 저장소를 받고, 새 마이그레이션을 적용하고, 3.5와 3.6의 블록을 다시 실행한 뒤 브라우저에서 Ctrl+Shift+R을 누릅니다.

### 완료 확인

- `operator`가 고객사를 연결하면 테스트 메시지에 맞는 담당자가 멘션되고, 변경이 `admin_audit`에 남습니다.
- `operator`는 휴무일은 바꿀 수 있지만 스위치는 못 바꾸고, 마지막 관리자는 역할을 내릴 수 없습니다.
- `operator`가 키로 가상 이슈를 삭제하면 같은 메일을 다시 등록할 수 있습니다. `engineer`에게는 이 칸이 보이지 않습니다.

---

**References / 참고 문서**

- [nginx: njs scripting language (`js_import`, `js_set`, `js_content`)](https://nginx.org/en/docs/njs/)
- [njs: WebCrypto (`crypto.subtle.deriveBits`, PBKDF2)](https://nginx.org/en/docs/njs/reference.html#builtin_crypto)
- [nginx: ngx_http_limit_req_module](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)
- [OWASP: Password Storage Cheat Sheet (PBKDF2)](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [MDN: Set-Cookie (`HttpOnly`, `SameSite`, `Secure`)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie)
- [nginx: ngx_http_proxy_module (`proxy_set_header`)](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_set_header)
- [nginx Docker image: using environment variables in templates](https://hub.docker.com/_/nginx)
- [PostgreSQL: GRANT](https://www.postgresql.org/docs/current/sql-grant.html), [CREATE ROLE](https://www.postgresql.org/docs/current/sql-createrole.html)
- [Slack API: chat.postMessage (errors such as `not_in_channel`)](https://api.slack.com/methods/chat.postMessage), [Formatting: mentioning users](https://api.slack.com/reference/surfaces/formatting#mentioning-users)
- [MDN: CORS preflight request](https://developer.mozilla.org/en-US/docs/Glossary/Preflight_request), [OWASP: CSRF prevention, custom request headers](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [Docker Compose: `build` and `up --build`](https://docs.docker.com/reference/compose-file/build/), [Docker: HEALTHCHECK](https://docs.docker.com/reference/dockerfile/#healthcheck)
- [node-postgres: parameterized queries](https://node-postgres.com/features/queries#parameterized-query), [Node.js: test runner](https://nodejs.org/api/test.html)
- [Jira Cloud REST: get create field metadata for a project and issue type](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/#api-rest-api-3-issue-createmeta-projectidorkey-issuetypes-issuetypeid-get)
- [nginx: `resolver` and variables in `proxy_pass`](https://nginx.org/en/docs/http/ngx_http_core_module.html#resolver)
- [PostgreSQL: data-modifying statements in WITH](https://www.postgresql.org/docs/current/queries-with.html#QUERIES-WITH-MODIFYING), [INSERT … ON CONFLICT](https://www.postgresql.org/docs/current/sql-insert.html#SQL-ON-CONFLICT)
- [Jira Cloud REST API: Issues (delete issue)](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/)
- [Jira Cloud REST API: Permissions (get my permissions)](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-permissions/)
- [Jira scopes: `write:jira-work`](https://developer.atlassian.com/cloud/jira/platform/scopes-for-oauth-2-3LO-and-forge-apps/)
- [Atlassian: Team-managed space permissions](https://support.atlassian.com/jira-software-cloud/docs/next-gen-permissions/)
- [Atlassian: Manage how people and agents access your team-managed space](https://support.atlassian.com/jira-software-cloud/docs/manage-how-people-access-your-team-managed-project/)
