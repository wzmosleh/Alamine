/* Algonote, interface.
   Éditeur (couleurs, numéros de ligne, points d'arrêt), exécution complète,
   ralentie ou ligne par ligne, écran avec saisie pour Lire(), variables et
   tableau de suivi. */
(function () {
  'use strict';
  const AP = window.Algonote;
  const $ = (id) => document.getElementById(id);

  const el = {
    editor: $('editor'), code: $('code'), highlight: $('highlight'), gutter: $('gutter'),
    markActive: $('mark-active'), markError: $('mark-error'),
    problems: $('problems'), status: $('status'),
    run: $('btn-run'), step: $('btn-step'), cont: $('btn-continue'), stop: $('btn-stop'), speed: $('speed'),
    examples: $('examples'), btnNew: $('btn-new'), btnOpen: $('btn-open'), btnSave: $('btn-save'),
    btnShare: $('btn-share'), btnFormat: $('btn-format'), btnZoom: $('btn-zoom'), btnHelp: $('btn-help'),
    fileInput: $('file-input'), help: $('help'), helpFunctions: $('help-functions'),
    varsBody: $('vars-body'), varsEmpty: $('vars-empty'), trace: $('trace'), traceEmpty: $('trace-empty'),
    console: $('console'), clear: $('btn-clear'),
    memoire: $('memoire'), memEmpty: $('mem-empty'), memBase: $('mem-base'), memBaseLabel: $('mem-base-label'),
    memAide: $('mem-aide-octets'), memVues: document.querySelectorAll('.bascule-btn'),
    inputForm: $('input-form'), inputLabel: $('input-label'), inputField: $('input-field')
  };

  const STORAGE = { code: 'algonote.code', zoom: 'algonote.zoom', speed: 'algonote.speed', mem: 'algonote.memoire', base: 'algonote.octets' };
  const MAX_TRACE_ROWS = 2000;
  const INDENT = '    ';

  /* Modes : idle (édition) · running · paused (pas à pas) · input (attente Lire) · done */
  const state = {
    mode: 'idle',
    gen: null, interp: null, program: null, lines: [],
    token: 0,                       // invalide les minuteries d'une exécution arrêtée
    resumeMode: null,               // mode à reprendre après une saisie
    pendingInput: undefined,
    currentLine: null, errorLine: null,
    breakpoints: new Set(),
    trace: { lastLine: null, out: [], prev: null, rows: 0, names: [] }
  };

  // Coloration syntaxique

  const norm = (w) => AP.normalize(w).replace(/_/g, '');
  const CONTEXT_WORDS = new Set(['tant', 'que', 'jusqu', 'jusque', 'de', 'pas', 'allant']);
  const TYPE_WORDS = new Set(['entier', 'entiers', 'reel', 'reels', 'chaine', 'chaines', 'caractere', 'caracteres',
    'booleen', 'booleens', 'logique', 'texte']);
  const TOKEN_RE = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("[^"\n]*"?|«[^»\n]*»?|“[^”\n]*”?)|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}_]*['’]?)|(←|<-|:=)|(<=|>=|<>|!=|==|[=<>≤≥≠+\-−*×/÷^&%])/gu;

  const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function highlight(code) {
    let html = '', last = 0, m;
    TOKEN_RE.lastIndex = 0;
    while ((m = TOKEN_RE.exec(code))) {
      html += escapeHtml(code.slice(last, m.index));
      const text = m[0];
      let cls = null;
      if (m[1]) cls = 'com';
      else if (m[2]) cls = 'str';
      else if (m[3]) cls = 'num';
      else if (m[4]) {
        const n = norm(text.replace(/['’]$/, ''));
        if (AP.keywordOf(n) || CONTEXT_WORDS.has(n) || text === 'à' || text === 'À' || n === 'd') cls = 'kw';
        else if (TYPE_WORDS.has(n)) cls = 'type';
        else if (AP.FUNCTIONS[n] && /^\s*\(/.test(code.slice(m.index + text.length))) cls = 'fn';
      } else if (m[5]) cls = 'assign';
      else if (m[6]) cls = 'op';
      html += cls ? `<span class="tok-${cls}">${escapeHtml(text)}</span>` : escapeHtml(text);
      last = m.index + text.length;
    }
    html += escapeHtml(code.slice(last));
    return souligner(html, state.errorLine) + '\n ';
  }

  /** Souligne la ligne fautive (vague rouge sous le texte, pas sous l'indentation). */
  function souligner(html, line) {
    if (!line) return html;
    const lines = html.split('\n');
    const l = lines[line - 1];
    if (l === undefined || !l.trim()) return html;
    // Ne pas couper une balise ouverte sur plusieurs lignes (commentaire /* */).
    if ((l.match(/<span/g) || []).length !== (l.match(/<\/span>/g) || []).length) return html;
    const indent = l.match(/^\s*/)[0];
    lines[line - 1] = indent + '<span class="ligne-fausse">' + l.slice(indent.length) + '</span>';
    return lines.join('\n');
  }

  // Éditeur

  const lineHeight = () => parseFloat(getComputedStyle(el.code).lineHeight) || 23;
  const PAD_TOP = 10;

  function lineCount() { return el.code.value.split('\n').length; }

  function renderGutter() {
    const n = lineCount();
    let html = '';
    for (let i = 1; i <= n; i++) {
      const cls = [state.breakpoints.has(i) ? 'bp' : '', i === state.currentLine ? 'active' : '', i === state.errorLine ? 'err' : '']
        .filter(Boolean).join(' ');
      html += `<div data-line="${i}"${cls ? ` class="${cls}"` : ''} title="Cliquer pour un point d'arrêt">${i}</div>`;
    }
    el.gutter.innerHTML = html + '<div style="height:40px"></div>';
    syncScroll();
  }

  function renderEditor() {
    el.highlight.innerHTML = highlight(el.code.value);
    renderGutter();
    renderMarks();
  }

  function syncScroll() {
    el.highlight.scrollTop = el.code.scrollTop;
    el.highlight.scrollLeft = el.code.scrollLeft;
    el.gutter.scrollTop = el.code.scrollTop;
    // Les lignes du cahier suivent le texte quand on fait défiler.
    const lh = lineHeight();
    const shift = ((PAD_TOP - el.code.scrollTop) % lh + lh) % lh;
    el.editor.style.setProperty('--decalage-lignes', shift + 'px');
    renderMarks();
  }

  function placeMark(mark, line) {
    if (!line) { mark.hidden = true; return; }
    mark.hidden = false;
    mark.style.top = (PAD_TOP + (line - 1) * lineHeight() - el.code.scrollTop) + 'px';
  }

  function renderMarks() {
    placeMark(el.markActive, state.currentLine);
    placeMark(el.markError, state.errorLine);
  }

  function scrollToLine(line) {
    const lh = lineHeight();
    const top = PAD_TOP + (line - 1) * lh;
    const ta = el.code;
    if (top < ta.scrollTop + lh || top > ta.scrollTop + ta.clientHeight - 2 * lh) {
      ta.scrollTop = Math.max(0, top - ta.clientHeight / 2);
    }
    syncScroll();
  }

  function lineStartOffset(line) {
    const lines = el.code.value.split('\n');
    let off = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) off += lines[i].length + 1;
    return { start: off, end: off + (lines[line - 1] || '').length };
  }

  function goToLine(line) {
    if (!line) return;
    const { start, end } = lineStartOffset(line);
    el.code.focus({ preventScroll: true });
    el.code.setSelectionRange(start, end);
    scrollToLine(line);
  }

  /** Insère du texte en gardant l'historique « Annuler » (Ctrl+Z) quand c'est possible. */
  function insertText(text) {
    el.code.focus();
    let ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
    if (!ok) {
      el.code.setRangeText(text, el.code.selectionStart, el.code.selectionEnd, 'end');
      onCodeChanged();
    }
  }

  // Mots qui se replacent tout seuls quand on appuie sur Entrée
  const REALIGN = new Set(['algorithme', 'variables', 'variable', 'constantes', 'debut', 'fin', 'finsi', 'fsi', 'sinon', 'sinonsi',
    'finpour', 'fpour', 'fintantque', 'ftq', 'fintq', 'jusqu', 'jusque', "jusqu'a", 'jusqua', 'finselon']);
  const ONE_LINER_RE = /\b(fin\s*_?\s*(si|pour|tant\s*que|tantque|selon)|finsi|finpour|fintantque|finselon|jusqu)/;

  function onKeyDown(e) {
    if (el.code.readOnly) return;
    const ta = el.code;
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: t, value } = ta;
      const lineStart = value.lastIndexOf('\n', s - 1) + 1;
      if (s === t && !e.shiftKey) { insertText(INDENT); return; }
      // Décaler / recaler toutes les lignes sélectionnées
      const blockEnd = value.indexOf('\n', t - (t > s && value[t - 1] === '\n' ? 1 : 0));
      const end = blockEnd === -1 ? value.length : blockEnd;
      const block = value.slice(lineStart, end);
      const changed = block.split('\n').map(l => e.shiftKey ? l.replace(/^( {1,4}|\t)/, '') : INDENT + l).join('\n');
      ta.setSelectionRange(lineStart, end);
      insertText(changed);
      ta.setSelectionRange(lineStart, lineStart + changed.length);
      return;
    }
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: t, value } = ta;
      const lineStart = value.lastIndexOf('\n', s - 1) + 1;
      const current = value.slice(lineStart, s);
      // On demande à formatCode où placer la ligne en cours et la suivante.
      const formatted = formatCode(value.slice(0, s) + '\nx').split('\n');
      const nextIndent = formatted[formatted.length - 1].match(/^ */)[0];
      const wanted = formatted[formatted.length - 2];
      const word = AP.normalize(current.trim()).replace(/_/g, '').split(/[^a-z']+/)[0];
      if (REALIGN.has(word) && wanted.trim() === current.trim() && wanted !== current) {
        // « finsi » tapé trop à droite : on le remet sous son « si »
        ta.setSelectionRange(lineStart, t);
        insertText(wanted + '\n' + nextIndent);
      } else {
        insertText('\n' + nextIndent);
      }
    }
  }

  /** Remet l'indentation de tout le code en ordre. */
  function formatCode(code) {
    let level = 0;
    return code.split('\n').map((raw) => {
      const t = raw.trim();
      if (!t) return '';
      const n = AP.normalize(t).replace(/_/g, '');
      const words = n.split(/[^a-z0-9']+/).filter(Boolean);
      const [w0, w1] = words;
      const twoWord = (w0 === 'fin' && ['si', 'pour', 'tant', 'tantque', 'selon'].includes(w1));
      const isCloser = twoWord || ['finsi', 'fsi', 'finpour', 'fpour', 'fintantque', 'ftantque', 'fintq', 'ftq', 'finselon'].includes(w0) ||
        w0 === "jusqu'a" || w0 === 'jusqua' || w0 === 'jusqu' || w0 === 'jusque';
      let printLevel = level;
      if (w0 === 'algorithme') { level = 0; printLevel = 0; }
      else if (['variables', 'variable', 'var', 'constantes', 'constante', 'const'].includes(w0)) { printLevel = 0; level = 1; }
      else if (w0 === 'debut') { printLevel = 0; level = 1; }
      else if (w0 === 'fin' && !twoWord) { printLevel = 0; level = 0; }
      else if (isCloser) { level = Math.max(1, level - 1); printLevel = level; }
      else if (w0 === 'sinon' || w0 === 'sinonsi') { printLevel = Math.max(1, level - 1); }
      else if (['si', 'pour', 'tantque', 'tq', 'repeter', 'selon'].includes(w0) || (w0 === 'tant' && w1 === 'que')) {
        if (!ONE_LINER_RE.test(n)) level++;
      }
      return INDENT.repeat(printLevel) + t;
    }).join('\n');
  }

  // Console

  function print(text, cls = 'out') {
    const div = document.createElement('div');
    div.className = cls;
    div.textContent = text;
    el.console.appendChild(div);
    // Limite la taille de la console (boucles qui affichent beaucoup)
    while (el.console.childElementCount > 3000) el.console.removeChild(el.console.firstChild);
    el.console.scrollTop = el.console.scrollHeight;
  }

  // Problèmes : erreurs et avertissements

  function clearProblems() {
    el.problems.innerHTML = '';
    el.problems.hidden = true;
    state.errorLine = null;
    renderEditor();
  }

  function addProblem({ level, title, hint, where, line, indice }) {
    const div = document.createElement('div');
    div.className = 'problem ' + level;
    div.innerHTML = `<span class="icon">${level === 'error' ? 'Erreur' : 'Remarque'}</span>` +
      `<span class="title"></span>${hint ? '<span class="hint"></span>' : ''}<span class="where"></span>`;
    div.querySelector('.title').textContent = title;
    if (hint) div.querySelector('.hint').textContent = hint;
    div.querySelector('.where').textContent = where;
    if (indice) {
      // L'explication reste cachée : l'élève cherche d'abord seul.
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'mini indice-btn'; btn.textContent = 'Voir un indice';
      const box = document.createElement('div');
      box.className = 'indice'; box.hidden = true;
      box.appendChild(Object.assign(document.createElement('span'), { textContent: indice.message }));
      if (indice.hint) box.appendChild(Object.assign(document.createElement('span'), { className: 'hint', textContent: indice.hint }));
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        box.hidden = !box.hidden;
        btn.textContent = box.hidden ? 'Voir un indice' : 'Cacher l\'indice';
      });
      div.append(btn, box);
    }
    if (line) {
      div.title = 'Aller à la ligne ' + line;
      div.addEventListener('click', () => goToLine(line));
    }
    el.problems.appendChild(div);
    el.problems.hidden = false;
  }

  function showError(err) {
    if (!(err instanceof AP.AlgoError)) {
      console.error(err);
      err = new AP.AlgoError('Erreur interne de l\'interpréteur : ' + err.message, null, { kind: 'exécution' });
    }
    const pendant = err.kind === 'exécution';
    addProblem({
      level: 'error',
      title: err.line
        ? (pendant ? `L'algorithme s'est arrêté à la ligne ${err.line}.` : `Il y a une erreur à la ligne ${err.line}.`)
        : err.message,
      where: err.line ? 'Elle est soulignée en rouge. Relisez-la mot par mot.' : '',
      line: err.line,
      indice: err.line ? { message: err.message, hint: err.hint } : null
    });
    print(err.line ? `Erreur ligne ${err.line}.` : 'Erreur : ' + err.message, 'err');
    state.errorLine = err.line;
    renderEditor();
    if (err.line) scrollToLine(err.line);
  }

  // Variables et tableau de suivi

  // Mémoire : le récit de la dernière instruction, puis les boîtes (ou les octets)
  const mem = { vue: 'boites', steps: -1, photo: new Map(), avant: new Map(), ligne: null };

  function setMemVue(vue) {
    mem.vue = vue === 'octets' ? 'octets' : 'boites';
    el.memVues.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === mem.vue)));
    el.memBaseLabel.hidden = mem.vue !== 'octets';
    el.memAide.hidden = mem.vue !== 'octets';
    renderMemory();
  }

  function renderMemory() {
    if (!state.interp) {
      el.memoire.innerHTML = '';
      el.memEmpty.hidden = false;
      mem.steps = -1; mem.photo = new Map(); mem.avant = new Map(); mem.ligne = null;
      return;
    }
    const vars = state.interp.getVariables();
    // Nouvelle instruction : ce qui était affiché devient « l'ancienne valeur ».
    if (state.interp.steps !== mem.steps) {
      mem.avant = mem.photo;
      mem.steps = state.interp.steps;
    }
    mem.photo = AP.Memoire.photo(vars);
    el.memEmpty.hidden = vars.length > 0;
    let ligne = mem.ligne, story = state.interp.getStory();
    if (state.mode === 'input' && state.currentLine) {
      ligne = state.currentLine;
      story = ['L\'algorithme attend : tapez la valeur sous l\'écran noir, puis Entrée.'];
    }
    AP.Memoire.afficher(el.memoire, {
      vars, access: state.interp.getAccess(), story, ligne,
      texte: ligne ? state.lines[ligne - 1] || '' : '',
      avant: mem.avant, vue: mem.vue, base: el.memBase.value
    });
  }

  function renderVars() {
    renderMemory();
    if (!state.interp) return;
    const vars = state.interp.getVariables();
    el.varsEmpty.hidden = vars.length > 0;
    if (!vars.length) el.varsEmpty.textContent = 'Aucune variable déclarée.';
    el.varsBody.innerHTML = '';
    for (const v of vars) {
      const tr = document.createElement('tr');
      if (v.kind === 'const') tr.className = 'const';
      if (v.changed) tr.classList.add('changed');
      const name = document.createElement('td'); name.className = 'name'; name.textContent = v.name;
      const type = document.createElement('td'); type.className = 'type'; type.textContent = v.typeLabel;
      const val = document.createElement('td'); val.className = 'value';
      if (Array.isArray(v.value)) {
        const cells = document.createElement('div'); cells.className = 'cells';
        v.value.forEach((x, i) => {
          const c = document.createElement('span'); c.className = 'cell';
          const b = document.createElement('b'); b.textContent = v.lo + i;
          const s = document.createElement('span');
          s.textContent = x === undefined ? '?' : (typeof x === 'string' ? `"${x}"` : AP.formatValue(x));
          if (x === undefined) s.className = 'unset';
          c.append(b, s); cells.appendChild(c);
        });
        val.appendChild(cells);
      } else {
        val.textContent = v.display;
        if (!v.init) { val.classList.add('unset'); val.title = 'Pas encore de valeur'; }
      }
      tr.append(name, type, val);
      el.varsBody.appendChild(tr);
    }
  }

  function initTrace(program) {
    const vars = program.vars.map(v => v.name);
    state.trace = { lastLine: null, out: [], prev: null, rows: 0, names: vars };
    el.trace.innerHTML = '';
    const head = document.createElement('tr');
    for (const h of ['Ligne', 'Instruction', ...vars, 'Écran']) {
      const th = document.createElement('th'); th.textContent = h; head.appendChild(th);
    }
    const thead = document.createElement('thead'); thead.appendChild(head);
    el.trace.appendChild(thead);
    el.trace.appendChild(document.createElement('tbody'));
    el.traceEmpty.hidden = false;
    el.traceEmpty.textContent = 'Une ligne par instruction exécutée, avec la valeur des variables juste après.';
  }

  /** Ajoute la ligne de l'instruction qui vient de s'exécuter (état APRÈS l'instruction). */
  function flushTraceRow() {
    const tr = state.trace;
    if (tr.lastLine == null || !state.interp) return;
    if (tr.rows >= MAX_TRACE_ROWS) {
      if (tr.rows === MAX_TRACE_ROWS) {
        el.traceEmpty.hidden = false;
        el.traceEmpty.textContent = `Suivi limité aux ${MAX_TRACE_ROWS} premières instructions.`;
        tr.rows++;
      }
      return;
    }
    const all = state.interp.getVariables().filter(v => v.kind === 'var');
    const values = all.map(v => v.display);
    const row = document.createElement('tr');
    const l = document.createElement('td'); l.className = 'l'; l.textContent = tr.lastLine;
    const line = tr.lastLine;
    l.addEventListener('click', () => goToLine(line));
    const ins = document.createElement('td'); ins.className = 'instr';
    ins.textContent = (state.lines[tr.lastLine - 1] || '').trim();
    ins.title = ins.textContent;
    row.append(l, ins);
    values.forEach((val, i) => {
      const td = document.createElement('td');
      td.textContent = val;
      if (!tr.prev || tr.prev[i] !== val) td.className = 'ch';
      if (tr.prev && tr.prev[i] === val) td.style.color = '#98a2b3';
      row.appendChild(td);
    });
    const out = document.createElement('td'); out.className = 'out'; out.textContent = tr.out.join(' | ');
    row.appendChild(out);
    el.trace.tBodies[0].appendChild(row);
    el.traceEmpty.hidden = true;
    tr.prev = values;
    tr.out = [];
    tr.rows++;
    const wrap = el.trace.parentElement;
    wrap.parentElement.scrollTop = wrap.parentElement.scrollHeight;
  }

  // Exécution

  function setStatus(text, cls = '') {
    el.status.textContent = text;
    el.status.className = 'status ' + cls;
  }

  function updateButtons() {
    const m = state.mode;
    const editing = m === 'idle' || m === 'done';
    el.run.disabled = !editing;
    el.run.hidden = m === 'paused';
    el.cont.hidden = m !== 'paused';
    el.step.disabled = m === 'input';
    el.step.textContent = m === 'running' ? 'Pause' : (m === 'paused' ? 'Pas suivant' : 'Pas à pas');
    el.stop.disabled = editing;
    el.code.readOnly = !editing;
    [el.examples, el.btnNew, el.btnOpen, el.btnFormat].forEach(b => { b.disabled = !editing; });
  }

  function compile() {
    clearProblems();
    try {
      const { program, warnings } = AP.parse(el.code.value);
      for (const w of warnings) {
        addProblem({ level: 'warning', title: w.message, where: 'L\'algorithme peut quand même tourner.', line: w.line });
      }
      return program;
    } catch (err) {
      showError(err);
      setStatus('À corriger : ligne ' + (err.line || '?'), 'error');
      return null;
    }
  }

  function start(stepMode) {
    if (state.mode !== 'idle' && state.mode !== 'done') return;
    el.console.innerHTML = '';
    const program = compile();
    if (!program) {
      state.interp = null;
      renderMemory();
      el.varsBody.innerHTML = '';
      el.varsEmpty.hidden = false;
      el.varsEmpty.textContent = 'Rien à afficher tant que l\'erreur est là.';
      state.mode = 'idle';
      return;
    }
    state.program = program;
    state.lines = el.code.value.split('\n');
    state.interp = new AP.Interpreter(program);
    state.gen = state.interp.run();
    state.token++;
    state.currentLine = null;
    state.pendingInput = undefined;
    initTrace(program);
    renderVars();
    print(`-- ${program.name || 'Algorithme'}${stepMode ? ', pas à pas' : ''} --`, 'info');
    if (stepMode) {
      state.mode = 'paused';
      updateButtons();
      stepOnce();
    } else {
      state.mode = 'running';
      updateButtons();
      setStatus('Exécution en cours', 'running');
      runLoop(state.token);
    }
  }

  /** Demande l'événement suivant au générateur (et lui passe la saisie en attente). */
  function pull() {
    const input = state.pendingInput;
    state.pendingInput = undefined;
    try {
      const r = state.gen.next(input);
      return r.done ? { type: 'end' } : r.value;
    } catch (error) {
      return { type: 'error', error };
    }
  }

  /** Traite un événement. Renvoie 'step' | 'continue' | 'input' | 'finished'. */
  function handle(ev) {
    switch (ev.type) {
      case 'step':
        flushTraceRow();
        mem.ligne = state.trace.lastLine;
        state.trace.lastLine = ev.line;
        state.currentLine = ev.line;
        return 'step';
      case 'output':
        print(ev.text, 'out');
        state.trace.out.push(ev.text);
        return 'continue';
      case 'notice':
        print(ev.text, 'notice');
        return 'continue';
      case 'input':
        askInput(ev);
        return 'input';
      case 'end':
        finish();
        return 'finished';
      case 'error':
        fail(ev.error);
        return 'finished';
    }
    return 'continue';
  }

  function speedDelay() { return Number(el.speed.value) || 0; }

  function showCurrent() {
    renderVars();
    renderGutter();
    if (state.currentLine) scrollToLine(state.currentLine);
  }

  function runLoop(token) {
    if (token !== state.token || state.mode !== 'running') return;
    const delay = speedDelay();
    const t0 = performance.now();
    for (;;) {
      const res = handle(pull());
      if (res === 'finished' || res === 'input') return;
      if (res === 'step') {
        if (state.breakpoints.has(state.currentLine)) {
          state.mode = 'paused';
          updateButtons();
          setStatus(`Point d'arrêt ligne ${state.currentLine}`, 'waiting');
          showCurrent();
          return;
        }
        if (delay > 0) {
          showCurrent();
          setTimeout(() => runLoop(token), delay);
          return;
        }
        if (performance.now() - t0 > 30) {               // laisse respirer la page
          setTimeout(() => runLoop(token), 0);
          return;
        }
      }
    }
  }

  function stepOnce() {
    if (state.mode !== 'paused') return;
    for (;;) {
      const res = handle(pull());
      if (res === 'finished' || res === 'input') return;
      if (res === 'step') {
        setStatus(`Prochaine ligne : ${state.currentLine}`, 'running');
        showCurrent();
        return;
      }
    }
  }

  function pause() {
    if (state.mode !== 'running') return;
    state.token++;
    state.mode = 'paused';
    updateButtons();
    setStatus(`En pause avant la ligne ${state.currentLine}`, 'waiting');
    showCurrent();
  }

  function resume() {
    if (state.mode !== 'paused') return;
    state.mode = 'running';
    state.token++;
    updateButtons();
    setStatus('Exécution en cours', 'running');
    runLoop(state.token);
  }

  function askInput(ev) {
    state.resumeMode = state.mode;
    state.mode = 'input';
    updateButtons();
    showCurrent();
    el.inputLabel.textContent = `${ev.name} (${ev.typeLabel}) ?`;
    el.inputForm.hidden = false;
    el.inputField.value = '';
    el.inputField.placeholder = {
      entier: 'un nombre entier, ex. 12', reel: 'un nombre, ex. 3.5', chaine: 'un texte',
      caractere: 'un seul caractère', booleen: 'Vrai ou Faux'
    }[ev.varType] || '';
    setStatus(`Tapez la valeur de ${ev.name} sous l'écran`, 'waiting');
    setTimeout(() => el.inputField.focus(), 0);
  }

  function submitInput(e) {
    e.preventDefault();
    if (state.mode !== 'input') return;
    const value = el.inputField.value;
    print(value, 'in');
    el.inputForm.hidden = true;
    state.pendingInput = value;
    state.mode = state.resumeMode === 'paused' ? 'paused' : 'running';
    updateButtons();
    if (state.mode === 'paused') stepOnce();
    else { setStatus('Exécution en cours', 'running'); runLoop(state.token); }
  }

  function endRun() {
    state.token++;
    state.gen = null;
    state.currentLine = null;
    state.mode = 'done';
    el.inputForm.hidden = true;
    updateButtons();
    renderGutter();
  }

  function finish() {
    flushTraceRow();
    mem.ligne = state.trace.lastLine;
    renderVars();
    const steps = state.interp.steps;
    print(`-- Fin (${steps} instruction${steps > 1 ? 's' : ''}) --`, 'ok');
    setStatus('Terminé', 'done');
    endRun();
  }

  function fail(error) {
    flushTraceRow();
    mem.ligne = state.trace.lastLine;
    renderVars();
    endRun();
    showError(error);
    setStatus('Erreur à la ligne ' + (error.line || '?'), 'error');
  }

  function stop() {
    if (state.mode === 'idle' || state.mode === 'done') return;
    try { state.gen && state.gen.return(); } catch (e) { /* rien */ }
    print('-- Arrêté --', 'info');
    setStatus('Arrêté', '');
    renderVars();
    endRun();
  }

  // Fichiers, partage, exemples

  const TEMPLATE = `Algorithme MonAlgorithme
Variables
    x : Entier
Début
    Écrire("Bonjour !")
Fin`;

  function setCode(code) {
    el.code.value = code;
    el.code.scrollTop = 0;
    state.breakpoints.clear();
    onCodeChanged();
  }

  let saveTimer = null;
  function onCodeChanged() {
    if (state.mode === 'done') { state.mode = 'idle'; }
    if (state.errorLine) { state.errorLine = null; }
    renderEditor();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORAGE.code, el.code.value); } catch (e) { /* stockage indisponible */ }
    }, 400);
  }

  function algoName() {
    const m = el.code.value.match(/^\s*algorithme\s+([\p{L}\p{N}_-]+)/imu);
    return m ? m[1] : 'algorithme';
  }

  function download() {
    const blob = new Blob([el.code.value], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = algoName() + '.algo';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function toast(text) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  const encode = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decode = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

  async function share() {
    const url = location.href.split('#')[0] + '#code=' + encode(el.code.value);
    try {
      await navigator.clipboard.writeText(url);
      toast('Lien copié.');
    } catch (e) {
      window.prompt('Copiez ce lien :', url);
    }
  }

  function initialCode() {
    const m = location.hash.match(/#code=([\w-]+)/);
    if (m) {
      try { return decode(m[1]); } catch (e) { /* lien abîmé */ }
    }
    try {
      const saved = localStorage.getItem(STORAGE.code);
      if (saved && saved.trim()) return saved;
    } catch (e) { /* rien */ }
    return AP.EXAMPLES[1].code;
  }

  function fillExamples() {
    AP.EXAMPLES.forEach((ex, i) => {
      const o = document.createElement('option');
      o.value = String(i); o.textContent = ex.titre;
      el.examples.appendChild(o);
    });
  }

  function fillHelp() {
    const seen = new Set();
    for (const f of Object.values(AP.FUNCTIONS)) {
      if (seen.has(f.name)) continue;
      seen.add(f.name);
      const d = document.createElement('div');
      const [sig, desc] = f.doc.split(' : ');
      const code = document.createElement('code'); code.textContent = sig;
      d.append(code, ' : ' + desc);
      el.helpFunctions.appendChild(d);
    }
  }

  // Événements

  function bind() {
    el.code.addEventListener('input', onCodeChanged);
    el.code.addEventListener('scroll', syncScroll);
    el.code.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', renderMarks);

    el.gutter.addEventListener('click', (e) => {
      const line = Number(e.target.dataset && e.target.dataset.line);
      if (!line) return;
      if (state.breakpoints.has(line)) state.breakpoints.delete(line); else state.breakpoints.add(line);
      renderGutter();
    });

    el.run.addEventListener('click', () => start(false));
    el.step.addEventListener('click', () => {
      if (state.mode === 'running') pause();
      else if (state.mode === 'paused') stepOnce();
      else start(true);
    });
    el.cont.addEventListener('click', resume);
    el.stop.addEventListener('click', stop);
    el.inputForm.addEventListener('submit', submitInput);
    el.clear.addEventListener('click', () => { el.console.innerHTML = ''; });

    el.speed.addEventListener('change', () => {
      try { localStorage.setItem(STORAGE.speed, el.speed.value); } catch (e) { /* rien */ }
    });

    el.examples.addEventListener('change', () => {
      const ex = AP.EXAMPLES[Number(el.examples.value)];
      el.examples.value = '';
      if (!ex) return;
      if (el.code.value.trim() && el.code.value !== ex.code &&
          !confirm(`Remplacer votre algorithme par l'exemple « ${ex.titre} » ?\n(Enregistrez-le avant, si besoin.)`)) return;
      setCode(ex.code);
      clearProblems();
      el.console.innerHTML = '';
    });

    el.btnNew.addEventListener('click', () => {
      if (el.code.value.trim() && !confirm('Effacer l\'algorithme actuel et en commencer un nouveau ?')) return;
      setCode(TEMPLATE);
      clearProblems();
    });
    el.btnOpen.addEventListener('click', () => el.fileInput.click());
    el.fileInput.addEventListener('change', () => {
      const f = el.fileInput.files[0];
      if (!f) return;
      f.text().then((txt) => { setCode(txt); clearProblems(); toast(`« ${f.name} » ouvert.`); });
      el.fileInput.value = '';
    });
    el.btnSave.addEventListener('click', download);
    el.btnShare.addEventListener('click', share);
    el.btnFormat.addEventListener('click', () => {
      const formatted = formatCode(el.code.value);
      if (formatted === el.code.value) { toast('Rien à changer.'); return; }
      el.code.focus();
      el.code.select();
      insertText(formatted);
    });
    el.btnZoom.addEventListener('click', () => {
      const on = document.body.classList.toggle('zoom');
      el.btnZoom.textContent = on ? 'A−' : 'A+';
      try { localStorage.setItem(STORAGE.zoom, on ? '1' : ''); } catch (e) { /* rien */ }
      renderEditor();
    });
    el.btnHelp.addEventListener('click', () => el.help.showModal());
    el.memVues.forEach(b => b.addEventListener('click', () => {
      setMemVue(b.dataset.vue);
      try { localStorage.setItem(STORAGE.mem, mem.vue); } catch (e) { /* rien */ }
    }));
    el.memBase.addEventListener('change', () => {
      renderMemory();
      try { localStorage.setItem(STORAGE.base, el.memBase.value); } catch (e) { /* rien */ }
    });

    document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => {
        const on = t === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
        $('panel-' + t.dataset.tab).hidden = !on;
      });
    }));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
        e.preventDefault();
        if (state.mode === 'paused') resume(); else start(false);
      } else if (e.key === 'F10') {
        e.preventDefault();
        el.step.click();
      } else if (e.key === 'Escape' && !el.help.open) {
        stop();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        download();
      }
    });
  }

  function init() {
    fillExamples();
    fillHelp();
    try {
      if (localStorage.getItem(STORAGE.zoom)) { document.body.classList.add('zoom'); el.btnZoom.textContent = 'A−'; }
      const mb = localStorage.getItem(STORAGE.base);
      if (mb) el.memBase.value = mb;
      const mv = localStorage.getItem(STORAGE.mem);
      if (mv) setMemVue(mv);
      const sp = localStorage.getItem(STORAGE.speed);
      if (sp !== null) el.speed.value = sp;
    } catch (e) { /* rien */ }
    el.code.value = initialCode();
    if (location.hash.startsWith('#code=')) history.replaceState(null, '', location.pathname + location.search);
    bind();
    renderEditor();
    updateButtons();
    print('Ce que l\'algorithme écrit avec Écrire() s\'affiche ici.', 'info');
  }

  // Exposé pour les tests
  AP.formatCode = formatCode;
  init();
})();
