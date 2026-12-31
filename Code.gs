/**
 * पहल (Pahal) — जलेऊ गाँव
 * Backend for the Pahal app: Google Sheet = database, Google Drive = photos.
 *
 * FIRST TIME: run setup() once from the editor (Run > setup). It creates the
 * spreadsheet, the sheets, the Drive folder and the owner code, and prints them
 * in the execution log. Then Deploy > New deployment > Web app,
 * "Execute as: Me", "Who has access: Anyone", and copy the /exec URL.
 */

var HEADERS = {
  Posts: ['id', 'createdAt', 'updatedAt', 'status', 'name', 'need', 'details', 'amount', 'contact', 'upiId', 'upiName', 'photo', 'qr'],
  Replies: ['id', 'postId', 'createdAt', 'name', 'text'],
  Reactions: ['id', 'postId', 'deviceId', 'reaction', 'updatedAt'],
  Config: ['key', 'value']
};
var REACTION_KEYS = ['help', 'good', 'bad'];

/* ------------------------------------------------------------------ setup */

function setup() {
  var props = PropertiesService.getScriptProperties();
  var ss;
  var id = props.getProperty('SHEET_ID');
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create('Pahal Jaleu — Data');
    props.setProperty('SHEET_ID', ss.getId());
  }

  Object.keys(HEADERS).forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    var want = HEADERS[name];
    var head = sh.getRange(1, 1, 1, want.length).getValues()[0];
    if (head.join('') !== want.join('')) {
      sh.getRange(1, 1, 1, want.length).setValues([want]);
    }
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, want.length).setFontWeight('bold');
  });

  var token = props.getProperty('OWNER_TOKEN');
  if (!token) {
    token = 'PAHAL-' + randomCode(4) + '-' + randomCode(4);
    props.setProperty('OWNER_TOKEN', token);
  }

  var cfg = ss.getSheetByName('Config');
  var rows = cfg.getDataRange().getValues();
  var hasToken = false;
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === 'owner_token') hasToken = true;
  }
  if (!hasToken) cfg.appendRow(['owner_token', token]);

  folder_();

  var out = [
    'पहल backend ready.',
    'Spreadsheet: ' + ss.getUrl(),
    'Owner code (मालिक कोड): ' + token,
    'Now: Deploy > New deployment > Web app > Execute as Me > Who has access: Anyone > Deploy.'
  ].join('\n');
  Logger.log(out);
  return out;
}

function randomCode(n) {
  var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var s = '';
  for (var i = 0; i < n; i++) s += abc.charAt(Math.floor(Math.random() * abc.length));
  return s;
}

/* ------------------------------------------------------------- transport */

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var action = p.action || 'list';
  try {
    if (action === 'list') return out(listAll());
    if (action === 'checkToken') return out({ ok: checkToken(p.token) });
    if (action === 'ping') return out({ ok: true, app: 'pahal', version: 1 });
    return out({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return out({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  var body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return out({ ok: false, error: 'bad_json' });
  }
  var action = body.action;
  try {
    if (action === 'list') return out(listAll());
    if (action === 'checkToken') return out({ ok: checkToken(body.token) });
    if (action === 'reply') return out(addReply(body));
    if (action === 'react') return out(addReaction(body));

    if (!checkToken(body.token)) return out({ ok: false, error: 'गलत मालिक कोड' });

    if (action === 'savePost') return out(savePost(body));
    if (action === 'setStatus') return out(setStatus(body));
    if (action === 'deletePost') return out(deletePost(body));
    return out({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return out({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function checkToken(token) {
  var want = PropertiesService.getScriptProperties().getProperty('OWNER_TOKEN');
  if (!want || !token) return false;
  return String(token).trim() === String(want).trim();
}

/* --------------------------------------------------------------- storage */

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error('setup() पहले चलाओ (Run > setup)');
}

function sheet_(name) {
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function readRows_(name) {
  var sh = sheet_(name);
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  var head = values[0];
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var obj = { _row: r + 1 };
    for (var c = 0; c < head.length; c++) obj[String(head[c])] = values[r][c];
    rows.push(obj);
  }
  return rows;
}

function rowValues_(name, obj) {
  return HEADERS[name].map(function (k) {
    var v = obj[k];
    return v === undefined || v === null ? '' : v;
  });
}

function iso(v) {
  if (!v) return '';
  if (v instanceof Date) return v.toISOString();
  var d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toISOString();
}

function folder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) {}
  }
  var it = DriveApp.getFoldersByName('Pahal Jaleu');
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder('Pahal Jaleu');
  props.setProperty('FOLDER_ID', folder.getId());
  return folder;
}

function uploadImage_(dataUrl, prefix) {
  if (!dataUrl || dataUrl.indexOf('data:') !== 0) return '';
  var m = /^data:(image\/[a-zA-Z0-9+.\-]+);base64,([\s\S]+)$/.exec(dataUrl);
  if (!m) throw new Error('फोटो ठीक नहीं है');
  var b64 = m[2].replace(/\s/g, '');
  if (b64.length > 6000000) throw new Error('फोटो बहुत बड़ी है');
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), m[1], prefix + '-' + Date.now() + '.png');
  var file = folder_().createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // some accounts block link sharing; the picture just will not load publicly
  }
  return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1200';
}

function newId_() {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* ------------------------------------------------------------------ read */

function listAll() {
  var posts = readRows_('Posts').filter(function (p) { return p.id; });
  var replies = readRows_('Replies');
  var reactions = readRows_('Reactions');

  var map = {};
  posts.forEach(function (p) {
    map[p.id] = {
      id: String(p.id),
      name: String(p.name || ''),
      need: String(p.need || ''),
      details: String(p.details || ''),
      amount: p.amount === '' ? '' : Number(p.amount) || '',
      contact: String(p.contact || ''),
      upiId: String(p.upiId || ''),
      upiName: String(p.upiName || p.name || ''),
      photo: String(p.photo || ''),
      qr: String(p.qr || ''),
      status: String(p.status || 'active'),
      createdAt: iso(p.createdAt),
      updatedAt: iso(p.updatedAt),
      reactions: { help: 0, good: 0, bad: 0 },
      replies: []
    };
  });

  replies.forEach(function (r) {
    var t = map[r.postId];
    if (!t) return;
    t.replies.push({ id: String(r.id), name: String(r.name || ''), text: String(r.text || ''), createdAt: iso(r.createdAt) });
  });

  var latest = {};
  reactions.forEach(function (r) {
    if (!map[r.postId]) return;
    if (REACTION_KEYS.indexOf(String(r.reaction)) < 0) return;
    latest[r.postId + '|' + r.deviceId] = r; // rows are unique per device already
  });
  Object.keys(latest).forEach(function (k) {
    var r = latest[k];
    var t = map[r.postId];
    if (t) t.reactions[String(r.reaction)] += 1;
  });

  var list = Object.keys(map).map(function (k) { return map[k]; });
  list.sort(function (a, b) {
    var A = a.status === 'done' ? 1 : 0, B = b.status === 'done' ? 1 : 0;
    if (A !== B) return A - B;
    return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
  });
  list = list.slice(0, 200);
  list.forEach(function (p) {
    p.replies.sort(function (a, b) { return (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0); });
  });

  return {
    ok: true,
    serverTime: new Date().toISOString(),
    config: { title: 'पहल', subtitle: 'जलेऊ गाँव' },
    posts: list
  };
}

/* ----------------------------------------------------------------- write */

function savePost(body) {
  var p = body.post || {};
  var name = String(p.name || '').trim().slice(0, 80);
  var need = String(p.need || '').trim().slice(0, 120);
  if (!name || !need) throw new Error('नाम और ज़रूरत ज़रूरी है');

  var photo = String(p.photo || '');
  var qr = String(p.qr || '');
  if (photo.indexOf('data:') === 0) photo = uploadImage_(photo, 'photo');
  if (qr.indexOf('data:') === 0) qr = uploadImage_(qr, 'qr');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_('Posts');
    var now = new Date();
    var row = {
      id: p.id ? String(p.id) : newId_(),
      createdAt: now,
      updatedAt: now,
      status: 'active',
      name: name,
      need: need,
      details: String(p.details || '').trim().slice(0, 1200),
      amount: p.amount === '' || p.amount === undefined ? '' : Number(p.amount) || '',
      contact: String(p.contact || '').trim().slice(0, 20),
      upiId: String(p.upiId || '').trim().slice(0, 80),
      upiName: String(p.upiName || name).trim().slice(0, 80),
      photo: photo,
      qr: qr
    };

    if (p.id) {
      var rows = readRows_('Posts');
      var found = null;
      for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === String(p.id)) found = rows[i];
      if (!found) throw new Error('पोस्ट नहीं मिली');
      row.createdAt = found.createdAt || now;
      row.status = found.status || 'active';
      sh.getRange(found._row, 1, 1, HEADERS.Posts.length).setValues([rowValues_('Posts', row)]);
    } else {
      sh.appendRow(rowValues_('Posts', row));
    }
    return { ok: true, id: row.id };
  } finally {
    lock.releaseLock();
  }
}

function setStatus(body) {
  var id = String(body.postId || '');
  var status = body.status === 'done' ? 'done' : 'active';
  var rows = readRows_('Posts');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === id) {
      var sh = sheet_('Posts');
      sh.getRange(rows[i]._row, HEADERS.Posts.indexOf('status') + 1).setValue(status);
      sh.getRange(rows[i]._row, HEADERS.Posts.indexOf('updatedAt') + 1).setValue(new Date());
      return { ok: true };
    }
  }
  throw new Error('पोस्ट नहीं मिली');
}

function deletePost(body) {
  var id = String(body.postId || '');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_('Posts');
    var rows = readRows_('Posts');
    for (var i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i].id) === id) sh.deleteRow(rows[i]._row);
    }
    ['Replies', 'Reactions'].forEach(function (name) {
      var s = sheet_(name);
      var rs = readRows_(name);
      for (var j = rs.length - 1; j >= 0; j--) {
        if (String(rs[j].postId) === id) s.deleteRow(rs[j]._row);
      }
    });
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function addReply(body) {
  var postId = String(body.postId || '');
  var text = String(body.text || '').trim().slice(0, 600);
  var name = String(body.name || '').trim().slice(0, 60);
  if (!postId || !text) throw new Error('जवाब खाली है');

  var exists = false;
  readRows_('Posts').forEach(function (p) { if (String(p.id) === postId) exists = true; });
  if (!exists) throw new Error('पोस्ट नहीं मिली');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    sheet_('Replies').appendRow(rowValues_('Replies', {
      id: newId_(),
      postId: postId,
      createdAt: new Date(),
      name: name,
      text: text
    }));
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function addReaction(body) {
  var postId = String(body.postId || '');
  var deviceId = String(body.deviceId || '').slice(0, 60);
  var reaction = String(body.reaction || '');
  if (!postId || !deviceId) throw new Error('रिएक्शन अधूरा है');
  if (reaction && REACTION_KEYS.indexOf(reaction) < 0) throw new Error('रिएक्शन गलत है');

  var exists = false;
  readRows_('Posts').forEach(function (p) { if (String(p.id) === postId) exists = true; });
  if (!exists) throw new Error('पोस्ट नहीं मिली');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_('Reactions');
    var rows = readRows_('Reactions');
    var mine = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].postId) === postId && String(rows[i].deviceId) === deviceId) mine = rows[i];
    }
    if (!reaction) {
      if (mine) sh.deleteRow(mine._row);
      return { ok: true };
    }
    if (mine) {
      sh.getRange(mine._row, 1, 1, HEADERS.Reactions.length).setValues([rowValues_('Reactions', {
        id: mine.id, postId: postId, deviceId: deviceId, reaction: reaction, updatedAt: new Date()
      })]);
    } else {
      sh.appendRow(rowValues_('Reactions', {
        id: newId_(), postId: postId, deviceId: deviceId, reaction: reaction, updatedAt: new Date()
      }));
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* --------------------------------------------------------------- helpers */

function ping() {
  return doGet({ parameter: { action: 'ping' } }).getContent();
}

function showToken() {
  var t = PropertiesService.getScriptProperties().getProperty('OWNER_TOKEN');
  Logger.log('Owner code: ' + t);
  return t;
}
