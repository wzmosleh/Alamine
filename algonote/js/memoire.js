/* Algonote, vue Mémoire.

   Vue « Boîtes » (par défaut) : chaque variable est une boîte qui porte son
   nom. Sa taille suit son type (un Caractère prend peu de place, un Réel
   beaucoup). Un tableau est une rangée de casiers numérotés, collés les uns
   aux autres. Après chaque instruction :
     - une phrase raconte ce qui s'est passé (« On lit a (5)... ») ;
     - la valeur rangée tombe dans sa boîte, l'ancienne est barrée ;
     - une boîte lue s'allume en bleu et garde sa valeur.

   Vue « Octets » : la même mémoire, case par case. Entier 4 octets, Réel 8,
   Caractère 1, Booléen 1, Chaîne 16 (une lettre par octet, 00 à la fin).
   Les adresses se suivent : T[2] est 4 cases après T[1]. */
(function (root) {
  'use strict';
  const AP = root.Algonote;

  const TAILLE = { entier: 4, reel: 8, caractere: 1, booleen: 1, chaine: 16 };
  const PREMIERE_ADRESSE = 1000;
  const norm = (s) => AP.normalize(s);

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  const montrer = (type, v) => {
    if (v === undefined) return '?';
    if (type === 'chaine') return `"${v}"`;
    if (type === 'caractere') return `'${v}'`;
    return AP.formatValue(v);
  };

  /** Adresse de départ de chaque variable (les cases se suivent). */
  function adresses(vars) {
    let a = PREMIERE_ADRESSE;
    const out = new Map();
    for (const v of vars) {
      out.set(v.name, a);
      a += TAILLE[v.type] * (Array.isArray(v.value) ? v.value.length : 1);
    }
    return out;
  }

  // Le récit
  function recit(box, ligne, texte, phrases) {
    const r = el('div', 'recit');
    if (ligne) {
      const t = el('div', 'recit-titre');
      t.append(el('span', '', `Ligne ${ligne}`), el('code', '', texte.trim()));
      r.appendChild(t);
    }
    if (phrases && phrases.length) {
      const ol = el('ol');
      phrases.forEach(p => ol.appendChild(el('li', '', p)));
      r.appendChild(ol);
    } else {
      r.appendChild(el('p', 'recit-vide', ligne ? 'Cette ligne ne touche à aucune boîte.' : 'Cliquez sur « Pas à pas » : chaque instruction sera racontée ici.'));
    }
    box.appendChild(r);
  }

  // Vue « Boîtes »
  function boite(nom, type, valeur, etat, ancien, sousTitre, petit) {
    const b = el('div', `boite t-${type}${etat ? ' ' + etat : ''}${valeur === undefined ? ' vide' : ''}${petit ? ' casier' : ''}`);
    b.appendChild(el('div', 'boite-nom', nom));
    const v = el('div', 'boite-valeur');
    if (etat === 'ecrit' && ancien !== undefined && ancien !== montrer(type, valeur)) v.appendChild(el('s', 'ancienne', ancien));
    v.appendChild(el('span', 'nouvelle', montrer(type, valeur)));
    b.appendChild(v);
    if (sousTitre) b.appendChild(el('div', 'boite-type', sousTitre));
    if (etat === 'lu') b.appendChild(el('span', 'boite-badge', 'lue'));
    if (etat === 'ecrit') b.appendChild(el('span', 'boite-badge', 'rangée'));
    if (valeur === undefined) b.title = 'Pas encore de valeur';
    return b;
  }

  function vueBoites(box, vars, access, avant) {
    const reads = access ? access.reads : new Set();
    const writes = access ? access.writes : new Set();
    const etagere = el('div', 'etagere');
    for (const v of vars) {
      const key = norm(v.name);
      const taille = TAILLE[v.type];
      if (Array.isArray(v.value)) {
        const g = el('div', 'rangee');
        g.appendChild(el('div', 'rangee-nom', `${v.name} : ${v.value.length} casiers de ${AP.TYPE_LABEL[v.type]}`));
        const ligne = el('div', 'rangee-casiers');
        v.value.forEach((x, i) => {
          const idx = v.lo + i;
          const k = `${key}[${idx}]`;
          const etat = writes.has(k) ? 'ecrit' : (reads.has(k) ? 'lu' : '');
          ligne.appendChild(boite(`${v.name}[${idx}]`, v.type, x, etat, avant.get(k), null, true));
        });
        g.appendChild(ligne);
        etagere.appendChild(g);
      } else {
        const etat = writes.has(key) ? 'ecrit' : (reads.has(key) ? 'lu' : '');
        const sous = `${AP.TYPE_LABEL[v.type]}${v.kind === 'const' ? ', constante' : ''}, ${taille} octet${taille > 1 ? 's' : ''}`;
        etagere.appendChild(boite(v.name, v.type, v.init ? v.value : undefined, etat, avant.get(key), sous));
      }
    }
    box.appendChild(etagere);
  }

  // Vue « Octets »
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

  function ecrire(b, base) {
    if (b === null) return base === 'bin' ? '????????' : '??';
    if (base === 'bin') return b.toString(2).padStart(8, '0');
    if (base === 'dec') return String(b);
    return b.toString(16).toUpperCase().padStart(2, '0');
  }

  function rangeeOctets(adresse, type, valeur, etat, base) {
    const row = el('div', 'mem-octets' + (etat ? ' ' + etat : ''));
    const bytes = octets(type, valeur);
    for (let i = 0; i < TAILLE[type]; i++) {
      const b = bytes ? bytes[i] : null;
      const cell = el('div', 'mem-case' + (b === null ? ' vide' : ''));
      cell.appendChild(el('span', 'mem-contenu', ecrire(b, base)));
      if ((type === 'chaine' || type === 'caractere') && b !== null) {
        cell.appendChild(el('span', 'mem-lettre', b === 0 && type === 'chaine' ? 'fin' : (b >= 32 ? String.fromCharCode(b) : '')));
      }
      cell.appendChild(el('span', 'mem-adresse', String(adresse + i)));
      cell.title = `Adresse ${adresse + i}` + (b === null ? '' : `, en binaire ${b.toString(2).padStart(8, '0')}`);
      row.appendChild(cell);
    }
    return row;
  }

  function vueOctets(box, vars, access, base) {
    const reads = access ? access.reads : new Set();
    const writes = access ? access.writes : new Set();
    const adr = adresses(vars);
    for (const v of vars) {
      const key = norm(v.name);
      let adresse = adr.get(v.name);
      const bloc = el('section', 'mem-var');
      const n = TAILLE[v.type] * (Array.isArray(v.value) ? v.value.length : 1);
      const tete = el('div', 'mem-tete');
      tete.append(el('b', 'mem-nom', v.name), el('span', 'mem-type', `${v.typeLabel} : ${n} octet${n > 1 ? 's' : ''}, à partir de l'adresse ${adresse}`));
      bloc.appendChild(tete);
      const lignes = Array.isArray(v.value)
        ? v.value.map((x, i) => ({ label: `${v.name}[${v.lo + i}]`, k: `${key}[${v.lo + i}]`, x }))
        : [{ label: '', k: key, x: v.init ? v.value : undefined }];
      for (const l of lignes) {
        const etat = writes.has(l.k) ? 'ecrit' : (reads.has(l.k) ? 'lu' : '');
        const ligne = el('div', 'mem-ligne');
        if (l.label) ligne.appendChild(el('span', 'mem-etiquette', l.label));
        ligne.appendChild(rangeeOctets(adresse, v.type, l.x, etat, base));
        ligne.appendChild(el('span', 'mem-valeur' + (l.x === undefined ? ' vide' : ''), l.x === undefined ? 'pas de valeur' : montrer(v.type, l.x)));
        bloc.appendChild(ligne);
        adresse += TAILLE[v.type];
      }
      box.appendChild(bloc);
    }
  }

  /** Mémorise ce qui est affiché, pour barrer l'ancienne valeur au tour suivant. */
  function photo(vars) {
    const m = new Map();
    for (const v of vars) {
      const key = norm(v.name);
      if (Array.isArray(v.value)) v.value.forEach((x, i) => m.set(`${key}[${v.lo + i}]`, montrer(v.type, x)));
      else m.set(key, montrer(v.type, v.init ? v.value : undefined));
    }
    return m;
  }

  /**
   * opts : { vars, access, story, ligne, texte, avant: Map,
   *          vue: 'boites' | 'octets', base: 'hex' | 'bin' | 'dec' }
   */
  function afficher(box, opts) {
    box.innerHTML = '';
    const vars = opts.vars || [];
    if (opts.vue !== 'octets') recit(box, opts.ligne, opts.texte || '', opts.story);
    if (!vars.length) return;
    if (opts.vue === 'octets') vueOctets(box, vars, opts.access, opts.base || 'hex');
    else vueBoites(box, vars, opts.access, opts.avant || new Map());
  }

  root.Algonote = Object.assign(root.Algonote || {}, { Memoire: { afficher, photo, TAILLE } });
})(typeof globalThis !== 'undefined' ? globalThis : this);
