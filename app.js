/* Философия — зачёт. Данные приходят из data.js (window.PHIL). */
(function () {
  'use strict';

  var DATA = (window.PHIL && window.PHIL.days) || [];
  var STORE = 'philosophy-zachet-v1';

  var state = {
    day: 0,          // 0 = все дни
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

  function allQuestions() {
    var out = [];
    DATA.forEach(function (d) { d.questions.forEach(function (q) { out.push(q); }); });
    return out;
  }

  function questionsOfDay(day) {
    if (!day) return allQuestions();
    var found = DATA.filter(function (d) { return d.day === day; })[0];
    return found ? found.questions : [];
  }

  function cardId(q, i) { return q.n + ':' + i; }

  // Карточка по всему вопросу: лицевая — заголовок, обратная — развёрнутый ответ.
  function questionCardId(q) { return 'q:' + q.n; }

  function isQuestionMode() { return state.mode === 'qcards'; }

  // Что считаем прогрессом в текущем режиме: ключи или целые вопросы.
  function itemIdsOf(q) {
    if (isQuestionMode()) return [questionCardId(q)];
    return q.keys.map(function (k, i) { return cardId(q, i); });
  }

  function buildCards() {
    var list = [];
    questionsOfDay(state.day).forEach(function (q) {
      if (isQuestionMode()) {
        list.push({
          id: questionCardId(q),
          n: q.n,
          title: q.title,
          key: q.title,
          answer: q.expanded,
          long: true
        });
        return;
      }
      q.keys.forEach(function (k, i) {
        list.push({
          id: cardId(q, i),
          n: q.n,
          title: q.title,
          key: k.key,
          answer: k.answer,
          long: false
        });
      });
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

  function renderDays() {
    var box = $('days');
    var html = '<button class="day' + (state.day === 0 ? ' is-active' : '') + '" data-day="0">Все</button>';
    DATA.forEach(function (d) {
      var total = 0, done = 0;
      d.questions.forEach(function (q) {
        itemIdsOf(q).forEach(function (id) {
          total++;
          if (marks.known[id]) done++;
        });
      });
      html += '<button class="day' + (state.day === d.day ? ' is-active' : '') + '" data-day="' + d.day + '">' +
        (d.label || ('День ' + d.day)) + '<small>' + done + '/' + total + '</small></button>';
    });
    box.innerHTML = html;
  }

  function renderProgress() {
    var total = 0, done = 0, hard = 0;
    allQuestions().forEach(function (q) {
      itemIdsOf(q).forEach(function (id) {
        total++;
        if (marks.known[id]) done++;
        if (marks.hard[id]) hard++;
      });
    });
    var unit = isQuestionMode() ? 'вопросов' : 'ключей';
    $('progressText').textContent = 'Знаю ' + done + ' из ' + total + ' ' + unit + (hard ? ' · сложных: ' + hard : '');
    $('progressBar').style.width = total ? Math.round(done / total * 100) + '%' : '0%';
  }

  function renderList() {
    var qs = questionsOfDay(state.day);
    var html = '';
    qs.forEach(function (q) {
      var keys = '';
      q.keys.forEach(function (k, i) {
        var id = cardId(q, i);
        var flag = marks.known[id] ? ' ✓' : (marks.hard[id] ? ' ⚠' : '');
        keys += '<li><span class="key">' + esc(k.key) + flag + '</span>' +
                '<span class="ans">' + esc(k.answer) + '</span></li>';
      });
      html += '<article class="q">' +
        '<div class="q-head"><span class="q-num">' + q.n + '.</span>' +
        '<div><h2 class="q-title">' + esc(q.title) + '</h2>' +
        (q.n === 11 ? '<span class="badge">Речь для защиты</span>' : '') +
        '</div></div>' +
        '<ul class="keys">' + keys + '</ul>' +
        '<details class="exp"><summary>Развёрнутый ответ</summary>' +
        '<div class="exp-body">' + esc(q.expanded) + '</div></details>' +
        '</article>';
    });
    $('listView').innerHTML = html || '<p class="empty">Нет данных</p>';
  }

  function renderSpeech() {
    var qs = questionsOfDay(state.day);
    var html = '';
    qs.forEach(function (q) {
      html += '<article class="speech"><h3>' + q.n + '. ' + esc(q.title) +
        (q.n === 11 ? ' — речь для защиты' : '') + '</h3><p>' + esc(q.expanded) + '</p></article>';
    });
    $('speechList').innerHTML = html || '<p class="empty">Нет данных</p>';
  }

  function renderCard() {
    var c = state.cards[state.index];
    var el = $('card');
    if (!c) {
      $('cardFront').textContent = 'В этом фильтре карточек нет';
      $('cardBack').textContent = '';
      $('cardCounter').textContent = '0 / 0';
      el.classList.remove('is-back');
      el.classList.remove('is-long');
      $('cardHint').textContent = '';
      return;
    }
    $('cardFront').textContent = c.long ? c.n + '. ' + c.key : c.key;
    $('cardBack').textContent = c.answer;
    $('cardHint').textContent = c.long ? 'вопрос ' + c.n + ' · нажми, чтобы перевернуть' : c.n + '. ' + c.title;
    el.classList.toggle('is-back', state.flipped);
    el.classList.toggle('is-long', !!c.long);
    $('cardCounter').textContent = (state.index + 1) + ' / ' + state.cards.length;
    $('markGood').textContent = marks.known[c.id] ? 'Знаю ✓' : 'Знаю';
    $('markHard').textContent = marks.hard[c.id] ? 'Сложно ⚠' : 'Сложно';
  }

  function renderMode() {
    var cards = state.mode === 'cards' || state.mode === 'qcards';
    $('listView').hidden = state.mode !== 'list';
    $('cardsView').hidden = !cards;
    $('speechView').hidden = state.mode !== 'speech';
    var btns = document.querySelectorAll('.mode');
    for (var i = 0; i < btns.length; i++) {
      var active = btns[i].getAttribute('data-mode') === state.mode;
      btns[i].classList.toggle('is-active', active);
      btns[i].setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }

  function renderAll() {
    renderDays();
    renderProgress();
    renderList();
    renderSpeech();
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
    renderDays();
    renderProgress();
    renderCard();
  }

  // — события —
  document.addEventListener('click', function (e) {
    var dayBtn = e.target.closest ? e.target.closest('.day') : null;
    if (dayBtn) {
      state.day = parseInt(dayBtn.getAttribute('data-day'), 10) || 0;
      state.index = 0;
      buildCards();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    var modeBtn = e.target.closest ? e.target.closest('.mode') : null;
    if (modeBtn) {
      state.mode = modeBtn.getAttribute('data-mode');
      if (state.mode === 'cards' || state.mode === 'qcards') { buildCards(); state.index = 0; }
      renderAll();
      return;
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

  $('resetDay').addEventListener('click', function () {
    questionsOfDay(state.day).forEach(function (q) {
      q.keys.forEach(function (k, i) {
        var id = cardId(q, i);
        delete marks.known[id];
        delete marks.hard[id];
      });
      var qid = questionCardId(q);
      delete marks.known[qid];
      delete marks.hard[qid];
    });
    saveMarks();
    buildCards();
    state.index = 0;
    renderAll();
  });

  document.addEventListener('keydown', function (e) {
    if (state.mode !== 'cards' && state.mode !== 'qcards') return;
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
