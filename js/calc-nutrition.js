// Smart Diet AI - Nutrition Calculation & Pure Domain Logic
// Pure mathematical functions for nutrition, portions, composite dishes, and macro calculations.

function normalizeNutritionNumber(raw) {
  let v = String(raw || '').trim().replace(/\s/g, '');
  if (v.includes(',') && v.includes('.'))
    v = v.lastIndexOf(',') > v.lastIndexOf('.') ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, '');
  else if (v.includes(','))
    v = v.replace(',', '.');
  let n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 10000 ? String(Math.round(n * 100) / 100) : '';
}

function parseImportedNutrition(text) {
  let lines = String(text || '').replace(/\u00a0/g, ' ').split(/\r?\n/).map(x => x.trim()).filter(Boolean),
      all = lines.join('\n'),
      out = { kcal: '', protein: '', fat: '', carbs: '' };
  let num = '([0-9]{1,3}(?:[ .][0-9]{3})*(?:[,.][0-9]+)?|[0-9]+(?:[,.][0-9]+)?)';
  let gramRe = new RegExp('(?<![\\p{L}])(' + num + ')\\s*(?:g|г)(?![\\p{L}])', 'giu');
  let isDaily = line => /recommended daily|добов\w+ норм|рекомендован\w+ норм|daily value|%\s*daily/i.test(line);
  let firstGram = line => {
    let m = [...line.matchAll(gramRe)];
    return m.length ? normalizeNutritionNumber(m[0][1]) : '';
  };
  let lastGram = line => {
    let m = [...line.matchAll(gramRe)];
    return m.length ? normalizeNutritionNumber(m[m.length - 1][1]) : '';
  };
  let kcal = all.match(new RegExp('(?<![\\p{L}])(' + num + ')\\s*(?:kcal|ккал)(?![\\p{L}])', 'iu'));
  if (kcal) out.kcal = normalizeNutritionNumber(kcal[1]);
  let defs = [
    ['protein', /(?<![\p{L}])(?:protein[s]?|білк[а-яіїєґ]*|белк[а-яіїєґ]*)(?![\p{L}])/iu],
    ['fat', /(?<![\p{L}])(?:fat[s]?|жир[а-яіїєґ]*)(?![\p{L}])/iu],
    ['carbs', /(?<![\p{L}])(?:carbohydrates?|carbs?|вуглевод[а-яіїєґ]*|углевод[а-яіїєґ]*)(?![\p{L}])/iu]
  ];
  for (let [key, label] of defs) {
    for (let i = 0; i < lines.length; i++) {
      let m = lines[i].match(label);
      if (!m || isDaily(lines[i])) continue;
      let after = lines[i].slice(m.index + m[0].length),
          before = lines[i].slice(0, m.index);
      let found = (!isDaily(after) && firstGram(after)) || (!isDaily(before) && lastGram(before)) || '';
      if (!found) {
        for (let line of lines.slice(i + 1, Math.min(lines.length, i + 4))) {
          if (isDaily(line)) continue;
          let g = firstGram(line);
          if (g) {
            found = g;
            break;
          }
        }
      }
      if (found) {
        out[key] = found;
        break;
      }
    }
  }
  return out;
}

function calcFmt(k, v) {
  return k === 'kcal' ? String(Math.round(v)) : String(Number(v.toFixed(1)));
}

function nutrientState(used, need) {
  let r = need > 0 ? used / need : (used > 0 ? 2 : 1);
  return r < 0.9 ? 'under' : r <= 1.1 ? 'ok' : r <= 1.25 ? 'high' : 'over';
}


function compositeDishBaseGrams(product) {
  if (product && +product.grams > 0) return +product.grams;
  let comps = product && Array.isArray(product.components) ? product.components : [];
  let sum = comps.reduce((acc, c) => acc + (+c.baseGrams || +c.grams || 0), 0);
  return sum > 0 ? sum : 100;
}

function calcCompositeNutrients(components, targetGrams) {
  let active = (components || []).filter(c => c.enabled !== false);
  let tg = Math.max(0, +targetGrams || 0);
  if (!active.length || tg <= 0) {
    return { grams: tg, kcal: 0, protein: 0, fat: 0, carbs: 0 };
  }
  let activeBowlSum = active.reduce((sum, c) => sum + (+c.baseGrams || +c.grams || 0), 0);
  if (activeBowlSum <= 0) {
    return { grams: tg, kcal: 0, protein: 0, fat: 0, carbs: 0 };
  }
  let totalKcal = 0, totalProtein = 0, totalFat = 0, totalCarbs = 0;
  active.forEach(c => {
    let bowlG = +c.baseGrams || +c.grams || 0;
    let ratio = bowlG / activeBowlSum;
    let portionG = tg * ratio;
    let factor = bowlG > 0 ? portionG / bowlG : 0;
    let bKcal = Number.isFinite(+c.baseKcal) ? +c.baseKcal : (+c.kcal || 0);
    let bProtein = Number.isFinite(+c.baseProtein) ? +c.baseProtein : (+c.protein || 0);
    let bFat = Number.isFinite(+c.baseFat) ? +c.baseFat : (+c.fat || 0);
    let bCarbs = Number.isFinite(+c.baseCarbs) ? +c.baseCarbs : (+c.carbs || 0);
    totalKcal += bKcal * factor;
    totalProtein += bProtein * factor;
    totalFat += bFat * factor;
    totalCarbs += bCarbs * factor;
  });
  return {
    grams: Math.round(tg * 10) / 10,
    kcal: Math.round(totalKcal),
    protein: Math.round(totalProtein * 10) / 10,
    fat: Math.round(totalFat * 10) / 10,
    carbs: Math.round(totalCarbs * 10) / 10
  };
}

function scaleCompositeComponents(components, targetGrams) {
  let list = (components || []).map(c => {
    let bowlG = +c.baseGrams > 0 ? +c.baseGrams : (+c.grams > 0 ? +c.grams : 0);
    return {
      id: c.id,
      name: c.name,
      baseGrams: bowlG,
      baseKcal: Number.isFinite(+c.baseKcal) ? +c.baseKcal : (+c.kcal || 0),
      baseProtein: Number.isFinite(+c.baseProtein) ? +c.baseProtein : (+c.protein || 0),
      baseFat: Number.isFinite(+c.baseFat) ? +c.baseFat : (+c.fat || 0),
      baseCarbs: Number.isFinite(+c.baseCarbs) ? +c.baseCarbs : (+c.carbs || 0),
      enabled: c.enabled !== false,
      bowlGrams: bowlG,
      grams: 0,
      kcal: 0,
      protein: 0,
      fat: 0,
      carbs: 0,
      ...(c.portion ? { portion: c.portion } : {}),
      ...(c.isBase ? { isBase: true } : {})
    };
  });

  let active = list.filter(c => c.enabled);
  let tg = Math.max(0, +targetGrams || 0);
  if (!active.length) {
    return list;
  }

  let activeBowlSum = active.reduce((acc, c) => acc + c.bowlGrams, 0);
  let allocated = 0;
  active.forEach(c => {
    let ratio = activeBowlSum > 0 ? c.bowlGrams / activeBowlSum : (1 / active.length);
    let g = Math.round(tg * ratio * 10) / 10;
    c.grams = g;
    allocated += g;
  });

  let diff = Math.round((tg - allocated) * 10) / 10;
  if (Math.abs(diff) > 0.01 && active.length > 0) {
    let largest = active.reduce((prev, curr) => (curr.grams > prev.grams ? curr : prev), active[0]);
    largest.grams = Math.round((largest.grams + diff) * 10) / 10;
  }

  list.forEach(c => {
    if (!c.enabled) {
      c.grams = 0;
      c.kcal = 0;
      c.protein = 0;
      c.fat = 0;
      c.carbs = 0;
      return;
    }
    let factor = c.bowlGrams > 0 ? c.grams / c.bowlGrams : 1;
    c.kcal = Math.round(c.baseKcal * factor * 10) / 10;
    c.protein = Math.round(c.baseProtein * factor * 10) / 10;
    c.fat = Math.round(c.baseFat * factor * 10) / 10;
    c.carbs = Math.round(c.baseCarbs * factor * 10) / 10;
  });

  return list;
}

function compositeTotals(components) {
  let total = { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 };
  (components || []).filter(c => c.enabled !== false).forEach(c => {
    ['grams', 'kcal', 'protein', 'fat', 'carbs'].forEach(k => {
      total[k] += (+c[k] || 0);
    });
  });
  return {
    grams: Math.round(total.grams * 10) / 10,
    kcal: Math.round(total.kcal),
    protein: Math.round(total.protein * 10) / 10,
    fat: Math.round(total.fat * 10) / 10,
    carbs: Math.round(total.carbs * 10) / 10
  };
}

// Saved totals of a dish product: a recipe dish per 100 g of the dish, a plate as the
// sum of its checked ingredients.
function dishProductTotals(components) {
  let list = components || [];
  if (isPlateComponents(list)) return compositeTotals(list);
  let raw = { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 };
  list.filter(c => c && c.enabled !== false).forEach(c => {
    Object.keys(raw).forEach(k => { raw[k] += (+c[k] || 0); });
  });
  return raw.grams > 0 ? scaleNutrients(raw, raw.grams, 100) : compositeTotals(list);
}

function calcCompanionTotals(baseProduct, companions) {
  let total = {
    grams: +baseProduct?.grams || 0,
    kcal: +baseProduct?.kcal || 0,
    protein: +baseProduct?.protein || 0,
    fat: +baseProduct?.fat || 0,
    carbs: +baseProduct?.carbs || 0
  };
  (companions || []).forEach(c => {
    if (!c || c.enabled === false || c.on === false) return;
    let item = c.item || c,
        base = +item?.grams > 0 ? +item.grams : 100,
        g = +c.grams > 0 ? +c.grams : base,
        f = base > 0 ? g / base : 1;
    total.grams += g;
    total.kcal += (+item?.kcal || 0) * f;
    total.protein += (+item?.protein || 0) * f;
    total.fat += (+item?.fat || 0) * f;
    total.carbs += (+item?.carbs || 0) * f;
  });
  return {
    grams: Math.round(total.grams * 10) / 10,
    kcal: Math.round(total.kcal),
    protein: Math.round(total.protein * 10) / 10,
    fat: Math.round(total.fat * 10) / 10,
    carbs: Math.round(total.carbs * 10) / 10
  };
}

function normalizeFoodComponentsForEntry(components, portions, targetGrams, absolute = false) {
  let n = portions > 0 ? portions : 1,
      items = (components || []).map(c => {
        let enabled = c.enabled !== false,
            rawG = (+c.grams || 0) / (absolute ? n : 1),
            rawN = ['kcal', 'protein', 'fat', 'carbs'].map(k => (+c[k] || 0) / (absolute ? n : 1));
        return { c, enabled, rawG, rawN };
      }),
      activeG = items.filter(x => x.enabled).reduce((sum, x) => sum + x.rawG, 0),
      scale = activeG > 0 && targetGrams > 0 ? targetGrams / activeG : 1;
  return items.map(({ c, enabled, rawG, rawN }) => {
    let unitG = rawG * (enabled ? scale : 1),
        unitN = rawN.map(v => v * (enabled ? scale : 1));
    return {
      id: c.id,
      name: c.name,
      grams: Math.round(unitG * n * 10) / 10,
      kcal: Math.round(unitN[0] * n * 10) / 10,
      protein: Math.round(unitN[1] * n * 10) / 10,
      fat: Math.round(unitN[2] * n * 10) / 10,
      carbs: Math.round(unitN[3] * n * 10) / 10,
      enabled,
      portion: n,
      baseGrams: Math.round(unitG * 10) / 10,
      ...(c.isBase || c.id === '__base__' ? { isBase: true } : {})
    };
  });
}

// --- Product with add-ons: entry components ---
// Invariant: in an entry that has a main-product component (isBase), the main product
// scales with the number of portions, while every add-on keeps exactly the amount the
// user entered, no matter how many portions of the main product are logged.
// Composite dishes (no main-product component) scale every ingredient with the portions.
function isBaseComponent(c) {
  return !!c && (c.isBase === true || c.id === '__base__');
}

function entryHasBaseComponent(components) {
  return (components || []).some(isBaseComponent);
}

function entryComponentMultiplier(component, hasBase, portions) {
  let n = +portions > 0 ? +portions : 1;
  return hasBase && !isBaseComponent(component) ? 1 : n;
}

function roundToTenth(v) {
  return Math.round(v * 10) / 10;
}

// items: [{ id, isBase, enabled, grams (current amount), refGrams (amount the nutrients are given for),
//           kcal, protein, fat, carbs }]
function calcEntryComponentTotals(items, portions) {
  let list = items || [],
      hasBase = entryHasBaseComponent(list),
      total = { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 };
  list.forEach(c => {
    if (!c || c.enabled === false) return;
    let m = entryComponentMultiplier(c, hasBase, portions),
        g = +c.grams || 0,
        ref = +c.refGrams > 0 ? +c.refGrams : g,
        f = ref > 0 ? g / ref : 1;
    total.grams += g * m;
    total.kcal += (+c.kcal || 0) * f * m;
    total.protein += (+c.protein || 0) * f * m;
    total.fat += (+c.fat || 0) * f * m;
    total.carbs += (+c.carbs || 0) * f * m;
  });
  return total;
}

// Components as stored in a diary entry that has a main product.
function buildEntryComponentsForSave(items, portions) {
  let list = items || [],
      hasBase = entryHasBaseComponent(list),
      n = +portions > 0 ? +portions : 1;
  return list.map(c => {
    let m = entryComponentMultiplier(c, hasBase, n),
        g = +c.grams || 0,
        ref = +c.refGrams > 0 ? +c.refGrams : g,
        f = ref > 0 ? g / ref : 1,
        base = isBaseComponent(c);
    return {
      id: c.id,
      name: c.name,
      grams: roundToTenth(g * m),
      kcal: roundToTenth((+c.kcal || 0) * f * m),
      protein: roundToTenth((+c.protein || 0) * f * m),
      fat: roundToTenth((+c.fat || 0) * f * m),
      carbs: roundToTenth((+c.carbs || 0) * f * m),
      enabled: c.enabled !== false,
      ...(hasBase && !base ? {} : { portion: n }),
      baseGrams: roundToTenth(g),
      ...(base ? { isBase: true } : {})
    };
  });
}

// A stored add-on is an absolute amount (entries saved by older versions already hold
// the amount multiplied by the portions, so the stored value is used as is).
function addonComponentFromEntry(c) {
  return {
    id: c.id,
    name: c.name,
    grams: roundToTenth(Math.max(0.1, +c.grams || 0)),
    kcal: +c.kcal || 0,
    protein: +c.protein || 0,
    fat: +c.fat || 0,
    carbs: +c.carbs || 0,
    enabled: c.enabled !== false
  };
}

// Portions of the main product implied by an entered total weight of the whole entry.
function calcPortionsFromTotalGrams(totalGrams, addonsGrams, portionGrams) {
  let per = +portionGrams;
  if (!(per > 0) || !(+totalGrams > 0)) return 0;
  return Math.round((Math.max(0, +totalGrams - (+addonsGrams || 0)) / per) * 100) / 100;
}

// --- Plate: a dish whose ingredients count exactly as entered ---
// No portions and no proportional scaling: every enabled ingredient adds its own
// amount, and changing one ingredient changes only that ingredient.
function isPlateComponents(components) {
  return (components || []).some(c => c && c.plate === true);
}

function withPlateFlag(components, plate) {
  return (components || []).map(c => {
    let copy = { ...c };
    delete copy.plate;
    return plate ? { ...copy, plate: true } : copy;
  });
}

function plateNutrient(c, key) {
  let baseKey = 'base' + key[0].toUpperCase() + key.slice(1),
      b = c[baseKey];
  return b != null && Number.isFinite(+b) ? +b : (+c[key] || 0);
}

function buildPlateComponents(components) {
  return (components || []).map(c => {
    let g = roundToTenth(Math.max(0, +c.grams || 0)),
        ref = +c.baseGrams > 0 ? +c.baseGrams : (+c.grams || 0),
        f = ref > 0 ? g / ref : 1,
        kcal = roundToTenth(plateNutrient(c, 'kcal') * f),
        protein = roundToTenth(plateNutrient(c, 'protein') * f),
        fat = roundToTenth(plateNutrient(c, 'fat') * f),
        carbs = roundToTenth(plateNutrient(c, 'carbs') * f),
        keepRef = g <= 0 && ref > 0;
    return {
      id: c.id,
      name: c.name,
      grams: g,
      kcal,
      protein,
      fat,
      carbs,
      enabled: c.enabled !== false,
      baseGrams: keepRef ? roundToTenth(ref) : g,
      baseKcal: keepRef ? roundToTenth(plateNutrient(c, 'kcal')) : kcal,
      baseProtein: keepRef ? roundToTenth(plateNutrient(c, 'protein')) : protein,
      baseFat: keepRef ? roundToTenth(plateNutrient(c, 'fat')) : fat,
      baseCarbs: keepRef ? roundToTenth(plateNutrient(c, 'carbs')) : carbs,
      plate: true
    };
  });
}

function calcPlateTotals(components) {
  let total = { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 };
  buildPlateComponents(components).forEach(c => {
    if (!c.enabled) return;
    ['grams', 'kcal', 'protein', 'fat', 'carbs'].forEach(k => {
      total[k] += c[k];
    });
  });
  return {
    grams: roundToTenth(total.grams),
    kcal: Math.round(total.kcal),
    protein: roundToTenth(total.protein),
    fat: roundToTenth(total.fat),
    carbs: roundToTenth(total.carbs)
  };
}

// --- Product kind ---
// One place that tells how a saved product is counted:
// simple - own nutrition only; addons - main product plus fixed add-ons;
// dish - recipe ingredients shared by portion; plate - ingredients counted as entered.
// Ingredients decide the kind; add-ons of an older record that also has ingredients
// are folded into the recipe by foldAddonsIntoRecipe.
function productKind(product) {
  let list = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []),
      comps = list(product && product.components),
      addons = list(product && product.companions);
  if (comps.length) return isPlateComponents(comps) ? 'plate' : 'dish';
  if (addons.length) return 'addons';
  return 'simple';
}

function productKindHasComponents(kind) {
  return kind === 'dish' || kind === 'plate';
}

function productKindHasCompanions(kind) {
  return kind === 'addons';
}

function productKindIsCompositeDish(kind) {
  return kind === 'dish' || kind === 'plate';
}

// --- Legacy migration ---
// Older versions allowed one product to hold both recipe ingredients and add-ons.
// That combination no longer exists: every enabled add-on becomes an ordinary
// ingredient of the recipe (same grams, nutrition scaled to those grams) and the
// product totals are recomputed. Returns the same object when nothing applies, or
// null when an add-on product cannot be found yet (the data is kept untouched).
function foldAddonsIntoRecipe(product, lookup) {
  if (!product || !Array.isArray(product.components) || !product.components.length) return product;
  if (!Array.isArray(product.companions) || !product.companions.length) return product;
  let plate = isPlateComponents(product.components),
      folded = [];
  for (let c of product.companions) {
    if (!c || typeof c.id !== 'string') continue;
    if (c.on === false) continue;
    let src = lookup && lookup(c.id);
    if (!src) return null;
    let grams = +c.grams > 0 ? +c.grams : +src.grams > 0 ? +src.grams : 100,
        n = scaleNutrients(src, +src.grams > 0 ? +src.grams : 100, grams);
    if (product.components.some(x => x && x.id === c.id) || folded.some(x => x.id === c.id)) continue;
    folded.push({
      id: c.id, name: src.name, grams: n.grams, kcal: n.kcal,
      protein: n.protein, fat: n.fat, carbs: n.carbs, enabled: true,
      ...(plate ? { plate: true } : {})
    });
  }
  let components = [...product.components, ...folded],
      sum = components.filter(x => x.enabled !== false).reduce((s, x) => ({
        grams: s.grams + (+x.grams || 0), kcal: s.kcal + (+x.kcal || 0),
        protein: s.protein + (+x.protein || 0), fat: s.fat + (+x.fat || 0),
        carbs: s.carbs + (+x.carbs || 0)
      }), { grams: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 }),
      next = { ...product, components,
        grams: roundToTenth(sum.grams), kcal: Math.round(sum.kcal),
        protein: roundToTenth(sum.protein), fat: roundToTenth(sum.fat), carbs: roundToTenth(sum.carbs) };
  delete next.companions;
  return next;
}

// --- Switching the type of a product in the editor ---
// Add-on product -> recipe or plate: the main product (its own fields) and every add-on
// become ingredients; an add-on keeps its grams, nutrition scaled to them, and its
// checkbox state. main: { name, grams, kcal, protein, fat, carbs } of the main product.
function addonsToIngredients(main, companions, lookup, newId, plate) {
  let list = [],
      find = typeof lookup === 'function' ? lookup : () => null,
      makeId = typeof newId === 'function' ? newId : () => 'main-' + Date.now();
  if (main && +main.grams > 0) {
    list.push({
      id: makeId(), name: String(main.name || '').slice(0, 120),
      grams: roundToTenth(+main.grams),
      kcal: +main.kcal || 0, protein: +main.protein || 0,
      fat: +main.fat || 0, carbs: +main.carbs || 0,
      enabled: true
    });
  }
  (companions || []).forEach(c => {
    if (!c || typeof c.id !== 'string' || list.some(x => x.id === c.id)) return;
    let src = find(c.id);
    if (!src) return;
    let base = +src.grams > 0 ? +src.grams : 100,
        n = scaleNutrients(src, base, +c.grams > 0 ? +c.grams : base);
    list.push({
      id: c.id, name: String(src.name || '').slice(0, 120),
      grams: n.grams, kcal: n.kcal, protein: n.protein, fat: n.fat, carbs: n.carbs,
      enabled: c.on !== false
    });
  });
  return withPlateFlag(list, plate === true);
}

// Recipe or plate -> add-on product: the ingredient the user chose (mainId), else the
// first checked one (or the first one) becomes the main product, every other ingredient becomes an add-on with the same grams
// and checkbox state. An add-on must point to a saved product: an ingredient is matched
// by its id, then by its name; one with no saved product is returned in `created`
// as a new product (its own values) that the caller saves together with the product.
function ingredientsToAddons(components, lookup, findByName, newId, mainId) {
  let list = (components || []).filter(c => c && typeof c === 'object' && +c.grams > 0),
      find = typeof lookup === 'function' ? lookup : () => null,
      byName = typeof findByName === 'function' ? findByName : () => null,
      makeId = typeof newId === 'function' ? newId : () => 'p-' + Date.now() + Math.random(),
      mainIdx = mainId != null ? list.findIndex(c => c.id === mainId) : -1;
  if (mainIdx < 0) mainIdx = list.findIndex(c => c.enabled !== false);
  if (mainIdx < 0) mainIdx = 0;
  let m = list[mainIdx],
      main = m ? {
        name: String(m.name || ''), grams: roundToTenth(+m.grams),
        kcal: +m.kcal || 0, protein: +m.protein || 0, fat: +m.fat || 0, carbs: +m.carbs || 0
      } : null,
      companions = [],
      created = [];
  list.forEach((c, i) => {
    if (i === mainIdx) return;
    let key = String(c.name || '').trim().toLowerCase(),
        src = (typeof c.id === 'string' && find(c.id)) || byName(c.name) ||
          created.find(x => x.name.trim().toLowerCase() === key);
    if (!src) {
      src = {
        id: makeId(), name: String(c.name || '').trim().slice(0, 120),
        grams: roundToTenth(+c.grams), kcal: +c.kcal || 0, protein: +c.protein || 0,
        fat: +c.fat || 0, carbs: +c.carbs || 0
      };
      created.push(src);
    }
    let same = companions.find(x => x.id === src.id),
        grams = Math.round(+c.grams * 100) / 100;
    if (same) {
      same.grams = Math.round((same.grams + grams) * 100) / 100;
      same.on = same.on || c.enabled !== false;
    } else companions.push({ id: src.id, grams, on: c.enabled !== false });
  });
  return { main, companions: companions.slice(0, 30), created };
}

// --- One entry calculation for every product kind ---
// Growing parts (the main product of an add-on product, recipe ingredients) follow the
// portions; fixed parts (add-ons, plate ingredients) count exactly their own grams.
// Every number comes from the existing functions above, nothing is counted twice.
// options: portions, totalGrams (eaten weight of the whole entry), plate (override the
// plate flag of a dish), overrides ({ [id]: { grams, enabled } } for ingredients and
// add-ons), lookup(id) (the saved product an add-on refers to).
function productEntryComponents(components, overrides) {
  let ov = overrides || {};
  return (components || []).filter(c => c && typeof c === 'object').map(c => {
    let o = ov[c.id] || {};
    return {
      ...c,
      baseGrams: +c.baseGrams > 0 ? +c.baseGrams : (+c.grams > 0 ? +c.grams : 0),
      baseKcal: c.baseKcal != null && Number.isFinite(+c.baseKcal) ? +c.baseKcal : (+c.kcal || 0),
      baseProtein: c.baseProtein != null && Number.isFinite(+c.baseProtein) ? +c.baseProtein : (+c.protein || 0),
      baseFat: c.baseFat != null && Number.isFinite(+c.baseFat) ? +c.baseFat : (+c.fat || 0),
      baseCarbs: c.baseCarbs != null && Number.isFinite(+c.baseCarbs) ? +c.baseCarbs : (+c.carbs || 0),
      grams: o.grams != null ? o.grams : c.grams,
      enabled: o.enabled != null ? o.enabled !== false : c.enabled !== false
    };
  });
}

function productEntryAddonItems(companions, overrides, lookup) {
  let ov = overrides || {},
      find = typeof lookup === 'function' ? lookup : () => null;
  return (companions || []).filter(c => c && typeof c === 'object').map(c => {
    let item = c.item || find(c.id);
    if (!item) return null;
    let o = ov[c.id] || {},
        ref = +item.grams > 0 ? +item.grams : 100,
        g = o.grams != null ? +o.grams || 0 : (+c.grams > 0 ? +c.grams : ref),
        on = o.enabled != null ? o.enabled !== false : (c.on !== false && c.enabled !== false);
    return {
      id: c.id,
      name: item.name || c.name,
      grams: g,
      refGrams: ref,
      kcal: +item.kcal || 0,
      protein: +item.protein || 0,
      fat: +item.fat || 0,
      carbs: +item.carbs || 0,
      enabled: on
    };
  }).filter(Boolean);
}

function roundEntryTotals(t) {
  return {
    grams: roundToTenth(+t.grams || 0),
    kcal: Math.round(+t.kcal || 0),
    protein: roundToTenth(+t.protein || 0),
    fat: roundToTenth(+t.fat || 0),
    carbs: roundToTenth(+t.carbs || 0)
  };
}

function entryHasTotalGrams(opts) {
  return opts.totalGrams != null && opts.totalGrams !== '';
}

function entryGrams(opts, perPortion, portions) {
  return entryHasTotalGrams(opts) ? Math.max(0, +opts.totalGrams || 0) : roundToTenth(perPortion * portions);
}

function entryPortions(opts, perPortion, fixedGrams) {
  let total = entryHasTotalGrams(opts) ? +opts.totalGrams : 0;
  if (total > 0 && perPortion > 0) {
    return fixedGrams > 0
      ? calcPortionsFromTotalGrams(total, fixedGrams, perPortion)
      : Math.round((total / perPortion) * 100) / 100;
  }
  return +opts.portions > 0 ? +opts.portions : 1;
}

// The main product of an add-on product: its own name when set, else the product name.
function productMainName(product) {
  let own = product && typeof product.mainName === 'string' ? product.mainName.trim() : '';
  return own || String((product && product.name) || '');
}

function calcProductEntry(product, options) {
  let p = product || {},
      opts = options || {},
      kind = productKind(p),
      comps = productEntryComponents(p.components, opts.overrides),
      plate = typeof opts.plate === 'boolean' ? opts.plate : isPlateComponents(comps);
  if (kind === 'simple') {
    let base = +p.grams > 0 ? +p.grams : 100,
        portions = entryPortions(opts, base, 0),
        grams = entryGrams(opts, base, portions);
    return { kind, portions, ...scaleNutrients(p, base, grams), components: [] };
  }
  if (kind === 'addons') {
    let base = +p.grams > 0 ? +p.grams : 100,
        addons = productEntryAddonItems(p.companions, opts.overrides, opts.lookup),
        fixed = addons.filter(c => c.enabled).reduce((s, c) => s + c.grams, 0),
        items = [{ id: '__base__', name: productMainName(p), isBase: true, grams: base, refGrams: base,
          kcal: +p.kcal || 0, protein: +p.protein || 0, fat: +p.fat || 0, carbs: +p.carbs || 0, enabled: true }, ...addons],
        portions = entryPortions(opts, base, fixed);
    return {
      kind,
      portions,
      ...roundEntryTotals(calcEntryComponentTotals(items, portions)),
      components: buildEntryComponentsForSave(items, portions)
    };
  }
  if ((kind === 'dish' || kind === 'plate') && plate) {
    let built = buildPlateComponents(comps);
    return { kind, portions: 1, ...calcPlateTotals(built), components: built };
  }
  let per = compositeDishBaseGrams({ grams: p.grams, components: comps }),
      portions = entryPortions(opts, per, 0),
      grams = entryGrams(opts, per, portions);
  return {
    kind,
    portions,
    ...calcCompositeNutrients(comps, grams),
    components: scaleCompositeComponents(comps, grams)
  };
}

function scaleNutrients(nutrients, baseGrams, targetGrams) {
  let base = +baseGrams > 0 ? +baseGrams : 100,
      target = +targetGrams >= 0 ? +targetGrams : base,
      factor = base > 0 ? target / base : 1;
  return {
    grams: Math.round(target * 10) / 10,
    kcal: Math.round((+nutrients?.kcal || 0) * factor),
    protein: Math.round((+nutrients?.protein || 0) * factor * 10) / 10,
    fat: Math.round((+nutrients?.fat || 0) * factor * 10) / 10,
    carbs: Math.round((+nutrients?.carbs || 0) * factor * 10) / 10
  };
}

function scaleComponentGrams(currentGrams, currentTotalG, newTotalG) {
  if (!(currentTotalG > 0 && newTotalG > 0)) return currentGrams;
  let scale = newTotalG / currentTotalG;
  return Math.round(currentGrams * scale * 10) / 10;
}

function planFloor(p) {
  return p?.sex === 'female' ? 1200 : 1500;
}

function calcProteinTarget(weight, targetWeight) {
  if (!weight || weight <= 0) return 0;
  let ref = targetWeight && targetWeight < weight ? Math.min(weight, targetWeight * 1.15) : weight;
  return Math.min(1.8 * ref, 2.2 * weight);
}

function calcMacrosFor(kcal, customProtein, targetProtein) {
  let protein = Math.round(Math.min(+customProtein || +targetProtein || 0, kcal * 0.4 / 4));
  let fat = Math.round(kcal * 0.27 / 9);
  return {
    protein,
    fat,
    carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  };
}

// Global browser / Node.js export compatibility
if (typeof window !== 'undefined') {
  window.normalizeNutritionNumber = normalizeNutritionNumber;
  window.parseImportedNutrition = parseImportedNutrition;
  window.calcFmt = calcFmt;
  window.nutrientState = nutrientState;
  window.compositeTotals = compositeTotals;
  window.compositeDishBaseGrams = compositeDishBaseGrams;
  window.calcCompositeNutrients = calcCompositeNutrients;
  window.scaleCompositeComponents = scaleCompositeComponents;
  window.calcCompanionTotals = calcCompanionTotals;
  window.normalizeFoodComponentsForEntry = normalizeFoodComponentsForEntry;
  window.isBaseComponent = isBaseComponent;
  window.entryHasBaseComponent = entryHasBaseComponent;
  window.entryComponentMultiplier = entryComponentMultiplier;
  window.calcEntryComponentTotals = calcEntryComponentTotals;
  window.buildEntryComponentsForSave = buildEntryComponentsForSave;
  window.addonComponentFromEntry = addonComponentFromEntry;
  window.calcPortionsFromTotalGrams = calcPortionsFromTotalGrams;
  window.isPlateComponents = isPlateComponents;
  window.withPlateFlag = withPlateFlag;
  window.buildPlateComponents = buildPlateComponents;
  window.calcPlateTotals = calcPlateTotals;
  window.productKind = productKind;
  window.productKindHasComponents = productKindHasComponents;
  window.productKindHasCompanions = productKindHasCompanions;
  window.productKindIsCompositeDish = productKindIsCompositeDish;
  window.foldAddonsIntoRecipe = foldAddonsIntoRecipe;
  window.addonsToIngredients = addonsToIngredients;
  window.ingredientsToAddons = ingredientsToAddons;
  window.calcProductEntry = calcProductEntry;
  window.productMainName = productMainName;
  window.dishProductTotals = dishProductTotals;
  window.scaleNutrients = scaleNutrients;
  window.scaleComponentGrams = scaleComponentGrams;
  window.planFloor = planFloor;
  window.calcProteinTarget = calcProteinTarget;
  window.calcMacrosFor = calcMacrosFor;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeNutritionNumber,
    parseImportedNutrition,
    calcFmt,
    nutrientState,
    compositeTotals,
    compositeDishBaseGrams,
    calcCompositeNutrients,
    scaleCompositeComponents,
    calcCompanionTotals,
    normalizeFoodComponentsForEntry,
    isBaseComponent,
    entryHasBaseComponent,
    entryComponentMultiplier,
    calcEntryComponentTotals,
    buildEntryComponentsForSave,
    addonComponentFromEntry,
    calcPortionsFromTotalGrams,
    isPlateComponents,
    withPlateFlag,
    buildPlateComponents,
    calcPlateTotals,
    productKind,
    productKindHasComponents,
    productKindHasCompanions,
    productKindIsCompositeDish,
    foldAddonsIntoRecipe,
    addonsToIngredients,
    ingredientsToAddons,
    calcProductEntry,
    productMainName,
    dishProductTotals,
    scaleNutrients,
    scaleComponentGrams,
    planFloor,
    calcProteinTarget,
    calcMacrosFor
  };
}
