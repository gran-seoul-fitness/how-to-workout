// ══════════════════════════════════════════════════════════════════
// 산타의 운동 비법서 · 코드 서버
// 시트: "산타 비법서 how to workout" → "비법서코드" 탭
// 머리줄: 코드 | 이름 | 입주사 | 회원ID | 발급일시 | 기기 | 열람일시 | 카카오계정ID | 카카오 이름 | 카카오 이메일
//
//  · POST {action:"issue", name, company, key}   ← 12월 챌린지 사이트에서 500P 교환할 때 (예전과 똑같음)
//      → {ok:true, code:"SANTA-XXXX-XXXX"}  (같은 회원이 다시 누르면 같은 코드)
//  · POST {action:"activate", code, token, device}  ← 비법서 사이트에서 '카카오로 시작하기'를 누를 때
//      → {ok:true, code} / {ok:false, err:"used"|"none"|"nocode"|"login"|"server"}
//      - 카카오 계정은 로그인 토큰을 Supabase에 직접 물어봐서 확인해요(사이트가 보낸 이름은 믿지 않음).
//      - 코드는 처음 연결한 카카오 계정 하나에만 묶여요. 다른 계정이면 "used".
//      - 코드 없이 로그인만 해도, 그 계정에 묶인 코드가 있으면 열어 줘요(새 폰·시크릿 모드).
//      - 예전에 휴대폰(기기)으로만 연 코드는, 그 휴대폰에서 카카오를 연결하면 그 계정으로 옮겨 묶여요.
//      - 다른 계정으로 옮겨야 하면: 그 줄의 '기기'·'카카오계정ID' 칸을 지우면 돼요.
//  · GET (주소를 브라우저로 열기) → {"ok":true,"sheet":"비법서코드","rows":N}  점검용
// ══════════════════════════════════════════════════════════════════
const BOOK_SHEET_ID = "1h0rXgPiMuAXwVGaoalPn_lEgdsPZTlmaY1R0OeTyHWI";
const BOOK_TAB = "비법서코드";
const BOOK_HEADER = ["코드", "이름", "입주사", "회원ID", "발급일시", "기기", "열람일시", "카카오계정ID", "카카오 이름", "카카오 이메일"];
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 헷갈리는 0·O·1·I 는 뺐어요
// 그랑서울 Supabase(공개용 주소·키). 로그인한 사람이 누구인지 확인하는 데만 써요.
const SB_URL = "https://wdpyntalpjjtrjfkjvuq.supabase.co";
const SB_KEY = "sb_publishable_Qudn21bm3LsoKPMmKX6Qlg_b8_6UFFi";

function bookSheet() {
  const ss = SpreadsheetApp.openById(BOOK_SHEET_ID);
  let sh = ss.getSheetByName(BOOK_TAB);
  if (!sh) {
    sh = ss.insertSheet(BOOK_TAB);
    sh.appendRow(BOOK_HEADER);
    sh.getRange(1, 1, 1, BOOK_HEADER.length).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  if (sh.getLastColumn() < BOOK_HEADER.length) {   // 예전 시트에 카카오 칸 머리글 추가
    sh.getRange(1, 1, 1, BOOK_HEADER.length).setValues([BOOK_HEADER]).setFontWeight("bold");
  }
  return sh;
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function norm(s) { return String(s || "").normalize("NFC").replace(/\s+/g, ""); }

function randomPart() {
  let s = "";
  for (let i = 0; i < 4; i++) s += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  return s;
}

// ── 발급: 예전 코드 그대로 ──
function issueCode(data) {
  if (!data.name) return { ok: false, err: "name" };
  const sh = bookSheet();
  const rows = sh.getDataRange().getValues();
  const key = String(data.key || "");
  // 같은 회원이 다시 누르면 처음 받은 코드를 그대로 돌려줘요 (회원ID → 이름+입주사 순서로 찾기)
  for (let i = 1; i < rows.length; i++) {
    if (key && String(rows[i][3]) === key && rows[i][0]) return { ok: true, code: String(rows[i][0]) };
  }
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] && norm(rows[i][1]) === norm(data.name) && norm(rows[i][2]) === norm(data.company)) {
      if (key && !rows[i][3]) sh.getRange(i + 1, 4).setValue(key);
      return { ok: true, code: String(rows[i][0]) };
    }
  }
  const used = {};
  for (let i = 1; i < rows.length; i++) used[String(rows[i][0])] = true;
  let code;
  do { code = "SANTA-" + randomPart() + "-" + randomPart(); } while (used[code]);
  sh.appendRow([code, data.name, data.company || "", key, new Date(), "", ""]);
  return { ok: true, code: code };
}

// ── 로그인 토큰으로 Supabase에 '누구인지' 직접 확인 ──
function whoIs(token) {
  if (!token) return null;
  const r = UrlFetchApp.fetch(SB_URL + "/auth/v1/user", {
    headers: { apikey: SB_KEY, Authorization: "Bearer " + token }, muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) return null;
  const u = JSON.parse(r.getContentText()), m = u.user_metadata || {};
  return { id: u.id, name: m.full_name || m.name || m.preferred_username || m.nickname || "", email: u.email || m.email || "" };
}

// ── 열기: 코드 ↔ 카카오 계정 ──
function activateCode(data) {
  const me = whoIs(data.token);
  if (!me) return { ok: false, err: "login" };
  const code = String(data.code || "").toUpperCase().trim();
  const device = String(data.device || "");
  const sh = bookSheet();
  const rows = sh.getDataRange().getValues();
  const stamp = i => sh.getRange(i + 1, 6, 1, 5).setValues([[rows[i][5] || device, rows[i][6] || new Date(), me.id, me.name, me.email]]);

  if (!code) {   // 코드 없이 로그인만: 이 계정에 묶인 코드가 있으면 열기
    for (let i = 1; i < rows.length; i++) if (String(rows[i][7]) === me.id) return { ok: true, code: String(rows[i][0]) };
    return { ok: false, err: "nocode" };
  }
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase().trim() !== code) continue;
    const acc = String(rows[i][7] || ""), owner = String(rows[i][5] || "");
    if (acc) return acc === me.id ? { ok: true, code: code } : { ok: false, err: "used" };
    if (owner && owner !== device) return { ok: false, err: "used" };   // 예전에 다른 폰으로만 연 코드
    stamp(i);
    return { ok: true, code: code };
  }
  return { ok: false, err: "none" };
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (err) { return out({ ok: false, err: "server" }); }
  try {
    const data = JSON.parse(e.postData.contents || "{}");
    if (data.action === "issue") return out(issueCode(data));
    if (data.action === "activate") return out(activateCode(data));
    return out({ ok: false, err: "action" });
  } catch (err) {
    logErr("doPost", err);
    return out({ ok: false, err: "server", detail: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// 서버 안에서 난 오류를 '에러로그' 탭에 남겨요(원인 찾기용)
function logErr(where, err) {
  try {
    const ss = SpreadsheetApp.openById(BOOK_SHEET_ID);
    const sh = ss.getSheetByName("에러로그") || ss.insertSheet("에러로그");
    if (sh.getLastRow() === 0) sh.appendRow(["시각", "어디서", "오류"]);
    sh.appendRow([new Date(), where, String(err && err.stack || err)]);
  } catch (e) { }
}

// ▶ 처음 한 번만: 편집기 위 함수 목록에서 '권한허용'을 고르고 ▶실행 → 허용
//   (시트 읽기·쓰기 + 카카오 로그인 확인용 외부 연결 권한을 받아요)
function 권한허용() {
  const n = Math.max(0, bookSheet().getLastRow() - 1);
  const r = UrlFetchApp.fetch(SB_URL + "/auth/v1/settings", { headers: { apikey: SB_KEY }, muteHttpExceptions: true });
  Logger.log("준비 완료 · 코드 " + n + "개 · 로그인 서버 응답 " + r.getResponseCode());
}

function doGet() {
  try { return out({ ok: true, sheet: BOOK_TAB, rows: Math.max(0, bookSheet().getLastRow() - 1) }); }
  catch (err) { return out({ ok: false, err: "server", detail: String(err) }); }
}
