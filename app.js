(function () {
  'use strict';
  var SUPABASE_URL = 'https://kiuhxcanbbfrzqzhhqhj.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_bSkwnCJzeiBYkVKtDFDSKA_f_zr6RXB';
  var REL = ['Parent', 'Spouse/Partner', 'Sibling', 'Child', 'Friend', 'Relative', 'Other'];
  var CONSENT_TEXT =
    'I am giving this information voluntarily so it can be used to contact me, or the people I have named, and to help ' +
    'responders in an emergency. I understand I can ask to see, correct, or remove it at any time. The people I named as ' +
    'emergency contacts have agreed to be listed. I understand that any special-assistance section is completely optional.';

  var SECTIONS = [
    { id: 'A', title: 'A. Your contact details', qs: [
      { key: 'fullName', label: 'What is your full name?', kind: 'text', req: true },
      { key: 'phone', label: 'What is your primary phone number?', kind: 'text', input: 'tel', req: true },
      { key: 'phone2', label: 'Do you have a secondary phone number?', kind: 'text', input: 'tel' },
      { key: 'email', label: 'What is your email address?', kind: 'text', input: 'email', req: true },
      { key: 'urgentBest', label: 'What is the best time or method to reach you in an urgent situation?', kind: 'text',
        chips: ['Call', 'Text', 'Email', 'Mornings', 'Evenings', 'Anytime'], mode: 'append' }
    ]},
    { id: 'B', title: 'B. Emergency contacts', note: 'Please choose someone who does not live in the unit.', qs: [
      { key: 'ec1Name', label: 'Primary emergency contact: full name', kind: 'text' },
      { key: 'ec1Relation', label: 'Primary emergency contact: relationship to you', kind: 'text', chips: REL, mode: 'replace' },
      { key: 'ec1Phone', label: 'Primary emergency contact: phone number', kind: 'text', input: 'tel' },
      { key: 'ec1Phone2', label: 'Do they have an alternate phone number?', kind: 'text', input: 'tel' },
      { key: 'ec2Name', label: 'Second emergency contact: full name', kind: 'text' },
      { key: 'ec2Relation', label: 'Second emergency contact: relationship to you', kind: 'text', chips: REL, mode: 'replace' },
      { key: 'ec2Phone', label: 'Second emergency contact: phone number', kind: 'text', input: 'tel' },
      { key: 'contactsAgreed', label: 'My emergency contacts have agreed to be listed.', kind: 'check' }
    ]},
    { id: 'C', title: 'C. People in the unit', qs: [
      { key: 'occupants', label: 'Who lives in the unit? Please list names, and age if a child.', kind: 'multi' },
      { key: 'occupantCount', label: 'How many people live in the unit in total?', kind: 'number' }
    ]},
    { id: 'D', title: 'D. Pets', note: 'For safety only.', qs: [
      { key: 'hasPets', label: 'I have pets in the unit.', kind: 'check' },
      { key: 'petsInfo', label: 'How many pets do you have, and what type?', kind: 'text',
        chips: ['Dog', 'Cat', 'Bird', 'Fish', 'Small animal', 'Other'], mode: 'append' },
      { key: 'petNames', label: 'What are their names?', kind: 'text' },
      { key: 'petNotes', label: "Is there anything responders or staff should know about the animal's temperament or behaviour?", kind: 'multi' }
    ]},
    { id: 'E', title: 'E. Vehicle and insurance', qs: [
      { key: 'vehicle', label: "What is your vehicle's make, model, and colour?", kind: 'text' },
      { key: 'plate', label: 'What is your licence plate number?', kind: 'text' },
      { key: 'insurance', label: 'Do you have tenant insurance? If yes, with which provider?', kind: 'text' }
    ]},
    { id: 'F', title: 'F. Special assistance', gated: true,
      note: 'Completely voluntary. You never have to answer. Share only what you would like responders to know.', qs: [
      { key: 'assistance', label: 'Is there anything you would like responders to know to help you evacuate or receive assistance safely?', kind: 'multi' }
    ]}
  ];

  function el(tag, props, kids) {
    var e = document.createElement(tag);
    if (props) for (var k in props) {
      if (k === 'text') e.textContent = props[k];
      else if (k === 'cls') e.className = props[k];
      else e.setAttribute(k, props[k]);
    }
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }

  // ---- read link parameters (fragment never leaves the browser) ----
  function parseFrag() {
    var out = {}, h = (location.hash || '').replace(/^#/, '');
    h.split('&').forEach(function (p) {
      if (!p) return;
      var i = p.indexOf('=');
      var k = i < 0 ? p : p.slice(0, i), v = i < 0 ? '' : p.slice(i + 1);
      try { out[k] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { out[k] = ''; }
    });
    return out;
  }
  function b64urlToBytes(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function bytesToB64(a) {
    var s = '';
    for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s);
  }
  function utf8(str) { return new TextEncoder().encode(str); }

  var P = parseFrag();
  var rid = (P.r || '').trim();
  var pubKey = null;
  try { pubKey = b64urlToBytes(P.k || ''); } catch (e) { pubKey = null; }
  var linkOk = /^[A-Za-z0-9_-]{20,64}$/.test(rid) && pubKey && pubKey.length === 32;
  var agreed = P.a === '1';

  var app = document.getElementById('app');
  var fields = {}; // key -> {get:fn}

  function build() {
    document.getElementById('sub').textContent =
      [P.p, P.u, P.l ? 'Requested by ' + P.l : ''].filter(Boolean).join(' · ');
    if (!linkOk) {
      app.appendChild(el('div', { cls: 'card' }, [
        el('h2', { text: 'This link is not valid' }),
        el('p', { text: 'Please ask your landlord to send you a new link.' })
      ]));
      return;
    }
    SECTIONS.forEach(function (sec) {
      if (sec.gated && !agreed) return;
      var card = el('div', { cls: 'card' }, [el('h2', { text: sec.title })]);
      if (sec.note) card.appendChild(el('p', { cls: 'note', text: sec.note }));
      sec.qs.forEach(function (q) { card.appendChild(buildQ(q)); });
      app.appendChild(card);
    });

    var sc = el('div', { cls: 'card' }, [el('h2', { text: 'Your consent' }), el('p', { cls: 'note', text: CONSENT_TEXT })]);
    var cb = el('input', { type: 'checkbox', id: 'sign_agree' });
    sc.appendChild(el('div', { cls: 'row' }, [cb, el('label', { for: 'sign_agree', text: 'I agree to the statement above.' })]));
    sc.appendChild(el('label', { cls: 'q', for: 'sign_name', text: 'Type your full name as your signature' }));
    sc.appendChild(el('input', { type: 'text', id: 'sign_name', autocomplete: 'name' }));
    sc.appendChild(el('p', { cls: 'note', id: 'sign_date', text: 'Date: ' + new Date().toISOString().slice(0, 10) }));
    app.appendChild(sc);

    var btn = el('button', { cls: 'go', id: 'submitBtn', type: 'button', text: 'Send securely' });
    var err = el('div', { cls: 'err', id: 'errBox' });
    app.appendChild(btn); app.appendChild(err);
    btn.addEventListener('click', submit);
  }

  function buildQ(q) {
    var id = 'f_' + q.key, wrap = el('div');
    if (q.kind === 'check') {
      var c = el('input', { type: 'checkbox', id: id });
      wrap.appendChild(el('div', { cls: 'row' }, [c, el('label', { for: id, text: q.label })]));
      fields[q.key] = { get: function () { return c.checked; } };
      return wrap;
    }
    var lab = el('label', { cls: 'q', for: id, text: q.label });
    if (q.req) lab.appendChild(el('span', { cls: 'req', text: ' *' }));
    wrap.appendChild(lab);
    var inp;
    if (q.kind === 'multi') inp = el('textarea', { id: id });
    else if (q.kind === 'number') inp = el('input', { type: 'number', id: id, min: '0', inputmode: 'numeric' });
    else inp = el('input', { type: q.input || 'text', id: id, autocomplete: 'off' });
    wrap.appendChild(inp);
    if (q.chips) {
      var box = el('div', { cls: 'chips' });
      q.chips.forEach(function (name) {
        var b = el('button', { cls: 'chip', type: 'button', text: name });
        b.addEventListener('click', function () {
          if (q.mode === 'replace') {
            inp.value = name;
          } else {
            var parts = inp.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
            var i = parts.indexOf(name);
            if (i >= 0) parts.splice(i, 1); else parts.push(name);
            inp.value = parts.join(', ');
          }
          sync();
        });
        box.appendChild(b);
      });
      wrap.appendChild(box);
      var sync = function () {
        var cur = inp.value.split(',').map(function (s) { return s.trim(); });
        Array.prototype.forEach.call(box.children, function (b) {
          b.className = 'chip' + (cur.indexOf(b.textContent) >= 0 ? ' on' : '');
        });
      };
      inp.addEventListener('input', sync);
    }
    fields[q.key] = { get: function () { return inp.value.trim(); } };
    return wrap;
  }

  function showErr(m) { document.getElementById('errBox').textContent = m; }

  function submit() {
    var btn = document.getElementById('submitBtn');
    showErr('');
    var values = {}, missing = [];
    SECTIONS.forEach(function (sec) {
      if (sec.gated && !agreed) return;
      sec.qs.forEach(function (q) {
        var v = fields[q.key].get();
        if (q.req && !v) missing.push(q.label);
        if (v === '' || v === false) return;
        values[q.key] = v;
      });
    });
    var agree = document.getElementById('sign_agree').checked;
    var name = document.getElementById('sign_name').value.trim();
    if (!agree) missing.push('Please tick the consent box');
    if (!name) missing.push('Please type your name as your signature');
    if (missing.length) { showErr('Please complete:\n- ' + missing.join('\n- ')); return; }

    var payload = {
      v: 1, rid: rid, submittedAt: new Date().toISOString(),
      values: values,
      sign: { agree: true, name: name, date: new Date().toISOString().slice(0, 10) },
      consentText: CONSENT_TEXT
    };
    var enc;
    try { enc = encrypt(JSON.stringify(payload)); } catch (e) { showErr('Could not encrypt your answers on this device.'); return; }
    btn.disabled = true; btn.textContent = 'Sending…';
    fetch(SUPABASE_URL + '/rest/v1/rpc/submit_form', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
      body: JSON.stringify({ p_rid: rid, p_payload: enc }),
      referrerPolicy: 'no-referrer', credentials: 'omit'
    }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (ok) {
      if (ok !== true) throw new Error('rejected');
      app.className = 'hide';
      document.getElementById('done').className = 'card';
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'Send securely';
      showErr('This link may have expired or was already used, or the network failed. Please try again, or ask your landlord for a new link.');
    });
  }

  function encrypt(text) {
    var eph = nacl.box.keyPair();
    var nonce = nacl.randomBytes(24);
    var box = nacl.box(utf8(text), nonce, pubKey, eph.secretKey);
    var out = new Uint8Array(32 + 24 + box.length);
    out.set(eph.publicKey, 0); out.set(nonce, 32); out.set(box, 56);
    return bytesToB64(out);
  }

  build();
})();
