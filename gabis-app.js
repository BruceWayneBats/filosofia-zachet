/* ОРГ — ГАБИС. Данные приходят из gabis-data.js (window.GABIS). */
(function () {
  'use strict';

  var DATA = (window.GABIS && window.GABIS.questions) || [];
  var STORE = 'org-gabis-v1';

  var state = {
    mode: 'list',
    cards: [],
    index: 0,
    flipped: false
  };

  var marks = loadMarks();

  function loadMarks() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return { known: {}, hard: {} };
      var parsed = JSON.parse(raw);
      return { known: parsed.known || {}, hard: parsed.hard || {} };
    } catch (e) {
      return { known: {}, hard: {} };
    }
  }

  function saveMarks() {
    try { localStorage.setItem(STORE, JSON.stringify(marks)); } catch (e) {}
  }

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function cardId(q) { return 'g:' + q.n; }

  function buildCards() {
    var list = DATA.map(function (q) {
      return { id: cardId(q), n: q.n, title: q.title, answer: q.answer };
    });
    if ($('onlyHard').checked) {
      list = list.filter(function (c) { return marks.hard[c.id]; });
    }
    if ($('shuffle').checked) {
      for (var i = list.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = list[i]; list[i] = list[j]; list[j] = t;
      }
    }
    state.cards = list;
    if (state.index >= list.length) state.index = 0;
    state.flipped = false;
  }

  function renderProgress() {
    var total = DATA.length, done = 0, hard = 0;
    DATA.forEach(function (q) {
      var id = cardId(q);
      if (marks.known[id]) done++;
      if (marks.hard[id]) hard++;
    });
    $('progressText').textContent = 'Знаю ' + done + ' из ' + total + ' вопросов' +
      (hard ? ' · сложных: ' + hard : '');
    $('progressBar').style.width = total ? Math.round(done / total * 100) + '%' : '0%';
  }

  function renderList() {
    var html = '';
    DATA.forEach(function (q) {
      var id = cardId(q);
      var flag = marks.known[id] ? ' ✓' : (marks.hard[id] ? ' ⚠' : '');
      html += '<article class="q">' +
        '<div class="q-head"><span class="q-num">' + q.n + '.</span>' +
        '<div><h2 class="q-title">' + esc(q.title) + flag + '</h2></div></div>' +
        '<div class="exp-body">' + esc(q.answer) + '</div>' +
        '</article>';
    });
    $('listView').innerHTML = html || '<p class="empty">Нет данных</p>';
  }

  function renderCard() {
    var c = state.cards[state.index];
    var el = $('card');
    if (!c) {
      $('cardFront').textContent = 'В этом фильтре карточек нет';
      $('cardBack').textContent = '';
      $('cardCounter').textContent = '0 / 0';
      el.classList.remove('is-back');
      $('cardHint').textContent = '';
      return;
    }
    $('cardFront').textContent = c.n + '. ' + c.title;
    $('cardBack').textContent = c.answer;
    $('cardHint').textContent = 'вопрос ' + c.n + ' · нажми, чтобы перевернуть';
    el.classList.toggle('is-back', state.flipped);
    $('cardCounter').textContent = (state.index + 1) + ' / ' + state.cards.length;
    $('markGood').textContent = marks.known[c.id] ? 'Знаю ✓' : 'Знаю';
    $('markHard').textContent = marks.hard[c.id] ? 'Сложно ⚠' : 'Сложно';
  }

  function renderMode() {
    $('listView').hidden = state.mode !== 'list';
    $('cardsView').hidden = state.mode !== 'cards';
    var btns = document.querySelectorAll('.mode');
    for (var i = 0; i < btns.length; i++) {
      var active = btns[i].getAttribute('data-mode') === state.mode;
      btns[i].classList.toggle('is-active', active);
      btns[i].setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }

  function renderAll() {
    renderProgress();
    renderList();
    renderCard();
    renderMode();
  }

  function goCard(delta) {
    if (!state.cards.length) return;
    state.index = (state.index + delta + state.cards.length) % state.cards.length;
    state.flipped = false;
    renderCard();
  }

  function mark(kind) {
    var c = state.cards[state.index];
    if (!c) return;
    if (marks[kind][c.id]) delete marks[kind][c.id];
    else {
      marks[kind][c.id] = true;
      var other = kind === 'known' ? 'hard' : 'known';
      delete marks[other][c.id];
    }
    saveMarks();
    renderProgress();
    renderList();
    renderCard();
  }

  // — события —
  document.addEventListener('click', function (e) {
    var modeBtn = e.target.closest ? e.target.closest('.mode') : null;
    if (modeBtn) {
      state.mode = modeBtn.getAttribute('data-mode');
      if (state.mode === 'cards') { buildCards(); state.index = 0; }
      renderAll();
    }
  });

  $('card').addEventListener('click', function () {
    state.flipped = !state.flipped;
    renderCard();
  });
  $('prevCard').addEventListener('click', function () { goCard(-1); });
  $('nextCard').addEventListener('click', function () { goCard(1); });
  $('markGood').addEventListener('click', function () { mark('known'); });
  $('markHard').addEventListener('click', function () { mark('hard'); });

  $('onlyHard').addEventListener('change', function () { buildCards(); state.index = 0; renderCard(); });
  $('shuffle').addEventListener('change', function () { buildCards(); state.index = 0; renderCard(); });

  $('resetAll').addEventListener('click', function () {
    marks.known = {};
    marks.hard = {};
    saveMarks();
    buildCards();
    state.index = 0;
    renderAll();
  });

  document.addEventListener('keydown', function (e) {
    if (state.mode !== 'cards') return;
    if (e.key === ' ' || e.key === 'Enter') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON' &&
          document.activeElement.id !== 'card') return;
      e.preventDefault();
      state.flipped = !state.flipped;
      renderCard();
    } else if (e.key === 'ArrowRight') { goCard(1); }
    else if (e.key === 'ArrowLeft') { goCard(-1); }
  });

  buildCards();
  renderAll();
})();
