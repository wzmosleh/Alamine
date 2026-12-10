/* Algonote, vue Mémoire.
   Montre où chaque variable est rangée dans la mémoire vive : une case par
   octet, numérotée par son adresse. Une variable occupe plusieurs cases qui se
   suivent, selon son type :
     Entier 4 octets, Réel 8, Caractère 1, Booléen 1, Chaîne 16 (dont la fin 00).
   Un tableau occupe des cases consécutives : T[2] est juste après T[1].
   Après chaque instruction, les cases écrites passent en jaune et les cases
   lues en bleu. Une variable qui n'a pas encore de valeur contient « ?? » :
   la mémoire n'est jamais vide, elle contient ce qui restait avant. */
(function (root) {
  'use strict';
  const AP = root.Algonote;

  const TAILLE = { entier: 4, reel: 8, caractere: 1, booleen: 1, chaine: 16 };
  const PREMIERE_ADRESSE = 1000;

  const norm = (s) => AP.normalize(s);

  /** Les octets d'une valeur, ou null si elle n'a pas de valeur. */
  function octets(type, v) {
    if (v === undefined || v === null) return null;
    const n = TAILLE[type];
    const buf = new DataView(new ArrayBuffer(8));
    switch (type) {
      case 'entier': buf.setInt32(0, v | 0); return [0, 1, 2, 3].map(i => buf.getUint8(i));
      case 'reel': buf.setFloat64(0, v); return [0, 1, 2, 3, 4, 5, 6, 7].map(i => buf.getUint8(i));
      case 'booleen': return [v ? 1 : 0];
      case 'caractere': { const c = String(v).charCodeAt(0); return [c > 255 ? 63 : c]; }
      case 'chaine': {
        const codes = [...String(v)].slice(0, n - 1).map(ch => { const c = ch.charCodeAt(0); return c > 255 ? 63 : c; });
        while (codes.length < n) codes.push(0);
        return codes;
      }
    }
    return new Array(n).fill(0);
  }

  function ecrireOctet(b, mode) {
    if (b === null) return '??';
    if (mode === 'bin') return b.toString(2).padStart(8, '0');
    if (mode === 'dec') return String(b);
    return b.toString(16).toUpperCase().padStart(2, '0');
  }

  const visible = (c) => (c >= 32 && c !== 127 ? String.fromCharCode(c) : '');

  function texteValeur(type, v) {
    if (v === undefined) return 'pas encore de valeur';
    if (type === 'chaine') return `"${v}"`;
    if (type === 'caractere') return `'${v}' (code ${String(v).charCodeAt(0)})`;
    return AP.formatValue(v);
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /** Une rangée de cases : un octet par case, l'adresse en dessous. */
  function rangee(adresse, type, valeur, mode, etat) {
    const row = el('div', 'mem-octets' + (etat ? ' ' + etat : ''));
    const bytes = octets(type, valeur);
    const n = TAILLE[type];
    for (let i = 0; i < n; i++) {
      const b = bytes ? bytes[i] : null;
      const cell = el('div', 'mem-case' + (b === null ? ' vide' : ''));
      cell.appendChild(el('span', 'mem-contenu', ecrireOctet(b, mode)));
      if ((type === 'chaine' || type === 'caractere') && b !== null) {
        cell.appendChild(el('span', 'mem-lettre', b === 0 && type === 'chaine' ? 'fin' : visible(b)));
      }
      cell.appendChild(el('span', 'mem-adresse', String(adresse + i)));
      cell.title = `Adresse ${adresse + i}`;
      row.appendChild(cell);
    }
    return row;
  }

  /**
   * Dessine la mémoire dans « box ».
   * vars : interp.getVariables() ; access : interp.getAccess() ; mode : 'hex' | 'bin' | 'dec'
   */
  function afficher(box, vars, access, mode) {
    box.innerHTML = '';
    if (!vars || !vars.length) return;
    const reads = access ? access.reads : new Set();
    const writes = access ? access.writes : new Set();
    let adresse = PREMIERE_ADRESSE;
    for (const v of vars) {
      const taille = TAILLE[v.type];
      const key = norm(v.name);
      const bloc = el('section', 'mem-var' + (v.kind === 'const' ? ' const' : ''));
      const tete = el('div', 'mem-tete');
      tete.appendChild(el('b', 'mem-nom', v.name));
      const nbCases = Array.isArray(v.value) ? v.value.length : 1;
      tete.appendChild(el('span', 'mem-type',
        `${v.typeLabel} : ${taille * nbCases} octet${taille * nbCases > 1 ? 's' : ''}, ` +
        `adresse ${adresse}`));
      bloc.appendChild(tete);

      if (Array.isArray(v.value)) {
        v.value.forEach((x, i) => {
          const idx = v.lo + i;
          const k = `${key}[${idx}]`;
          const etat = writes.has(k) ? 'ecrit' : (reads.has(k) ? 'lu' : '');
          const ligne = el('div', 'mem-ligne');
          ligne.appendChild(el('span', 'mem-etiquette', `${v.name}[${idx}]`));
          ligne.appendChild(rangee(adresse, v.type, x, mode, etat));
          ligne.appendChild(el('span', 'mem-valeur' + (x === undefined ? ' vide' : ''), texteValeur(v.type, x)));
          bloc.appendChild(ligne);
          adresse += taille;
        });
      } else {
        const etat = writes.has(key) ? 'ecrit' : (reads.has(key) ? 'lu' : '');
        const ligne = el('div', 'mem-ligne');
        ligne.appendChild(rangee(adresse, v.type, v.init ? v.value : undefined, mode, etat));
        ligne.appendChild(el('span', 'mem-valeur' + (v.init ? '' : ' vide'), texteValeur(v.type, v.init ? v.value : undefined)));
        bloc.appendChild(ligne);
        if (v.type === 'chaine' && v.init && [...String(v.value)].length > taille - 1) {
          bloc.appendChild(el('p', 'mem-note', `Seuls les ${taille - 1} premiers caractères sont dessinés.`));
        }
        adresse += taille;
      }
      box.appendChild(bloc);
    }
  }

  root.Algonote = Object.assign(root.Algonote || {}, { Memoire: { afficher, TAILLE } });
})(typeof globalThis !== 'undefined' ? globalThis : this);
