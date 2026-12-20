#!/usr/bin/env python3
"""Sinh database.rules.json và chèn vào FIREBASE.md (mục 3). Chạy: python3 tools/make_rules.py"""
import json, re, pathlib
AUTH = "auth != null"
ADMIN = "root.child('admins').child(auth.uid).exists()"
def role(r): return f"root.child('users').child(auth.uid).child('role').val() === '{r}'"
COLLAB, TEACHER = role('collab'), role('teacher')
STAFF = f"({ADMIN} || {COLLAB} || {TEACHER})"
MOD = f"({ADMIN} || {COLLAB})"
TTL = 7200000  # 2 giờ

def stale_child(root, key): return f"(root.child('{root}').child({key}).child('at').isNumber() && root.child('{root}').child({key}).child('at').val() < now - {TTL})"
def stale_self(): return f"(data.child('at').isNumber() && data.child('at').val() < now - {TTL})"

# ---- game nhiều người (mprooms) ----
MH = "root.child('mprooms').child($room).child('host').val() === auth.uid"
MEM = "root.child('mprooms').child($room).child('players').child(auth.uid).exists()"
ST = stale_child('mplobby', '$room')
MDEL = f"{AUTH} && !newData.exists() && ({MH} || {MEM} || {ST} || {ADMIN})"
MDELI = f"!newData.exists() && ({MEM} || {ST} || {ADMIN})"

# ---- lớp học 1-1 (calls) ----
CH = "root.child('calls').child($code).child('host').val() === auth.uid"
CG = "root.child('calls').child($code).child('guest').val() === auth.uid"
CP = f"{AUTH} && ({CH} || {CG})"

rules = {"rules": {
  # dữ liệu phiên bản cũ: chỉ admin được xem/dọn
  "rooms": {".read": f"{AUTH} && {ADMIN}", ".write": f"{AUTH} && {ADMIN}"},
  "lobby": {".read": f"{AUTH} && {ADMIN}", ".write": f"{AUTH} && {ADMIN}"},

  "mprooms": {
    ".read": f"{AUTH} && {ADMIN}",
    "$room": {
      ".read": AUTH,
      ".validate": "$room.matches(/^[0-9]{4}$/)",
      ".write": MDEL,
      "host": {".write": f"{AUTH} && !data.exists() && newData.val() === auth.uid"},
      "meta": {".write": f"{AUTH} && (!data.exists() || {MH})"},
      "pub": {".write": f"{AUTH} && {MH}"},
      "bots": {".write": f"{AUTH} && {MH}"},
      "history": {".write": f"{AUTH} && {MH}"},
      "players": {"$uid": {".write": f"{AUTH} && (auth.uid === $uid || {MH})"}},
      "act": {".write": f"{AUTH} && {MH}", "$uid": {".write": f"{AUTH} && auth.uid === $uid"}},
      "chat": {".write": f"{AUTH} && {MH}", "$id": {".write": f"{AUTH} && !data.exists() && newData.child('uid').val() === auth.uid", ".validate": "newData.child('text').isString() && newData.child('text').val().length <= 200"}},
      # tín hiệu WebRTC cho voice chat: voice/<người nhận>/<người gửi>/<id> – người gửi phải là thành viên phòng; người nhận được xoá hộp thư của mình
      "voice": {".write": f"{AUTH} && {MH}", "$to": {".write": f"{AUTH} && auth.uid === $to && !newData.exists()", "$from": {".write": f"{AUTH} && auth.uid === $from && {MEM}", "$id": {".write": f"{AUTH} && auth.uid === $to && !newData.exists()", ".validate": "newData.hasChildren(['t']) && newData.child('t').isString() && (!newData.child('d').exists() || newData.child('d').val().length <= 12000)"}}}}
    }
  },
  "mpprivate": {"$room": {".write": f"{AUTH} && ({MH} || ({MDELI}))", "$uid": {".read": f"{AUTH} && auth.uid === $uid", ".write": f"{AUTH} && auth.uid === $uid && !newData.exists()"}}},
  "mpstate": {"$room": {".read": f"{AUTH} && {MH}", ".write": f"{AUTH} && ({MH} || ({MDELI}))"}},
  "mplobby": {".read": AUTH, ".indexOn": ["at"], "$code": {".write": f"{AUTH} && (root.child('mprooms').child($code).child('host').val() === auth.uid || {ADMIN} || (!newData.exists() && {stale_self()}))"}},

  "calls": {
    ".read": f"{AUTH} && {ADMIN}",
    "$code": {
      ".read": AUTH, ".validate": "$code.matches(/^[0-9]{4}$/)",
      ".write": f"{AUTH} && !newData.exists() && (data.child('host').val() === auth.uid || {ADMIN})",
      "host": {".write": f"{AUTH} && !data.exists() && newData.val() === auth.uid"},
      "hostName": {".write": f"{AUTH} && {CH}"}, "title": {".write": f"{AUTH} && {CH}"}, "lang": {".write": f"{AUTH} && {CH}"}, "createdAt": {".write": f"{AUTH} && {CH}"},
      "guest": {".write": f"{AUTH} && ((!data.exists() && newData.val() === auth.uid) || data.val() === auth.uid || {CH})"},
      "guestName": {".write": CP}, "offer": {".write": CP}, "answer": {".write": CP}, "ice": {".write": CP}, "boardclr": {".write": CP}, "cap": {".write": CP}, "notes": {".write": CP}, "board": {".write": CP}, "chat": {".write": CP}
    }
  },
  "calllobby": {".read": AUTH, ".indexOn": ["at"], "$code": {".write": f"{AUTH} && ({CH} || {ADMIN} || (!newData.exists() && {stale_self()}))"}},

  # ---- Làng Nông Vui: làng chia sẻ của người chơi (chỉ chủ ghi thông tin, ai cũng thả tim +1) ----
  "villages": {".read": AUTH, ".indexOn": ["info/at"], "$u": {
    "info": {".write": f"{AUTH} && auth.uid === $u", ".validate": "newData.hasChildren(['n', 'lv', 'at']) && newData.child('n').isString() && newData.child('n').val().length <= 20 && newData.child('lv').isNumber() && newData.child('lv').val() <= 99"},
    "likes": {".write": f"{AUTH} && newData.isNumber() && newData.val() === (data.exists() ? data.val() : 0) + 1"}}},

  # ---- thống kê truy cập ----
  "stats": {
    "total": {".read": AUTH, ".write": f"{AUTH} && newData.isNumber() && newData.val() === (data.exists() ? data.val() : 0) + 1"},
    "unique": {".read": AUTH, ".write": f"{AUTH} && newData.isNumber() && newData.val() === (data.exists() ? data.val() : 0) + 1"},
    "ips": {".read": f"{AUTH} && {ADMIN}", "$h": {".read": AUTH, ".write": f"{AUTH} && $h.length === 16",
      "first": {".validate": "!data.exists() && newData.isNumber()"}, "last": {".validate": "newData.isNumber()"},
      "n": {".validate": "newData.isNumber() && newData.val() === (data.exists() ? data.val() : 0) + 1"}, "$other": {".validate": "false"}}}
  },

  # ---- CMS: cấu hình & thông báo (ai cũng đọc được, chỉ admin / CTV ghi) ----
  "config": {".read": AUTH, "site": {".write": f"{AUTH} && {ADMIN}"}, "announce": {".write": f"{AUTH} && {MOD}"}, "autoclean": {".write": f"{AUTH} && {ADMIN}"}},

  # ---- file riêng tư của quản trị viên (vd. app/hoccntt): chỉ admin đọc/ghi ----
  "adminfiles": {".read": f"{AUTH} && {ADMIN}", ".write": f"{AUTH} && {ADMIN}"},

  # ---- tài khoản & phân quyền ----
  "admins": {".read": f"{AUTH} && {ADMIN}", "$uid": {
    ".read": f"{AUTH} && auth.uid === $uid",
    ".write": f"{AUTH} && ({ADMIN} || ($uid === auth.uid && newData.child('k').isString() && newData.child('k').val() === root.child('setup').child('secret').val()))"}},
  "users": {".read": f"{AUTH} && {ADMIN}", "$uid": {
    ".read": f"{AUTH} && (auth.uid === $uid || {ADMIN})",
    ".write": f"{AUTH} && ({ADMIN} || (auth.uid === $uid && !data.exists() && newData.child('role').val() === 'student'))",
    "name": {".read": f"{AUTH} && {STAFF}", ".write": f"{AUTH} && (auth.uid === $uid || {ADMIN})"},
    "email": {".write": f"{AUTH} && (auth.uid === $uid || {ADMIN})"},
    "requested": {".write": f"{AUTH} && (auth.uid === $uid || {ADMIN})", ".validate": "newData.val() === 'teacher' || newData.val() === 'collab'"},
    "role": {".write": f"{AUTH} && {ADMIN}", ".validate": "newData.val() === 'student' || newData.val() === 'teacher' || newData.val() === 'collab'"}}},
  # chỉ admin liệt kê cả danh sách email; giáo viên/CTV chỉ tra được đúng 1 email đã biết (không dò hàng loạt)
  "userIndex": {".read": f"{AUTH} && {ADMIN}", "$k": {".read": f"{AUTH} && {STAFF}", ".write": f"{AUTH} && ((!data.exists() && newData.val() === auth.uid && $k === auth.token.email.toLowerCase().replace('.', ',')) || {ADMIN})"}},

  # ---- thư viện khoá học / bài giao / kết quả ----
  "library": {
    "meta": {".read": AUTH, "$id": {
      ".write": f"{AUTH} && ({MOD} || ({TEACHER} && ((newData.exists() && newData.child('by').val() === auth.uid && (!data.exists() || data.child('by').val() === auth.uid)) || (!newData.exists() && data.child('by').val() === auth.uid))))",
      ".validate": "newData.hasChildren(['name', 'lang', 'by', 'at'])"}},
    "data": {"$id": {".read": AUTH,
      ".write": f"{AUTH} && ({MOD} || ({TEACHER} && root.child('library').child('meta').child($id).child('by').val() === auth.uid))",
      ".validate": "newData.isString() && newData.val().length < 300000"}}
  },
  # ---- Story (trang kể chuyện): ai cũng đọc được bản xuất bản; admin/CTV soạn ----
  "stories": {
    "meta": {".read": "true", "$id": {
      ".write": f"{AUTH} && {MOD}",
      ".validate": "newData.hasChildren(['title', 'slug', 'by', 'at']) && newData.child('title').isString() && newData.child('title').val().length <= 160 && newData.child('slug').isString() && newData.child('slug').val().matches(/^[a-z0-9]+(-[a-z0-9]+)*$/) && newData.child('slug').val().length <= 60"}},
    "data": {"$id": {
      ".read": f"root.child('stories').child('meta').child($id).child('pub').val() === true || ({AUTH} && {MOD})",
      ".write": f"{AUTH} && {MOD}",
      ".validate": "newData.isString() && newData.val().length < 400000"}},
    "slugs": {"$slug": {".read": "true",
      ".write": f"{AUTH} && {MOD} && (!newData.exists() || !data.exists() || data.val() === newData.val())",
      ".validate": "newData.isString() && $slug.matches(/^[a-z0-9]+(-[a-z0-9]+)*$/) && $slug.length <= 60"}}
  },
  # ---- Chùa Online (app/dichuaonline): cấu hình/lịch do admin+CTV; lời nguyện, bộ đếm, hiện diện do khách ghi; quà TikTok do relay (khoá server) hoặc admin ghi ----
  "dichua": {
    "config": {".read": "true", ".write": f"{AUTH} && {MOD}", ".validate": "newData.hasChildren() && newData.val() !== null"},
    "wishes": {".read": "true", "$id": {
      ".write": f"{AUTH} && ((!data.exists() && newData.exists()) || {MOD})",
      ".validate": "newData.hasChildren(['t', 'at']) && newData.child('t').isString() && newData.child('t').val().length > 0 && newData.child('t').val().length <= 500 && (!newData.child('n').exists() || (newData.child('n').isString() && newData.child('n').val().length <= 40))"}},
    "stats": {".read": "true", "$k": {".write": f"{AUTH} && ((newData.isNumber() && newData.val() === (data.exists() ? data.val() + 1 : 1)) || {MOD})", ".validate": "newData.isNumber() && newData.val() >= 0 && $k.matches(/^(flower|incense|bell|fish)$/)"}},
    "presence": {".read": "true", "$uid": {".write": f"{AUTH} && $uid === auth.uid", ".validate": "newData.hasChildren(['at'])"}},
    "gifts": {".read": "true", ".write": f"{AUTH} && {MOD}", "$id": {".validate": "newData.hasChildren(['u', 'g', 'at'])"}}
  },
  # ---- Lên Chùa Cầu An: vai trò nhân vật đặc biệt do admin cấp (bht = Ban hộ tự, tnv = Tình nguyện viên); chủ tài khoản chỉ đọc của mình ----
  "lcroles": {".read": f"{AUTH} && {ADMIN}", "$uid": {
    ".read": f"{AUTH} && ($uid === auth.uid || {ADMIN})", ".write": f"{AUTH} && {ADMIN}",
    ".validate": "newData.hasChildren(['r', 'at']) && newData.child('r').isString() && newData.child('r').val().matches(/^(bht|tnv|all)$/) && (!newData.child('n').exists() || (newData.child('n').isString() && newData.child('n').val().length <= 80))"}},
  # ---- Sài Gòn Du Ký 3D (games/saigon3d): hiện diện online, chat, xếp hạng vui. Chủ tài khoản ghi phần của mình; rác quá hạn ai cũng dọn được ----
  "saigon": {
    "players": {".read": "true", "$uid": {
      ".write": f"{AUTH} && ($uid === auth.uid || (data.exists() && !newData.exists() && data.child('at').isNumber() && data.child('at').val() < now - 90000) || {MOD})",
      ".validate": "newData.hasChildren(['n', 'x', 'z', 'at'])",
      "n": {".validate": "newData.isString() && newData.val().length <= 24"},
      "x": {".validate": "newData.isNumber() && newData.val() > -500 && newData.val() < 500"},
      "z": {".validate": "newData.isNumber() && newData.val() > -500 && newData.val() < 500"},
      "a": {".validate": "newData.isNumber()"},
      "e": {".validate": "newData.isString() && newData.val().length <= 10"},
      "av": {".validate": "newData.isString() && newData.val().length <= 24"},
      "at": {".validate": "newData.isNumber()"},
      "$other": {".validate": "false"}}},
    "chat": {".read": "true", "$id": {
      ".write": f"{AUTH} && ((!data.exists() && newData.exists()) || (data.exists() && !newData.exists() && data.child('at').isNumber() && data.child('at').val() < now - 3600000) || {MOD})",
      ".validate": "newData.hasChildren(['n', 't', 'at'])",
      "n": {".validate": "newData.isString() && newData.val().length <= 24"},
      "t": {".validate": "newData.isString() && newData.val().length > 0 && newData.val().length <= 120"},
      "at": {".validate": "newData.isNumber()"},
      "$other": {".validate": "false"}}},
    "rank": {".read": "true", ".indexOn": ["s"], "$uid": {
      ".write": f"{AUTH} && $uid === auth.uid",
      ".validate": "newData.hasChildren(['n', 's'])",
      "n": {".validate": "newData.isString() && newData.val().length <= 24"},
      "s": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 1000"},
      "k": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 20"},
      "$other": {".validate": "false"}}}
  },
  # ---- Đà Lạt Phố Hội 3D (games/dalat3d): hiện diện + quầy của người chơi, chat, xếp hạng doanh thu. Cùng khuôn với saigon ----
  "dalat": {
    "players": {".read": "true", "$uid": {
      ".write": f"{AUTH} && ($uid === auth.uid || (data.exists() && !newData.exists() && data.child('at').isNumber() && data.child('at').val() < now - 90000) || {MOD})",
      ".validate": "newData.hasChildren(['n', 'x', 'z', 'at'])",
      "n": {".validate": "newData.isString() && newData.val().length <= 24"},
      "x": {".validate": "newData.isNumber() && newData.val() > -500 && newData.val() < 500"},
      "z": {".validate": "newData.isNumber() && newData.val() > -500 && newData.val() < 500"},
      "a": {".validate": "newData.isNumber()"},
      "e": {".validate": "newData.isString() && newData.val().length <= 10"},
      "av": {".validate": "newData.isString() && newData.val().length <= 24"},
      "s": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 11"},
      "t": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 3"},
      "p": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 15"},
      "o": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 1"},
      "at": {".validate": "newData.isNumber()"},
      "$other": {".validate": "false"}}},
    "chat": {".read": "true", "$id": {
      ".write": f"{AUTH} && ((!data.exists() && newData.exists()) || (data.exists() && !newData.exists() && data.child('at').isNumber() && data.child('at').val() < now - 3600000) || {MOD})",
      ".validate": "newData.hasChildren(['n', 't', 'at'])",
      "n": {".validate": "newData.isString() && newData.val().length <= 24"},
      "t": {".validate": "newData.isString() && newData.val().length > 0 && newData.val().length <= 120"},
      "at": {".validate": "newData.isNumber()"},
      "$other": {".validate": "false"}}},
    "rank": {".read": "true", ".indexOn": ["s"], "$uid": {
      ".write": f"{AUTH} && $uid === auth.uid",
      ".validate": "newData.hasChildren(['n', 's'])",
      "n": {".validate": "newData.isString() && newData.val().length <= 24"},
      "s": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 5000000"},
      "k": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 60"},
      "$other": {".validate": "false"}}}
  },
  "teacherStudents": {"$t": {".read": f"{AUTH} && ($t === auth.uid || {ADMIN})", ".write": f"{AUTH} && (($t === auth.uid && {TEACHER}) || {ADMIN})"}},
  "assign": {"$s": {".read": f"{AUTH} && ($s === auth.uid || {TEACHER} || {ADMIN})", "$c": {
    ".write": f"{AUTH} && ({ADMIN} || ({TEACHER} && ((newData.exists() && newData.child('by').val() === auth.uid) || (!newData.exists() && data.child('by').val() === auth.uid))))"}}},
  "results": {"$s": {".read": f"{AUTH} && ($s === auth.uid || {TEACHER} || {ADMIN})", ".write": f"{AUTH} && {ADMIN}", "$id": {
    ".write": f"{AUTH} && $s === auth.uid && !data.exists()", ".validate": "newData.hasChildren(['c', 'ok', 'n', 'at'])",
    "c": {".validate": "newData.isString() && newData.val().length <= 120"},
    "ok": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 1000"},
    "n": {".validate": "newData.isNumber() && newData.val() > 0 && newData.val() <= 1000"},
    "at": {".validate": "newData.isNumber()"},
    "$other": {".validate": "false"}}}}
}}

root = pathlib.Path(__file__).resolve().parent.parent
(root / 'database.rules.json').write_text(json.dumps(rules, indent=2, ensure_ascii=False) + "\n")
md = root / 'FIREBASE.md'; s = md.read_text()
block = "```json\n" + json.dumps(rules, indent=2, ensure_ascii=False) + "\n```"
s2 = re.sub(r"```json\n.*?\n```", lambda m: block, s, count=1, flags=re.S)
md.write_text(s2); print("ok:", len(json.dumps(rules)), "bytes")
