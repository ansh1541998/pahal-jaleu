/* पहल — Pahal app front end (vanilla JS, no build step) */
(function () {
  'use strict';

  var CFG = window.PAHAL_CONFIG || {};
  var params = new URLSearchParams(location.search);
  var API_URL = String(params.get('api') || CFG.apiUrl || '').trim();
  var LS = {
    token: 'pahal.owner.token',
    name: 'pahal.name',
    device: 'pahal.device',
    reactions: 'pahal.my.reactions',
    cache: 'pahal.cache.list'
  };


  var DEMO = params.get('demo') === '1';

  function demoPosts() {
    function ago(h) { return new Date(Date.now() - h * 3600000).toISOString(); }
    var qr = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#fff"/>' +
      '<g fill="#111">' +
      '<rect x="20" y="20" width="70" height="70"/><rect x="210" y="20" width="70" height="70"/><rect x="20" y="210" width="70" height="70"/>' +
      '<rect x="40" y="40" width="30" height="30" fill="#fff"/><rect x="230" y="40" width="30" height="30" fill="#fff"/><rect x="40" y="230" width="30" height="30" fill="#fff"/>' +
      '<rect x="110" y="30" width="20" height="20"/><rect x="150" y="60" width="20" height="20"/><rect x="120" y="100" width="20" height="20"/>' +
      '<rect x="170" y="120" width="20" height="20"/><rect x="110" y="160" width="20" height="20"/><rect x="160" y="180" width="20" height="20"/>' +
      '<rect x="200" y="140" width="20" height="20"/><rect x="230" y="180" width="20" height="20"/><rect x="120" y="220" width="20" height="20"/>' +
      '<rect x="180" y="240" width="20" height="20"/><rect x="240" y="240" width="20" height="20"/>' +
      '</g></svg>');
    return [
      { id: 'demo1', name: 'सुनीता देवी', need: 'बेटी की पढ़ाई के लिए किताबें और स्कूल फीस',
        details: 'बेटी 9वीं में है। स्कूल फीस और किताबों के लिए ₹4,000 चाहिए। पति मज़दूरी करते हैं, इस महीने काम नहीं मिला।',
        amount: 4000, contact: '9876543210', upiId: 'sunita@upi', upiName: 'सुनीता देवी',
        photo: '', qr: qr, status: 'active', createdAt: ago(5), updatedAt: ago(5),
        reactions: { help: 4, good: 2, bad: 0 },
        replies: [
          { id: 'r1', name: 'रामेश', text: 'मैं ₹500 भेज रहा हूँ। भगवान भला करे।', createdAt: ago(3) },
          { id: 'r2', name: '', text: 'किताबें मेरे पास पुरानी हैं, दे सकता हूँ।', createdAt: ago(1) }
        ] },
      { id: 'demo2', name: 'बलविंदर सिंह', need: 'दवाई के लिए मदद',
        details: 'BP और शुगर की दवाई हर महीने ₹1,200 की आती है। इस महीने तकलीफ़ है।',
        amount: 1200, contact: '', upiId: 'balwinder@upi', upiName: 'बलविंदर सिंह',
        photo: '', qr: qr, status: 'active', createdAt: ago(26), updatedAt: ago(26),
        reactions: { help: 1, good: 5, bad: 1 },
        replies: [{ id: 'r3', name: 'कुलदीप', text: 'डॉक्टर का नंबर भेज रहा हूँ, दवाई सस्ते में मिल जाएगी।', createdAt: ago(20) }] },
      { id: 'demo3', name: 'मीना', need: 'सिलाई मशीन के लिए',
        details: 'सिलाई सीखी है, मशीन हो तो घर से काम कर सकती हूँ।',
        amount: 6000, contact: '', upiId: '', upiName: '',
        photo: '', qr: '', status: 'done', createdAt: ago(72), updatedAt: ago(10),
        reactions: { help: 9, good: 7, bad: 0 },
        replies: [] }
    ];
  }

  var REACTIONS = [
    { key: 'help', label: 'मदद करूँगा', icon: '🙏' },
    { key: 'good', label: 'सही है', icon: '👍' },
    { key: 'bad', label: 'सही नहीं', icon: '👎' }
  ];

  var state = {
    posts: [],
    loading: true,
    offline: false,
    error: '',
    owner: false,
    token: localStorage.getItem(LS.token) || '',
    myReactions: readJSON(LS.reactions, {}),
    device: deviceId()
  };

  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function deviceId() {
    var d = localStorage.getItem(LS.device);
    if (!d) {
      d = 'd-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      try { localStorage.setItem(LS.device, d); } catch (e) {}
    }
    return d;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function initials(name) {
    var n = String(name || '?').trim();
    return n ? n.slice(0, 1).toUpperCase() : '?';
  }
  function timeAgo(iso) {
    var t = Date.parse(iso);
    if (!t) return '';
    var diff = Math.max(0, Date.now() - t) / 1000;
    if (diff < 60) return 'अभी';
    if (diff < 3600) return Math.floor(diff / 60) + ' मिनट पहले';
    if (diff < 86400) return Math.floor(diff / 3600) + ' घंटे पहले';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' दिन पहले';
    var d = new Date(t);
    return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function money(n) {
    var v = Number(n);
    if (!v || isNaN(v)) return '';
    return '₹' + v.toLocaleString('en-IN');
  }

  /* ---------- API ---------- */

  function apiPost(payload) {
    var body = JSON.stringify(payload);
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body,
      redirect: 'follow'
    }).then(function (res) {
      return res.text();
    }).then(function (text) {
      var data;
      try { data = JSON.parse(text); }
      catch (e) { throw new Error('सर्वर का जवाब समझ नहीं आया'); }
      if (!data || data.ok !== true) throw new Error((data && data.error) || 'कुछ गड़बड़ हो गई');
      return data;
    });
  }

  function apiList() {
    var url = API_URL + (API_URL.indexOf('?') >= 0 ? '&' : '?') + 'action=list&t=' + Date.now();
    return fetch(url, { cache: 'no-store' }).then(function (res) { return res.json(); });
  }

  function load() {
    if (DEMO) {
      state.posts = demoPosts().map(normalize);
      state.loading = false;
      state.owner = true;
      render();
      return;
    }
    if (!API_URL) { state.loading = false; render(); return; }
    state.loading = true; state.error = ''; render();
    apiList().then(function (data) {
      if (!data || data.ok !== true) throw new Error((data && data.error) || 'डेटा नहीं मिला');
      state.posts = (data.posts || []).map(normalize);
      state.offline = false;
      writeJSON(LS.cache, { at: Date.now(), posts: state.posts });
      if (data.config && data.config.title) {
        $('#appTitle').textContent = data.config.title;
      }
      state.loading = false;
      render();
    }).catch(function (err) {
      var cached = readJSON(LS.cache, null);
      if (cached && cached.posts && cached.posts.length) {
        state.posts = cached.posts.map(normalize);
        state.offline = true;
      } else {
        state.error = err && err.message ? err.message : 'नेटवर्क नहीं है';
      }
      state.loading = false;
      render();
    });
  }

  function normalize(p) {
    p.reactions = p.reactions || { help: 0, good: 0, bad: 0 };
    p.replies = p.replies || [];
    return p;
  }

  /* ---------- render ---------- */

  function render() {
    var list = $('#list');
    $('#fab').hidden = !(state.owner && (API_URL || DEMO));
    var ownerBtn = $('#ownerBtn');
    ownerBtn.classList.toggle('on', state.owner);

    if (!API_URL && !DEMO) {
      list.innerHTML =
        '<div class="empty"><div class="big">🛠️</div>' +
        '<h3>ऐप अभी जुड़ नहीं रहा</h3>' +
        '<p>बैकएंड का पता सेट नहीं है। मालिक इसे सेट करेगा, फिर ऐप चल जाएगा।</p></div>';
      return;
    }

    if (state.loading) {
      list.innerHTML = '<div class="skeleton-wrap"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>';
      return;
    }

    var banner = '';
    if (state.offline) {
      banner = '<div class="notice" style="margin:0 0 14px;background:#eef2f6;border-color:#dbe3ea;color:#334155">' +
        'इंटरनेट नहीं है — पुरानी सूची दिख रही है। नेट आने पर अपने आप नई सूची आ जाएगी।</div>';
    }
    if (state.error) {
      banner = '<div class="notice" style="margin:0 0 14px;background:#fdecec;border-color:#f5c9c9;color:#8a1f1f">' +
        esc(state.error) + ' <button class="btn" style="padding:2px 10px;min-height:0;color:#0f766e;font-weight:700" data-act="reload">फिर कोशिश करें</button></div>';
    }

    if (!state.posts.length) {
      list.innerHTML = banner +
        '<div class="empty"><div class="big">🌾</div>' +
        '<h3>अभी कोई ज़रूरत दर्ज नहीं है</h3>' +
        '<p>जब भी गाँव में किसी को मदद चाहिए होगी, यहाँ दिखेगा।</p></div>';
      return;
    }

    var active = state.posts.filter(function (p) { return p.status !== 'done'; });
    var done = state.posts.filter(function (p) { return p.status === 'done'; });

    var html = banner;
    html += active.map(cardHTML).join('');
    if (done.length) {
      html += '<div class="divider"></div><p class="muted" style="margin:0 0 10px">पूरी हो चुकी ज़रूरतें</p>';
      html += done.map(cardHTML).join('');
    }
    list.innerHTML = html;
  }

  function cardHTML(p) {
    var mine = state.myReactions[p.id] || '';
    var reactions = REACTIONS.map(function (r) {
      var n = p.reactions[r.key] || 0;
      return '<button class="react' + (mine === r.key ? ' mine' : '') + '" data-act="react" data-id="' + esc(p.id) + '" data-key="' + r.key + '" aria-pressed="' + (mine === r.key) + '">' +
        '<span aria-hidden="true">' + r.icon + '</span><span>' + r.label + '</span>' + (n ? '<b>' + n + '</b>' : '') + '</button>';
    }).join('');

    var thumb = p.photo
      ? '<img class="thumb" src="' + esc(p.photo) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';this.parentNode.classList.add(\'noimg\')">'
      : '';
    var thumbBox = '<div class="thumb-wrap">' + (thumb || '') +
      '<div class="thumb" style="' + (p.photo ? 'display:none' : '') + '">' + esc(initials(p.name)) + '</div></div>';

    var ownerBits = state.owner
      ? '<div class="owner-row">' +
        '<button class="btn btn-ghost" data-act="edit" data-id="' + esc(p.id) + '">✏️ बदलें</button>' +
        '<button class="btn btn-ghost" data-act="toggle" data-id="' + esc(p.id) + '">' + (p.status === 'done' ? '↩️ फिर चालू करें' : '✅ हो गया') + '</button>' +
        '</div>'
      : '';

    return '<article class="card' + (p.status === 'done' ? ' done' : '') + '" data-act="open" data-id="' + esc(p.id) + '">' +
      '<div class="card-top">' + thumbBox +
        '<div class="headline"><h2>' + esc(p.need) + (p.status === 'done' ? '<span class="badge done">हो गया</span>' : '') + '</h2>' +
        '<div class="who">' + esc(p.name) + ' · ' + timeAgo(p.createdAt) + '</div></div>' +
      '</div>' +
      (p.details ? '<p class="details">' + esc(p.details) + '</p>' : '') +
      (money(p.amount) ? '<div class="amount">ज़रूरत: ' + money(p.amount) + '</div>' : '') +
      '<div class="actions">' + reactions + '</div>' +
      '<div class="foot">' +
        '<button class="btn btn-primary" data-act="pay" data-id="' + esc(p.id) + '">QR देखें · मदद करें</button>' +
        '<button class="btn btn-ghost" data-act="open" data-id="' + esc(p.id) + '">💬 ' + (p.replies.length || '') + ' जवाब</button>' +
      '</div>' + ownerBits + '</article>';
  }

  /* ---------- modal ---------- */

  function openSheet(html) {
    var modal = $('#modal');
    $('#sheet').innerHTML = '<div class="grab"></div>' + html;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#sheet').scrollTop = 0;
  }
  function closeSheet() {
    $('#modal').hidden = true;
    $('#sheet').innerHTML = '';
    document.body.style.overflow = '';
  }

  function findPost(id) {
    for (var i = 0; i < state.posts.length; i++) if (state.posts[i].id === id) return state.posts[i];
    return null;
  }

  function detailHTML(p) {
    var mine = state.myReactions[p.id] || '';
    var reactions = REACTIONS.map(function (r) {
      var n = p.reactions[r.key] || 0;
      return '<button class="react' + (mine === r.key ? ' mine' : '') + '" data-act="react" data-id="' + esc(p.id) + '" data-key="' + r.key + '">' +
        '<span aria-hidden="true">' + r.icon + '</span><span>' + r.label + '</span>' + (n ? '<b>' + n + '</b>' : '') + '</button>';
    }).join('');

    var qrBlock = '';
    if (p.qr || p.upiId) {
      qrBlock = '<div class="qrbox">' +
        (p.qr ? '<img src="' + esc(p.qr) + '" alt="UPI QR — ' + esc(p.name) + '">' : '') +
        '<div style="margin-top:12px;font-weight:600">' + esc(p.upiName || p.name) + '</div>' +
        (p.upiId ? '<div class="muted" style="word-break:break-all">' + esc(p.upiId) + '</div>' : '') +
        (p.upiId ? '<a class="btn btn-amber btn-block" style="margin-top:12px;text-decoration:none" href="' + esc(upiLink(p)) + '">UPI ऐप में खोलें</a>' : '') +
        '<p class="hint">QR स्कैन करके या ऊपर वाले बटन से पैसा सीधे ' + esc(p.name) + ' के अपने UPI खाते में जाएगा। ऐप पैसा नहीं लेता।</p>' +
        '</div>';
    } else {
      qrBlock = '<div class="qrbox"><p class="hint">इस पोस्ट में QR नहीं डाला गया है। मदद के लिए सीधे संपर्क करें।</p></div>';
    }

    var contact = p.contact
      ? '<a class="btn btn-ghost btn-block" style="margin-top:10px;text-decoration:none" href="tel:' + esc(p.contact) + '">📞 ' + esc(p.contact) + '</a>'
      : '';

    var replies = p.replies.length
      ? p.replies.map(function (r) {
          return '<div class="reply"><div class="r-top"><span class="r-name">' + esc(r.name || 'गाँव वाला') + '</span><span>' + timeAgo(r.createdAt) + '</span></div>' +
            '<p>' + esc(r.text) + '</p></div>';
        }).join('')
      : '<p class="muted">अभी कोई जवाब नहीं। पहला जवाब तुम दो।</p>';

    return '<div class="sheet-head"><h2>ज़रूरत</h2><button class="close" data-act="close" aria-label="बंद करें">✕</button></div>' +
      (p.photo ? '<img class="hero" src="' + esc(p.photo) + '" alt="">' : '') +
      '<h2 style="font-size:1.2rem">' + esc(p.need) + '</h2>' +
      '<div class="who" style="margin-top:4px">' + esc(p.name) + (p.village ? ' · ' + esc(p.village) : '') + ' · ' + timeAgo(p.createdAt) + '</div>' +
      (p.details ? '<p class="details">' + esc(p.details) + '</p>' : '') +
      (money(p.amount) ? '<div class="amount">ज़रूरत: ' + money(p.amount) + '</div>' : '') +
      qrBlock + contact +
      '<div class="actions" style="margin-top:14px">' + reactions + '</div>' +
      '<div class="divider"></div>' +
      '<div class="replies"><h3>जवाब (' + p.replies.length + ')</h3>' + replies +
        '<form class="reply-form" data-form="reply" data-id="' + esc(p.id) + '">' +
          '<input type="text" name="name" maxlength="40" placeholder="तुम्हारा नाम (वैकल्पिक)" value="' + esc(localStorage.getItem(LS.name) || '') + '">' +
          '<div class="row"><input type="text" name="text" maxlength="500" placeholder="अपनी बात लिखो…" required>' +
          '<button class="btn btn-primary" type="submit" style="flex:0 0 auto">भेजें</button></div>' +
        '</form>' +
      '</div>';
  }

  function upiLink(p) {
    var q = ['pa=' + encodeURIComponent(p.upiId || ''), 'pn=' + encodeURIComponent(p.upiName || p.name || ''), 'cu=INR'];
    if (p.amount) q.push('am=' + encodeURIComponent(p.amount));
    return 'upi://pay?' + q.join('&');
  }

  /* ---------- owner ---------- */

  function ownerSheet() {
    if (state.owner) {
      openSheet('<div class="sheet-head"><h2>मालिक</h2><button class="close" data-act="close">✕</button></div>' +
        '<p class="muted">तुम मालिक के रूप में लॉगिन हो। पोस्ट जोड़, बदल और बंद कर सकते हो।</p>' +
        '<div class="owner-row" style="margin-top:16px">' +
        '<button class="btn btn-ghost" data-act="new">+ नई ज़रूरत</button>' +
        '<button class="btn btn-danger" data-act="logout">लॉगआउट</button></div>');
      return;
    }
    openSheet('<div class="sheet-head"><h2>मालिक लॉगिन</h2><button class="close" data-act="close">✕</button></div>' +
      '<p class="muted">सिर्फ़ मालिक पोस्ट कर सकता है। नीचे अपना गुप्त कोड डालो।</p>' +
      '<form data-form="owner" style="margin-top:16px">' +
        '<div class="field"><label for="tok">मालिक कोड</label>' +
        '<input id="tok" type="text" name="token" autocomplete="off" autocapitalize="off" spellcheck="false" required></div>' +
        '<button class="btn btn-primary btn-block" type="submit">लॉगिन करें</button>' +
      '</form>');
  }

  function editorSheet(post) {
    var p = post || {};
    var isNew = !post;
    openSheet('<div class="sheet-head"><h2>' + (isNew ? 'नई ज़रूरत' : 'ज़रूरत बदलो') + '</h2><button class="close" data-act="close">✕</button></div>' +
      '<form data-form="post" data-id="' + esc(p.id || '') + '">' +
        '<div class="field"><label for="f-name">किसे मदद चाहिए? (नाम)</label>' +
          '<input id="f-name" type="text" name="name" maxlength="60" required value="' + esc(p.name || '') + '"></div>' +
        '<div class="field"><label for="f-need">क्या चाहिए? (छोटा शीर्षक)</label>' +
          '<input id="f-need" type="text" name="need" maxlength="90" required placeholder="जैसे: बेटी की पढ़ाई के लिए किताबें" value="' + esc(p.need || '') + '"></div>' +
        '<div class="field"><label for="f-details">पूरी बात</label>' +
          '<textarea id="f-details" name="details" maxlength="800" placeholder="क्या हुआ, क्या ज़रूरत है, कितना…">' + esc(p.details || '') + '</textarea></div>' +
        '<div class="field"><label for="f-amount">कितने पैसे की ज़रूरत है (₹) — वैकल्पिक</label>' +
          '<input id="f-amount" type="number" name="amount" min="0" step="1" inputmode="numeric" value="' + esc(p.amount || '') + '"></div>' +
        '<div class="field"><label for="f-contact">फ़ोन नंबर — वैकल्पिक</label>' +
          '<input id="f-contact" type="tel" name="contact" maxlength="15" inputmode="tel" value="' + esc(p.contact || '') + '"></div>' +
        '<div class="field"><label for="f-upi">UPI ID — वैकल्पिक (QR के साथ अच्छा रहता है)</label>' +
          '<input id="f-upi" type="text" name="upiId" maxlength="60" autocapitalize="off" spellcheck="false" placeholder="jaise: name@upi" value="' + esc(p.upiId || '') + '"></div>' +
        '<div class="field"><label>UPI QR की फोटो</label>' +
          '<label class="file-btn' + (p.qr ? ' has' : '') + '" for="f-qr"><span>' + (p.qr ? 'QR लगा हुआ है — बदलने के लिए दबाओ' : 'QR की फोटो चुनो') + '</span><span>📷</span></label>' +
          '<input id="f-qr" type="file" accept="image/*" class="sr" data-img="qr">' +
          '<img class="preview" id="prev-qr" src="' + esc(p.qr || '') + '" alt="" style="' + (p.qr ? '' : 'display:none') + '">' +
          '<div class="sub">UPI ऐप में अपना QR दिखाओ, स्क्रीनशॉट लो, वही यहाँ लगाओ।</div></div>' +
        '<div class="field"><label>फोटो — वैकल्पिक</label>' +
          '<label class="file-btn' + (p.photo ? ' has' : '') + '" for="f-photo"><span>' + (p.photo ? 'फोटो लगी है — बदलने के लिए दबाओ' : 'फोटो चुनो') + '</span><span>🖼️</span></label>' +
          '<input id="f-photo" type="file" accept="image/*" class="sr" data-img="photo">' +
          '<img class="preview" id="prev-photo" src="' + esc(p.photo || '') + '" alt="" style="' + (p.photo ? '' : 'display:none') + '">' +
          '<div class="sub">फोटो रखने से भरोसा बढ़ता है।</div></div>' +
        '<button class="btn btn-primary btn-block" type="submit" style="margin-top:6px">सेव करो</button>' +
        (isNew ? '' : '<button class="btn btn-danger btn-block" type="button" data-act="delete" data-id="' + esc(p.id) + '" style="margin-top:10px">पोस्ट हटाओ</button>') +
      '</form>');
    // stash existing images so a save without re-picking keeps them
    $('#sheet').dataset.photo = p.photo || '';
    $('#sheet').dataset.qr = p.qr || '';
  }

  /* ---------- images ---------- */

  function compressImage(file, maxSide, quality, asPng) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('फाइल नहीं पढ़ी गई')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('फोटो नहीं खुली')); };
        img.onload = function () {
          var w = img.naturalWidth, h = img.naturalHeight;
          var scale = Math.min(1, maxSide / Math.max(w, h));
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          var ctx = c.getContext('2d');
          if (!asPng) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(asPng ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- toast ---------- */

  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  /* ---------- actions ---------- */

  function react(postId, key) {
    var p = findPost(postId);
    if (!p) return;
    var prev = state.myReactions[postId] || '';
    var next = prev === key ? '' : key;

    // optimistic
    if (prev && p.reactions[prev] > 0) p.reactions[prev]--;
    if (next) p.reactions[next] = (p.reactions[next] || 0) + 1;
    if (next) state.myReactions[postId] = next; else delete state.myReactions[postId];
    writeJSON(LS.reactions, state.myReactions);
    render();
    if (!$('#modal').hidden && findPost(postId)) {
      // refresh open detail
      var sheetScroll = $('#sheet').scrollTop;
      $('#sheet').innerHTML = '<div class="grab"></div>' + detailHTML(p);
      $('#sheet').scrollTop = sheetScroll;
    }

    apiPost({ action: 'react', postId: postId, reaction: next, deviceId: state.device })
      .catch(function () { toast('रिएक्शन सेव नहीं हुआ — नेट चेक करो'); });
  }

  function submitReply(form) {
    var postId = form.dataset.id;
    var nameEl = form.querySelector('[name=name]');
    var textEl = form.querySelector('[name=text]');
    var text = (textEl.value || '').trim();
    var name = (nameEl.value || '').trim();
    if (!text) return;
    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    if (name) localStorage.setItem(LS.name, name);
    apiPost({ action: 'reply', postId: postId, text: text, name: name, deviceId: state.device })
      .then(function () {
        textEl.value = '';
        toast('जवाब भेज दिया');
        return load().then(function () {
          var p = findPost(postId);
          if (p && !$('#modal').hidden) {
            var sheetScroll = $('#sheet').scrollTop;
            $('#sheet').innerHTML = '<div class="grab"></div>' + detailHTML(p);
            $('#sheet').scrollTop = sheetScroll + 200;
          }
        });
      })
      .catch(function (err) { toast('भेजा नहीं गया: ' + (err.message || '')); btn.disabled = false; });
  }

  function savePost(form) {
    var id = form.dataset.id || '';
    var sheet = $('#sheet');
    var data = {
      action: 'savePost',
      token: state.token,
      post: {
        id: id,
        name: form.name.value.trim(),
        need: form.need.value.trim(),
        details: form.details.value.trim(),
        amount: form.amount.value.trim(),
        contact: form.contact.value.trim(),
        upiId: form.upiId.value.trim(),
        upiName: form.name.value.trim(),
        photo: sheet.dataset.photo || '',
        qr: sheet.dataset.qr || ''
      }
    };
    if (!data.post.name || !data.post.need) { toast('नाम और क्या चाहिए — दोनों भरो'); return; }
    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    btn.textContent = 'सेव हो रहा है…';
    apiPost(data).then(function () {
      closeSheet();
      toast('सेव हो गया');
      load();
    }).catch(function (err) {
      toast('सेव नहीं हुआ: ' + (err.message || ''));
      btn.disabled = false;
      btn.textContent = 'सेव करो';
    });
  }

  /* ---------- events ---------- */

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) {
      if (e.target.id === 'modal') closeSheet();
      return;
    }
    var act = el.dataset.act;
    var id = el.dataset.id;

    if (act === 'close') { closeSheet(); return; }
    if (act === 'reload') { load(); return; }
    if (act === 'react') { e.stopPropagation(); react(id, el.dataset.key); return; }
    if (act === 'open') { var p = findPost(id); if (p) openSheet(detailHTML(p)); return; }
    if (act === 'pay') {
      var pp = findPost(id);
      if (pp) openSheet(detailHTML(pp));
      setTimeout(function () {
        var qr = $('#sheet .qrbox');
        if (qr) qr.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      return;
    }
    if (act === 'new') { editorSheet(null); return; }
    if (act === 'edit') { var ep = findPost(id); if (ep) editorSheet(ep); return; }
    if (act === 'toggle') {
      var tp = findPost(id);
      if (!tp) return;
      apiPost({ action: 'setStatus', token: state.token, postId: id, status: tp.status === 'done' ? 'active' : 'done' })
        .then(function () { load(); })
        .catch(function (err) { toast('नहीं हुआ: ' + (err.message || '')); });
      return;
    }
    if (act === 'delete') {
      if (!confirm('यह पोस्ट हटाना है? जवाब भी हट जाएंगे।')) return;
      apiPost({ action: 'deletePost', token: state.token, postId: id })
        .then(function () { closeSheet(); toast('हट गया'); load(); })
        .catch(function (err) { toast('नहीं हुआ: ' + (err.message || '')); });
      return;
    }
    if (act === 'logout') {
      state.token = ''; state.owner = false;
      localStorage.removeItem(LS.token);
      closeSheet(); render(); toast('लॉगआउट हो गया');
      return;
    }
  });

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form.dataset.form) return;
    e.preventDefault();
    if (form.dataset.form === 'owner') {
      var tok = (form.token.value || '').trim();
      if (!tok) return;
      apiPost({ action: 'checkToken', token: tok }).then(function (data) {
        if (!data.ok) throw new Error('कोड गलत है');
        state.token = tok; state.owner = true;
        localStorage.setItem(LS.token, tok);
        closeSheet(); render(); toast('लॉगिन हो गया');
      }).catch(function (err) { toast(err.message || 'कोड गलत है'); });
      return;
    }
    if (form.dataset.form === 'post') { savePost(form); return; }
    if (form.dataset.form === 'reply') { submitReply(form); return; }
  });

  document.addEventListener('change', function (e) {
    var input = e.target;
    if (!input.dataset || !input.dataset.img) return;
    var kind = input.dataset.img;
    var file = input.files && input.files[0];
    if (!file) return;
    var isQr = kind === 'qr';
    var label = input.previousElementSibling;
    if (label) label.querySelector('span').textContent = 'तैयार हो रहा है…';
    compressImage(file, isQr ? 700 : 1000, 0.72, isQr).then(function (dataUrl) {
      if (dataUrl.length > 900000) { toast('फोटो बहुत बड़ी है — दूसरी चुनो'); return; }
      $('#sheet').dataset[kind] = dataUrl;
      var prev = $('#prev-' + kind);
      if (prev) { prev.src = dataUrl; prev.style.display = ''; }
      if (label) {
        label.classList.add('has');
        label.querySelector('span').textContent = isQr ? 'QR लग गया — बदलने के लिए दबाओ' : 'फोटो लग गई — बदलने के लिए दबाओ';
      }
    }).catch(function (err) { toast(err.message || 'फोटो नहीं लगी'); });
  });

  $('#ownerBtn').addEventListener('click', ownerSheet);
  $('#fab').addEventListener('click', function () { editorSheet(null); });

  // verify a stored owner token once at boot
  function verifyToken() {
    if (!state.token || !API_URL) return;
    apiPost({ action: 'checkToken', token: state.token }).then(function (data) {
      state.owner = data.ok === true;
      if (!state.owner) { state.token = ''; localStorage.removeItem(LS.token); }
      render();
    }).catch(function () {});
  }

  // PWA
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  load();
  verifyToken();
  setInterval(function () { if (!document.hidden && $('#modal').hidden) load(); }, 120000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && $('#modal').hidden) load();
  });
})();
