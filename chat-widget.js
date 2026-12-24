/* Causeway Studio 24/7 chat-to-sample widget. Client-side answers only — no paid APIs. */
(function () {
  'use strict';

  var FORM_API = window.CAUSEWAY_FORM_API || 'https://hlklugcwjhxhwfhbdrpv.supabase.co/functions/v1/sample-request';
  var EMAIL = 'tristan@causewaystudiofl.com';
  var PHONE = '(727) 648-6904';
  var TEL = '+17276486904';

  var FACTS = {
    pricing: 'A custom Causeway Studio website is $300 to build: $150 deposit to start, and $150 when it launches. The optional Care Plan is $40/month or $400/year for hosting, edits, SSL, and ongoing support. No long-term contracts.',
    sample: 'The free sample preview is a custom live homepage built for your business in 24 hours, before you pay anything. No cost and nothing to sign.',
    local: 'Causeway Studio is built in Dunedin / Ozona and serves Pinellas and Tampa Bay. Live examples: Carl Gresen Homes (https://carlgresenhomes.com) and the FRPD sample (https://causewaystudiofl.com/samples/frpd/).',
    broken: 'Yes. Broken, Wix, GoDaddy, or outdated sites can be taken over cleanly, including moving your existing domain, with zero downtime.',
    contact: 'You can reach Tristan directly at ' + EMAIL + ' or ' + PHONE + '.'
  };

  var root, panel, launch, closeBtn, log, chips, form, input, sendBtn, hp;
  var open = false;
  var lastFocus = null;
  var busy = false;
  var flow = null;
  var lead = { biz: '', site: '', contact: '' };

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') n.className = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    if (html != null) n.innerHTML = html;
    return n;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function linkify(text) {
    return escapeHtml(text).replace(/(https:\/\/[^\s<]+)/g, function (url) {
      var clean = url.replace(/[).,;:]+$/g, '');
      var tail = url.slice(clean.length);
      return '<a href="' + clean + '" target="_blank" rel="noopener">' + clean + '</a>' + tail;
    })
      .replace(EMAIL, '<a href="mailto:' + EMAIL + '">' + EMAIL + '</a>')
      .replace(PHONE, '<a href="tel:' + TEL + '">' + PHONE + '</a>');
  }

  function addMsg(role, text, extra) {
    var m = el('div', { class: 'cw-msg cw-' + role + (extra ? ' ' + extra : '') });
    if (role === 'bot') m.innerHTML = linkify(text);
    else m.textContent = text;
    log.appendChild(m);
    scrollLog();
    return m;
  }

  function scrollLog() {
    log.scrollTop = log.scrollHeight;
  }

  function setChips(items) {
    chips.innerHTML = '';
    (items || []).forEach(function (item) {
      var b = el('button', { type: 'button', class: item.primary ? 'primary' : '' }, escapeHtml(item.label));
      b.addEventListener('click', function () { onChip(item); });
      chips.appendChild(b);
    });
    scrollLog();
  }

  function defaultChips() {
    setChips([
      { id: 'pricing', label: 'Pricing' },
      { id: 'sample', label: 'Free Sample Preview', primary: true },
      { id: 'local', label: 'See Local Work' },
      { id: 'broken', label: 'Fix My Broken Site' }
    ]);
  }

  function norm(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9$+@.\s/-]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function intentOf(text) {
    var t = norm(text);
    if (!t) return 'empty';
    if (/\b(free sample|sample preview|sample homepage|homepage preview|preview site|see my site first)\b/.test(t) || t === 'sample' || t === 'preview') return 'sample';
    if (/\b(price|pricing|cost|how much|\$300|\$40|deposit|care plan|monthly)\b/.test(t)) return 'pricing';
    if (/\b(broken|wix|godaddy|downtime|takeover|existing site|my website is down|fix my)\b/.test(t)) return 'broken';
    if (/\b(local work|examples?|portfolio|dunedin|ozona|pinellas|tampa|carlgresen|frpd|see (your )?work)\b/.test(t)) return 'local';
    if (/\b(contact|email|phone|call|text|tristan|reach you)\b/.test(t)) return 'contact';
    if (/\b(hi|hello|hey|good morning|good afternoon)\b/.test(t) && t.split(' ').length < 6) return 'hello';
    if (/\b(hour|how long|timeline|24 hour|when)\b/.test(t)) return 'sample';
    return 'unknown';
  }

  function answer(intent) {
    if (intent === 'pricing') return FACTS.pricing + ' Want a free sample homepage first?';
    if (intent === 'sample') return FACTS.sample;
    if (intent === 'local') return FACTS.local;
    if (intent === 'broken') return FACTS.broken + ' I can also build you a free sample so you can see the replacement first.';
    if (intent === 'contact') return FACTS.contact;
    if (intent === 'hello') return 'Hey — I can answer pricing, local work, or broken-site questions, or start your free sample preview in three quick steps.';
    return 'I can help with pricing, a free sample preview, local work, or fixing a broken site. Tap a chip or ask in your own words. For anything else, call or text ' + PHONE + '.';
  }

  function startFlow() {
    flow = 1;
    lead = { biz: '', site: '', contact: '' };
    addMsg('bot', FACTS.sample + ' Three quick questions and Tristan can start yours.');
    addMsg('bot', '1 of 3 — What’s the business name, and the trade and city? For example: Nighthawk Pressure Washing, Oldsmar.');
    setChips([]);
    input.placeholder = 'Business name, trade, city';
    input.focus();
  }

  function looksLikeContact(v) {
    var s = v.trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return true;
    var digits = s.replace(/\D/g, '');
    return digits.length >= 10;
  }

  function handleFlow(text) {
    if (flow === 1) {
      if (text.length < 3) {
        addMsg('bot', 'Please send the business name plus the trade or city, like “Nighthawk Pressure Washing, Oldsmar”.');
        return;
      }
      lead.biz = text;
      flow = 2;
      addMsg('bot', '2 of 3 — What’s the current website URL? If there isn’t one, or it’s broken, tap the chip or just say so.');
      setChips([{ id: 'nosite', label: "No website / it's broken", primary: true }]);
      input.placeholder = 'https://yourbusiness.com';
      return;
    }
    if (flow === 2) {
      lead.site = text;
      flow = 3;
      addMsg('bot', '3 of 3 — What’s the best phone number or email to send the live preview link?');
      setChips([]);
      input.placeholder = 'Phone or email';
      input.type = 'text';
      input.setAttribute('autocomplete', 'tel');
      return;
    }
    if (flow === 3) {
      if (!looksLikeContact(text)) {
        addMsg('bot', 'Please send a phone number with area code, or an email address, so the preview link can reach you.');
        return;
      }
      lead.contact = text;
      submitLead();
    }
  }

  function payload() {
    var contact = lead.contact.trim();
    var isEmail = contact.indexOf('@') !== -1;
    return {
      name: lead.biz.split(',')[0].trim().slice(0, 120) || 'Chat widget visitor',
      phone: contact.slice(0, 120),
      business: lead.biz.slice(0, 200),
      business_type: ('24/7 Chat Widget · ' + lead.biz + (isEmail ? ' · email lead' : ' · phone lead')).slice(0, 200),
      website: (lead.site || '').slice(0, 300),
      company_site: hp ? hp.value : '',
      page: (location.href + ' [24/7 Chat Widget]').slice(0, 300)
    };
  }

  function fallbackText(data) {
    return 'Couldn’t send just now. Email ' + EMAIL + ' or call/text ' + PHONE + ' with: ' +
      data.business + ' · ' + (data.website || 'no website') + ' · ' + data.phone + '.';
  }

  function submitLead() {
    if (busy) return;
    busy = true;
    sendBtn.disabled = true;
    addMsg('bot', 'Sending your free sample request…');
    var data = payload();
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    fetch(FORM_API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        return { r: r, j: j };
      });
    }).then(function (res) {
      clearTimeout(to);
      if (res.r.ok && res.j.ok) {
        flow = 'done';
        addMsg('bot', 'You’re in. Tristan has your request for ' + lead.biz + ' and will send the live preview link to ' + lead.contact + '. Usually within 24 hours. Talk soon.', 'ok');
        setChips([
          { id: 'pricing', label: 'Pricing' },
          { id: 'local', label: 'See Local Work' },
          { id: 'contact', label: 'Contact Tristan' }
        ]);
        input.placeholder = 'Ask another question…';
        input.removeAttribute('autocomplete');
        return;
      }
      if (res.r.status === 429) {
        addMsg('bot', 'That’s a few requests in a row. Give it an hour, or call/text ' + PHONE + '.', 'err');
      } else {
        addMsg('bot', fallbackText(data), 'err');
      }
      setChips([{ id: 'retry', label: 'Try sending again', primary: true }, { id: 'contact', label: 'Contact Tristan' }]);
    }).catch(function () {
      clearTimeout(to);
      addMsg('bot', fallbackText(data), 'err');
      setChips([{ id: 'retry', label: 'Try sending again', primary: true }, { id: 'contact', label: 'Contact Tristan' }]);
    }).then(function () {
      busy = false;
      sendBtn.disabled = false;
    });
  }

  function onChip(item) {
    if (busy) return;
    if (item.id === 'sample') {
      addMsg('me', item.label);
      startFlow();
      return;
    }
    if (item.id === 'nosite') {
      addMsg('me', item.label);
      handleFlow("No website / it's broken");
      return;
    }
    if (item.id === 'retry') {
      submitLead();
      return;
    }
    addMsg('me', item.label);
    if (item.id === 'pricing' || item.id === 'local' || item.id === 'broken' || item.id === 'contact') {
      addMsg('bot', answer(item.id));
      if (!flow) defaultChips();
      if (item.id === 'broken' || item.id === 'pricing') {
        setChips([
          { id: 'sample', label: 'Free Sample Preview', primary: true },
          { id: 'pricing', label: 'Pricing' },
          { id: 'local', label: 'See Local Work' },
          { id: 'broken', label: 'Fix My Broken Site' }
        ]);
      }
    }
  }

  function onSend(e) {
    if (e) e.preventDefault();
    if (busy) return;
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    addMsg('me', text);
    if (flow && flow !== 'done') {
      handleFlow(text);
      return;
    }
    var intent = intentOf(text);
    if (intent === 'sample') {
      startFlow();
      return;
    }
    addMsg('bot', answer(intent));
    defaultChips();
  }

  function focusables() {
    return Array.prototype.slice.call(panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
      .filter(function (n) { return !n.disabled && n.offsetParent !== null; });
  }

  function focusComposer() {
    var target = input || closeBtn;
    if (!target) return;
    target.focus();
    if (document.activeElement !== target) {
      requestAnimationFrame(function () { target.focus(); });
    }
  }

  function setOpen(next) {
    open = next;
    root.classList.toggle('open', open);
    launch.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      lastFocus = document.activeElement;
      if (!log.childNodes.length) {
        addMsg('bot', 'Hi — I’m the Causeway Studio helper. Ask about pricing, local work, or a broken site, or start a free sample homepage preview.');
        defaultChips();
      }
      focusComposer();
    } else {
      (lastFocus && lastFocus.focus ? lastFocus : launch).focus();
    }
  }

  function onKey(e) {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key !== 'Tab') return;
    var list = focusables();
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  function mount() {
    if (document.getElementById('cw')) return;
    root = el('div', { id: 'cw' });
    launch = el('button', {
      id: 'cw-launch',
      type: 'button',
      'aria-expanded': 'false',
      'aria-controls': 'cw-panel',
      'aria-label': 'Open Causeway Studio chat for a free sample preview or a quick question'
    });
    launch.innerHTML = '<span class="cw-mark" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 30 30"><circle cx="15" cy="13" r="6" fill="#ffb547"/><path d="M2 20h26M4 20v6M10 20v6M16 20v6M22 20v6M28 20v6" stroke="#fffaf0" stroke-width="2.2" fill="none"/></svg></span><span>Free sample <span class="cw-long">· quick question</span></span>';

    panel = el('div', {
      id: 'cw-panel',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'cw-title',
      'aria-hidden': 'true'
    });
    panel.innerHTML =
      '<div id="cw-head">' +
        '<span class="cw-mark" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 30 30"><circle cx="15" cy="13" r="6" fill="#ffb547"/><path d="M2 20h26M4 20v6M10 20v6M16 20v6M22 20v6M28 20v6" stroke="#fffaf0" stroke-width="2.2" fill="none"/></svg></span>' +
        '<div><h2 id="cw-title">Causeway Studio</h2><p>Ask a question or get a free sample</p></div>' +
        '<span class="cw-live"><i></i>24/7</span>' +
        '<button id="cw-close" type="button" aria-label="Close chat">✕</button>' +
      '</div>' +
      '<div id="cw-log" tabindex="0" role="log" aria-live="polite" aria-relevant="additions" data-lenis-prevent></div>' +
      '<div id="cw-chips"></div>' +
      '<form id="cw-form" autocomplete="on">' +
        '<label class="cw-hp" aria-hidden="true">Company site<input name="company_site" tabindex="-1" autocomplete="off"></label>' +
        '<input id="cw-input" name="message" maxlength="400" placeholder="Ask a question…" aria-label="Chat message">' +
        '<button type="submit" aria-label="Send">Send</button>' +
      '</form>';

    root.appendChild(panel);
    root.appendChild(launch);
    document.body.appendChild(root);

    closeBtn = document.getElementById('cw-close');
    log = document.getElementById('cw-log');
    chips = document.getElementById('cw-chips');
    form = document.getElementById('cw-form');
    input = document.getElementById('cw-input');
    sendBtn = form.querySelector('button[type=submit]');
    hp = form.company_site;

    launch.addEventListener('click', function () { setOpen(true); });
    closeBtn.addEventListener('click', function () { setOpen(false); });
    form.addEventListener('submit', onSend);
    document.addEventListener('keydown', onKey);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
