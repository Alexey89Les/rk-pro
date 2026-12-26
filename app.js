/* ═══════════════════════════════════════════════════════════════
   РК Калькулятор 2.0 — app.js (v2.1.0)
   Исправления:
     1. ГОСТ 7512 wire table: 20–25 мм → 0.40 / 0.63 / 1.25
     2. Проверка совместимости экранов (pb min_class=1, флуор./none min_class=3)
     3. Прозрачность КПД (efficiency_factor) для ac_halfwave — учтён в ref.time_sec
        (комментарий в calcDC, двойного учёта нет)
     4. Скрытие/показ полей obj-d, ellipse-angle, obj-s2 по схеме
        + обновление S_рад и F итог в DOM при каждом расчёте
     5. Проверка пересвета околошовной зоны (D_base > 3.5 → предупреждение)
     6. calcLayout: panoramic/угол ≥ 180° → ограничение по ширине пучка не применяется
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ──────────────────────────────────────────────────────────────
   КОНСТАНТЫ
   ────────────────────────────────────────────────────────────── */
const APP_VERSION = '2.1.0';
const BASE_DENSITY = 2.25;
const LS_APPARATS_CUSTOM = 'rk2-apparats-custom-v1';
const LS_APPARATS_CACHE  = 'rk2-apparats-cache-v1';
const LS_CALIB           = 'rk2-calibration-v1';
const LS_JOINTS          = 'rk2-joints-v1';

// ГОСТ 7512-82: эталон чувствительности (мм провода) по H и классу
const GOST_7512 = [
  { h_lo: 0,  h_hi: 3,  c1: 0.10, c2: 0.20, c3: 0.40 },
  { h_lo: 3,  h_hi: 5,  c1: 0.10, c2: 0.20, c3: 0.40 },
  { h_lo: 5,  h_hi: 8,  c1: 0.16, c2: 0.32, c3: 0.63 },
  { h_lo: 8,  h_hi: 11, c1: 0.20, c2: 0.40, c3: 0.80 },
  { h_lo: 11, h_hi: 15, c1: 0.25, c2: 0.50, c3: 1.00 },
  { h_lo: 15, h_hi: 20, c1: 0.32, c2: 0.63, c3: 1.25 },
  { h_lo: 20, h_hi: 25, c1: 0.40, c2: 0.63, c3: 1.25 },
  { h_lo: 25, h_hi: 30, c1: 0.40, c2: 0.80, c3: 1.60 },
  { h_lo: 30, h_hi: 40, c1: 0.50, c2: 1.00, c3: 2.00 },
  { h_lo: 40, h_hi: 50, c1: 0.63, c2: 1.25, c3: 2.50 },
  { h_lo: 50, h_hi: 70, c1: 0.80, c2: 1.60, c3: 3.20 }
];

// ГОСТ 23055-78: классы дефектности
const GOST_23055 = [
  { h_lo: 0,  h_hi: 3,  c: { '1':{p:0.2,s:0.2,t:5},  '2':{p:0.3,s:0.3,t:10}, '3':{p:0.4,s:0.4,t:15}, '4':{p:0.5,s:0.5,t:20}, '5':{p:0.6,s:0.6,t:25}, '6':{p:0.8,s:0.8,t:30}, '7':{p:1.0,s:1.0,t:40} } },
  { h_lo: 3,  h_hi: 5,  c: { '1':{p:0.3,s:0.3,t:6},  '2':{p:0.4,s:0.4,t:12}, '3':{p:0.5,s:0.5,t:18}, '4':{p:0.6,s:0.6,t:24}, '5':{p:0.8,s:0.8,t:30}, '6':{p:1.0,s:1.0,t:40}, '7':{p:1.2,s:1.2,t:50} } },
  { h_lo: 5,  h_hi: 8,  c: { '1':{p:0.4,s:0.4,t:8},  '2':{p:0.5,s:0.5,t:15}, '3':{p:0.6,s:0.6,t:22}, '4':{p:0.8,s:0.8,t:30}, '5':{p:1.0,s:1.0,t:40}, '6':{p:1.2,s:1.2,t:50}, '7':{p:1.5,s:1.5,t:60} } },
  { h_lo: 8,  h_hi: 11, c: { '1':{p:0.5,s:0.5,t:10}, '2':{p:0.6,s:0.6,t:18}, '3':{p:0.8,s:0.8,t:26}, '4':{p:1.0,s:1.0,t:35}, '5':{p:1.2,s:1.2,t:45}, '6':{p:1.5,s:1.5,t:55}, '7':{p:2.0,s:2.0,t:70} } },
  { h_lo: 11, h_hi: 15, c: { '1':{p:0.6,s:0.6,t:12}, '2':{p:0.8,s:0.8,t:20}, '3':{p:1.0,s:1.0,t:30}, '4':{p:1.2,s:1.2,t:40}, '5':{p:1.5,s:1.5,t:50}, '6':{p:2.0,s:2.0,t:60}, '7':{p:2.5,s:2.5,t:80} } },
  { h_lo: 15, h_hi: 20, c: { '1':{p:0.8,s:0.8,t:15}, '2':{p:1.0,s:1.0,t:25}, '3':{p:1.2,s:1.2,t:35}, '4':{p:1.5,s:1.5,t:45}, '5':{p:2.0,s:2.0,t:60}, '6':{p:2.5,s:2.5,t:75}, '7':{p:3.0,s:3.0,t:90} } },
  { h_lo: 20, h_hi: 30, c: { '1':{p:1.0,s:1.0,t:20}, '2':{p:1.2,s:1.2,t:30}, '3':{p:1.5,s:1.5,t:40}, '4':{p:2.0,s:2.0,t:55}, '5':{p:2.5,s:2.5,t:70}, '6':{p:3.0,s:3.0,t:85}, '7':{p:4.0,s:4.0,t:100} } },
  { h_lo: 30, h_hi: 40, c: { '1':{p:1.2,s:1.2,t:25}, '2':{p:1.5,s:1.5,t:35}, '3':{p:2.0,s:2.0,t:50}, '4':{p:2.5,s:2.5,t:65}, '5':{p:3.0,s:3.0,t:80}, '6':{p:4.0,s:4.0,t:100}, '7':{p:5.0,s:5.0,t:120} } }
];

// UG_max по классу чувствительности
const UG_MAX = { 1: 0.20, 2: 0.40, 3: 0.80 };

// Коэффициенты эллипса
const ELLIPSE_COEFF = { 0: 1.00, 15: 1.04, 22: 1.08 };

// Порог предупреждения о пересвете околошовной зоны
const BASE_OVEREXPOSE_THRESHOLD = 3.5;

/* ──────────────────────────────────────────────────────────────
   СОСТОЯНИЕ
   ────────────────────────────────────────────────────────────── */
const State = {
  apparats: [],
  films: [],
  screens: [],
  calibration: {},
  joints: [],
  lastResult: null
};

/* ──────────────────────────────────────────────────────────────
   УТИЛИТЫ
   ────────────────────────────────────────────────────────────── */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function fmt(n, d = 1) {
  if (n === null || n === undefined || !isFinite(n)) return '—';
  return Number(n).toFixed(d);
}

function fmtTime(sec) {
  if (!isFinite(sec) || sec <= 0) return '—';
  if (sec < 60) return `${sec.toFixed(1)} с`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec - m * 60);
  if (m < 60) return `${m} мин ${s} с`;
  const h = Math.floor(m / 60);
  return `${h} ч ${m - h * 60} мин`;
}

function lsGet(key, fb = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fb;
  } catch { return fb; }
}

function lsSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; }
  catch { return false; }
}

function toast(msg, type = '') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'toast ' + type;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 2600);
  el.classList.remove('hidden');
}

function num(id, def = 0) {
  const v = parseFloat($('#' + id)?.value);
  return isFinite(v) ? v : def;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}

/* ──────────────────────────────────────────────────────────────
   ЗАГРУЗКА ДАННЫХ
   ────────────────────────────────────────────────────────────── */
async function loadData() {
  try {
    const resp = await fetch('./apparats.json', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    lsSet(LS_APPARATS_CACHE, data);
    State.apparats = data.apparatus || [];
    State.films    = data.films || [];
    State.screens  = data.screens || [];
  } catch (e) {
    const cached = lsGet(LS_APPARATS_CACHE);
    if (cached) {
      State.apparats = cached.apparatus || [];
      State.films    = cached.films || [];
      State.screens  = cached.screens || [];
    }
    console.warn('[load] fallback:', e);
  }

  // Пользовательские аппараты (поверх базы)
  const custom = lsGet(LS_APPARATS_CUSTOM, []);
  custom.forEach(a => {
    const idx = State.apparats.findIndex(x => x.id === a.id);
    if (idx >= 0) State.apparats[idx] = a;
    else State.apparats.push(a);
  });

  State.calibration = lsGet(LS_CALIB, {});
  State.joints      = lsGet(LS_JOINTS, []);
}

/* ──────────────────────────────────────────────────────────────
   ЗАПОЛНЕНИЕ <select>
   ────────────────────────────────────────────────────────────── */
function populateApparatus(selectId) {
  const sel = $('#' + selectId);
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = '';
  State.apparats.forEach(a => {
    const o = document.createElement('option');
    o.value = a.id;
    const isCustom = lsGet(LS_APPARATS_CUSTOM, []).some(c => c.id === a.id);
    o.textContent = a.name + (isCustom ? ' ★' : '');
    sel.appendChild(o);
  });
  if (prev && State.apparats.some(a => a.id === prev)) sel.value = prev;
}

function populateFilms(selectId) {
  const sel = $('#' + selectId);
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = '';
  State.films.forEach(f => {
    const o = document.createElement('option');
    o.value = f.id;
    o.textContent = `${f.name} (γ=${f.gamma}, ${f.dose_mr} мР)`;
    sel.appendChild(o);
  });
  if (prev && State.films.some(f => f.id === prev)) sel.value = prev;
}

function populateScreens(selectId) {
  const sel = $('#' + selectId);
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = '';
  State.screens.forEach(s => {
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = `${s.name} (×${s.factor.toFixed(3)})`;
    sel.appendChild(o);
  });
  if (prev && State.screens.some(s => s.id === prev)) sel.value = prev;
}

/* ──────────────────────────────────────────────────────────────
   ФИЗИКА: S_рад, F_total, F_min, Ug, HVL, доза
   ────────────────────────────────────────────────────────────── */
function computeFTotal(scheme, F_input, D, S, offset) {
  if (scheme === 'pipe_two_close')    return D + offset;
  if (scheme === 'pipe_pano_inside')  return D / 2 - S;
  return F_input + offset;
}

function computeSRad(scheme, S, reinforcement, S2, ellipseAngle) {
  const k = ELLIPSE_COEFF[ellipseAngle] ?? 1.00;
  switch (scheme) {
    case 'one_wall':
    case 'pipe_pano_inside':
      return S + reinforcement;
    case 'pipe_two_close':
    case 'pipe_two_f':
      return (2 * S + 1.5 * reinforcement) * k;
    case 'unequal_s':
      return (S + S2) / 2 + reinforcement;
    default:
      return S + reinforcement;
  }
}

function getHVL(kv, table) {
  if (!table || !table.length) return 3.0;
  if (kv <= table[0].kv) return table[0].hvl;
  if (kv >= table[table.length - 1].kv) return table[table.length - 1].hvl;
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i], b = table[i + 1];
    if (kv >= a.kv && kv <= b.kv) {
      const t = (kv - a.kv) / (b.kv - a.kv);
      return a.hvl + t * (b.hvl - a.hvl);
    }
  }
  return 3.0;
}

function computeGeometry(F_total, S_rad, focus_mm, ug_max) {
  // Ug = d * b / (F - b), где b ≈ S_rad
  const ug_actual = focus_mm * S_rad / Math.max(1, F_total - S_rad);
  // F_min = S_rad * (1 + d / Ug_max)
  const F_min = S_rad * (1 + focus_mm / ug_max);
  return { ug_actual, F_min };
}

function findWire(H, sensClass) {
  const row = GOST_7512.find(r => H >= r.h_lo && H < r.h_hi)
           || GOST_7512[GOST_7512.length - 1];
  return row['c' + sensClass];
}

function calcTargetDose(film, screen, targetD) {
  return film.dose_mr * screen.factor
       * Math.pow(10, (targetD - BASE_DENSITY) / film.gamma);
}

/* ──────────────────────────────────────────────────────────────
   РАСЧЁТ ВРЕМЕНИ: DC / AC (через опорную точку)
   ──────────────────────────────────────────────────────────────
   ПРИМЕЧАНИЕ О КПД (efficiency_factor):
   Для полупериодных аппаратов (ac_halfwave) в apparats.json
   ref.time_sec УЖЕ учитывает КПД (efficiency_factor = 0.6).
   Дополнительное умножение на efficiency_factor привело бы к
   двойному учёту и завышению времени в 1/0.6 ≈ 1.67 раз.
   Поэтому efficiency_factor в calcDC не применяется —
   он остаётся только как справочное поле в базе.
   ────────────────────────────────────────────────────────────── */
function calcDC(inp, S_rad, F_total) {
  const ap = inp.apparatus;
  const ref = ap.ref;
  if (!ref) return null;

  const refFilm   = State.films.find(f => f.id === ref.film_id)   || inp.film;
  const refScreen = State.screens.find(s => s.id === ref.screen_id) || inp.screen;
  const refDose   = refFilm.dose_mr * refScreen.factor;

  const hvlRef    = getHVL(ref.kv, ap.hvl_table);
  const hvlActual = getHVL(inp.kv, ap.hvl_table);

  const targetDose = calcTargetDose(inp.film, inp.screen, inp.targetD);

  const fFactor   = Math.pow(ref.focus_dist / F_total, 2);
  const kvFactor  = Math.pow(inp.kv / ref.kv, 2);
  const maFactor  = inp.ma / ref.ma;
  const attFactor = Math.pow(2,
    ref.thickness_mm / hvlRef - S_rad / hvlActual);

  let t = targetDose * ref.time_sec
        / (refDose * fFactor * kvFactor * maFactor * attFactor);

  // Поправки
  const tempFactor = inp.temp < 20 ? 1 + (20 - inp.temp) * 0.03 : 1;
  const wearFactor = 1 + inp.wear / 100;
  const calib      = State.calibration[ap.id] ?? 1.0;

  t *= tempFactor * wearFactor * calib;

  // Ограничение по мощности (проверка)
  let maLimited = false, maActual = inp.ma;
  if (ap.power_max_w) {
    const maMaxP = ap.power_max_w / inp.kv;
    if (maActual > maMaxP) { maActual = maMaxP; maLimited = true; }
  }

  // Duty cycle
  const totalMin = (t * inp.count) / 60;
  const duty = ap.duty_cycle_min_per_hour || 60;
  const pauseMin = totalMin > duty ? totalMin * (60 / duty - 1) : 0;

  return {
    t, targetDose,
    doseRate: targetDose / t,
    calib, tempFactor, wearFactor,
    maLimited, maActual,
    hvlRef, hvlActual,
    totalMin, pauseMin, duty
  };
}

/* ──────────────────────────────────────────────────────────────
   РАСЧЁТ ВРЕМЕНИ: PULSE
   ────────────────────────────────────────────────────────────── */
function calcPulse(inp, S_rad, F_total) {
  const ap = inp.apparatus;
  const hvl = ap.hvl_steel_mm || 15;

  const targetDose = calcTargetDose(inp.film, inp.screen, inp.targetD);

  const doseRate500 = ap.pasp_dose_mr / ap.pasp_time_sec;
  const distFactor  = Math.pow(ap.pasp_dist_mm / F_total, 2);
  const attFactor   = Math.pow(2, -S_rad / hvl);
  const doseRateAtFilm = doseRate500 * distFactor * attFactor;

  let t = targetDose / doseRateAtFilm;

  // Нелинейность при экспозиции > 3 мин
  let nonlinearity = 1.0;
  if (t > 180) {
    nonlinearity = 1 + Math.min(0.40, (t - 180) / 60 * 0.05);
    t *= nonlinearity;
  }

  // Поправки
  const tempFactor = inp.temp < 20 ? 1 + (20 - inp.temp) * 0.03 : 1;
  const wearFactor = 1 + inp.wear / 100;
  const calib      = State.calibration[ap.id] ?? 1.0;

  t *= tempFactor * wearFactor * calib;

  const pps = ap.pulses_per_sec || 3;
  const pulses = Math.ceil(t * pps);

  // Duty cycle
  const totalMin = (t * inp.count) / 60;
  const duty = ap.duty_cycle_min_per_hour || 30;
  const pauseMin = totalMin > duty ? totalMin * (60 / duty - 1) : 0;

  return {
    t, targetDose,
    doseRate: targetDose / t,
    calib, tempFactor, wearFactor, nonlinearity,
    hvlActual: hvl,
    pulses, pps,
    totalMin, pauseMin, duty
  };
}

/* ──────────────────────────────────────────────────────────────
   ОБНОВЛЕНИЕ ПОЛЕЙ ПО СХЕМЕ (показ/скрытие)
   ────────────────────────────────────────────────────────────── */
function updateSchemeFields() {
  const scheme = $('#scheme-select').value;

  const showD       = (scheme === 'pipe_two_close' ||
                       scheme === 'pipe_two_f' ||
                       scheme === 'pipe_pano_inside');
  const showEllipse = showD;
  const showS2      = (scheme === 'unequal_s');

  const fieldD = $('#field-diameter');
  const fieldE = $('#field-ellipse');
  const fieldS2 = $('#field-s2');

  if (fieldD) fieldD.classList.toggle('hidden', !showD);
  if (fieldE) fieldE.classList.toggle('hidden', !showEllipse);
  if (fieldS2) fieldS2.classList.toggle('hidden', !showS2);
}

/* ──────────────────────────────────────────────────────────────
   ГЛАВНЫЙ РАСЧЁТ
   ────────────────────────────────────────────────────────────── */
function calculate() {
  const ap = State.apparats.find(a => a.id === $('#apparatus-select').value);
  const film = State.films.find(f => f.id === $('#film-select').value);
  const screen = State.screens.find(s => s.id === $('#screen-select').value);

  if (!ap || !film || !screen) return;

  const inp = {
    apparatus: ap,
    film, screen,
    scheme: $('#scheme-select').value,
    S: num('obj-s', 0),
    reinforcement: num('obj-reinf', 0),
    D: num('obj-d', 0),
    S2: num('obj-s2', 0),
    ellipseAngle: parseInt($('#ellipse-angle').value),
    kv: num('kv-slider', 0),
    ma: num('ma-slider', 0),
    F_input: num('focus-dist', 0),
    targetD: num('density-slider', BASE_DENSITY),
    temp: num('temp-dev', 20),
    wear: num('wear-slider', 0),
    count: Math.max(1, parseInt($('#count-shots').value) || 1),
    gost: $('#gost-select').value,
    sensClass: parseInt($('#sens-class').value)
  };

  // Корректировка класса по ГОСТ
  if (inp.gost === 'gost-31385-2023') inp.sensClass = 2;
  if (inp.gost === 'gost-32569-2013') {
    inp.sensClass = $('#pipe-category').value === '1-2' ? 2 : 3;
  }

  // S_рад, F_total
  const S_rad = computeSRad(inp.scheme, inp.S, inp.reinforcement, inp.S2, inp.ellipseAngle);
  const F_total = computeFTotal(inp.scheme, inp.F_input, inp.D, inp.S, ap.focus_offset_mm || 0);

  // ── Обновление DOM-readouts S_рад и F итог ──
  const roSrad = $('#ro-srad');
  if (roSrad) roSrad.textContent = fmt(S_rad, 1);

  const roFval = $('#ro-f-val');
  if (roFval) roFval.textContent = fmt(F_total, 0);

  // Geometry
  const ug_max = UG_MAX[inp.sensClass] || 0.4;
  const geometry = computeGeometry(F_total, S_rad, ap.focus_mm, ug_max);

  // Эталон
  const iqi = findWire(S_rad, inp.sensClass);

  // Время
  let r;
  if (ap.type === 'pulse') r = calcPulse(inp, S_rad, F_total);
  else r = calcDC(inp, S_rad, F_total);

  if (!r) {
    toast('Нет опорной точки для аппарата', 'error');
    return;
  }

  // Warnings
  const warnings = [];
  if (geometry.ug_actual > ug_max) {
    warnings.push({
      type: 'danger',
      text: `U_g = ${fmt(geometry.ug_actual, 3)} мм > ${ug_max} мм (класс ${inp.sensClass}). ` +
            `Увеличьте F до ≥ ${fmt(geometry.F_min, 0)} мм (сейчас F итог = ${fmt(F_total, 0)} мм).`
    });
  }
  if (r.maLimited) {
    warnings.push({
      type: 'warn',
      text: `Ток ограничен по мощности: ${fmt(r.maActual, 2)} мА (было ${fmt(inp.ma, 2)}). ` +
            `Увеличьте время или снизьте кВ.`
    });
  }
  if (r.nonlinearity && r.nonlinearity > 1.001) {
    warnings.push({
      type: 'warn',
      text: `Экспозиция > 3 мин — учтено падение энергии импульсов (×${fmt(r.nonlinearity, 3)}).`
    });
  }
  if (r.pauseMin > 0.5) {
    warnings.push({
      type: 'warn',
      text: `Duty cycle ${r.duty} мин/час: серия ~${fmt(r.totalMin, 1)} мин. ` +
            `Требуется пауза ≥ ${fmt(r.pauseMin, 1)} мин на охлаждение.`
    });
  }
  if (inp.gost === 'gost-31385-2023') {
    warnings.push({
      type: 'info',
      text: 'ГОСТ 31385-2023: D ≥ 1.8, 2 класс, перекрытие снимков ≥ 30 мм.'
    });
  }
  if (inp.gost === 'gost-32569-2013' && inp.D > 0) {
    if (inp.D <= 114 && inp.scheme !== 'pipe_two_close') {
      warnings.push({
        type: 'info',
        text: `Dн = ${inp.D} мм ≤ 114 мм — рекомендуется «через 2 стенки на эллипс» (2 снимка под 90°).`
      });
    }
  }

  // ── Проверка пересвета околошовной зоны (основной металл) ──
  if (inp.reinforcement > 0) {
    const hvlBase = (ap.type === 'pulse')
      ? (ap.hvl_steel_mm || 15)
      : getHVL(inp.kv, ap.hvl_table);
    const D_base = inp.targetD
      + inp.film.gamma * Math.log10(Math.pow(2, inp.reinforcement / hvlBase));
    if (D_base > BASE_OVEREXPOSE_THRESHOLD) {
      warnings.push({
        type: 'warn',
        text: `Внимание: околошовная зона (основной металл) может пересветиться ` +
              `до D ≈ ${fmt(D_base, 2)} при пробитии усиления шва ` +
              `(усиление ${fmt(inp.reinforcement, 1)} мм, HVL ${fmt(hvlBase, 1)} мм).`
      });
    }
  }

  // ── Разнотолщинный стык: проверка плотности на кромках ──
  if (inp.scheme === 'unequal_s' && inp.S2 > 0) {
    const S_thin = Math.min(inp.S, inp.S2);
    const S_thick = Math.max(inp.S, inp.S2);
    const hvl = getHVL(inp.kv, ap.hvl_table) || ap.hvl_steel_mm || 3.0;
    const attenRatio = Math.pow(2, (S_thick - S_thin) / hvl);
    const D_thin = inp.targetD + inp.film.gamma * Math.log10(attenRatio);
    if (D_thin > 4.0 || D_thin < 1.5) {
      warnings.push({
        type: 'warn',
        text: `Разнотолщинный стык: на тонкой кромке D ≈ ${fmt(D_thin, 2)} ` +
              `(выходит за 1.5–4.0). Требуется компенсация или отдельные снимки.`
      });
    }
  }

  // ── Проверка совместимости экрана с классом чувствительности ──
  // Логика: min_class — минимально допустимый (самый строгий) класс.
  // pb: min_class=1 → разрешён для 1, 2, 3 (все).
  // rcf/upv/smp/none: min_class=3 → разрешён только для 3.
  // Условие срабатывает, когда выбранный класс СТРОЖЕ допустимого.
  if (screen.min_class && inp.sensClass < screen.min_class) {
    warnings.push({
      type: 'warn',
      text: `Экран «${screen.name}» применим для класса ${screen.min_class} ` +
            `или грубее. Для класса ${inp.sensClass} (строже) выберите ` +
            `свинцовые экраны (Pb).`
    });
  }

  const result = {
    ...r, inp, S_rad, F_total, geometry, iqi, ug_max, warnings
  };

  State.lastResult = result;
  updateHeader(result);
  renderResult(result);
}

/* ──────────────────────────────────────────────────────────────
   ЛИПКАЯ ПАНЕЛЬ
   ────────────────────────────────────────────────────────────── */
function updateHeader(r) {
  const t = r.t;

  // Пульт RayCraft (мин, шаг 0.1 = 6 сек)
  const rc_sec = Math.round(t / 6) * 6;
  const rc_min = rc_sec / 60;
  $('#hdr-rc-time').textContent = rc_min.toFixed(1) + ' мин';
  $('#hdr-rc-sub').textContent = `Таймер: ${rc_sec} с (шаг 6 с)`;

  // РПД/Арина (точно)
  if (t < 60) {
    $('#hdr-rpd-time').textContent = t.toFixed(1) + ' с';
  } else {
    const m = Math.floor(t / 60);
    const s = Math.round(t - m * 60);
    $('#hdr-rpd-time').textContent = `${m}:${String(s).padStart(2, '0')}`;
  }
  $('#hdr-rpd-dose').textContent = `ИД-02: ~ ${Math.round(r.targetDose)} мР`;

  // Summary
  $('#sum-s').textContent    = fmt(r.S_rad, 1) + ' мм';
  $('#sum-f').textContent    = fmt(r.F_total, 0) + ' мм';
  $('#sum-fmin').textContent = fmt(r.geometry.F_min, 0) + ' мм';
  $('#sum-iqi').textContent  = fmt(r.iqi, 2);
  $('#sum-coeff').textContent = '×' + fmt(r.calib, 2);
}

/* ──────────────────────────────────────────────────────────────
   РЕНДЕР РЕЗУЛЬТАТА
   ────────────────────────────────────────────────────────────── */
function renderResult(r) {
  const rc_sec = Math.round(r.t / 6) * 6;
  $('#res-time-exact').textContent = fmtTime(r.t);
  $('#res-time-rc').textContent    = `${(rc_sec / 60).toFixed(1)} мин (${rc_sec} с)`;
  $('#res-pulses').textContent     = r.pulses !== undefined
    ? `${r.pulses} имп. (${r.pps} имп/с)` : '— (не импульсный)';
  $('#res-dose').textContent       = `~ ${Math.round(r.targetDose)} мР`;
  $('#res-iqi').textContent        = `${fmt(r.iqi, 2)} мм`;
  $('#res-fmin').textContent       = `${fmt(r.geometry.F_min, 0)} мм`;
  $('#res-ug').textContent         = `${fmt(r.geometry.ug_actual, 3)} мм`;
  $('#res-pause').textContent      = r.pauseMin > 0.5
    ? `≥ ${fmt(r.pauseMin, 1)} мин` : 'не требуется';

  const wEl = $('#res-warnings');
  wEl.innerHTML = '';
  r.warnings.forEach(w => {
    const div = document.createElement('div');
    div.className = 'warning ' + (w.type === 'info' ? 'info' : w.type === 'warn' ? 'warn' : '');
    div.textContent = w.text;
    wEl.appendChild(div);
  });
}

/* ──────────────────────────────────────────────────────────────
   ОБНОВЛЕНИЕ UI АППАРАТА
   ────────────────────────────────────────────────────────────── */
function updateApparatusUI() {
  const ap = State.apparats.find(a => a.id === $('#apparatus-select').value);
  if (!ap) return;

  const typeTag = {
    dc: '<span class="tag tag-dc">DC</span>',
    pulse: '<span class="tag tag-pulse">Импульсный</span>',
    ac_halfwave: '<span class="tag tag-ac">AC</span>'
  }[ap.type] || '';

  const info = $('#apparatus-info');
  info.innerHTML = `
    ${typeTag}<b>${ap.name}</b><br>
    U: ${ap.kv_min}–${ap.kv_max} кВ · фокус ${ap.focus_mm} мм · вылет ${ap.focus_offset_mm} мм
    ${ap.power_max_w ? ` · P<sub>max</sub> ${ap.power_max_w} Вт` : ''}
    ${ap.ma_max ? ` · I<sub>max</sub> ${ap.ma_max} мА` : ''}
    ${ap.pasp_dose_mr ? ` · ${ap.pasp_dose_mr} мР/${ap.pasp_time_sec}с@${ap.pasp_dist_mm}мм` : ''}
    ${ap.duty_cycle_min_per_hour ? ` · режим ${ap.duty_cycle_min_per_hour} мин/ч` : ''}
    ${ap.notes ? `<br><span class="muted">${ap.notes}</span>` : ''}
  `;

  // Слайдер кВ
  const kvS = $('#kv-slider');
  kvS.min = ap.kv_min; kvS.max = ap.kv_max;
  let kv = parseFloat(kvS.value);
  if (kv < ap.kv_min) kv = ap.kv_min;
  if (kv > ap.kv_max) kv = ap.kv_max;
  kvS.value = kv;
  $('#kv-limits').textContent = `(${ap.kv_min}–${ap.kv_max} кВ)`;
  $('#kv-value').textContent = kv + ' кВ';

  // Слайдер мА
  const maField = $('#field-ma');
  if (ap.type === 'pulse') {
    maField.classList.add('hidden');
  } else {
    maField.classList.remove('hidden');
    const maS = $('#ma-slider');
    maS.min = 0.1;
    maS.max = ap.ma_max || 5;
    maS.value = Math.min(parseFloat(maS.value), ap.ma_max || 5);
    updateMaUI();
  }

  // F поле
  updateAutoF();
}

function updateMaUI() {
  const ap = State.apparats.find(a => a.id === $('#apparatus-select').value);
  const kv = parseFloat($('#kv-slider').value);
  const maS = $('#ma-slider');
  let ma = parseFloat(maS.value);
  let limits = `(≤ ${ap?.ma_max || 5} мА)`;
  let hintText = '';

  if (ap?.power_max_w) {
    const maMaxP = ap.power_max_w / kv;
    limits = `(≤ ${maMaxP.toFixed(2)} мА по P=${ap.power_max_w} Вт)`;
    if (ma > maMaxP) {
      ma = maMaxP;
      maS.value = ma.toFixed(2);
      hintText = `⚠ Ограничено по мощности: I ≤ ${ap.power_max_w}/${kv} = ${maMaxP.toFixed(2)} мА`;
    }
  }

  $('#ma-limits').textContent = limits;
  $('#ma-value').textContent = ma.toFixed(2) + ' мА';
  $('#ma-power-hint').textContent = hintText;
}

function updateAutoF() {
  const scheme = $('#scheme-select').value;
  const ap = State.apparats.find(a => a.id === $('#apparatus-select').value);
  if (!ap) return;

  const fInput = $('#focus-dist');
  const hint = $('#focus-hint');
  const offset = ap.focus_offset_mm || 0;
  const D = num('obj-d', 0);
  const S = num('obj-s', 0);

  if (scheme === 'pipe_two_close') {
    const fAuto = D + offset;
    fInput.value = Math.round(fAuto);
    fInput.disabled = true;
    hint.textContent = `(авто: D + вылет = ${D} + ${offset})`;
  } else if (scheme === 'pipe_pano_inside') {
    const fAuto = Math.max(30, D / 2 - S);
    fInput.value = Math.round(fAuto);
    fInput.disabled = true;
    hint.textContent = `(авто: D/2 − S = ${(D / 2).toFixed(1)} − ${S})`;
  } else {
    fInput.disabled = false;
    hint.textContent = '(ручной ввод; вылет ' + offset + ' мм добавляется автоматически)';
  }
}

/* ──────────────────────────────────────────────────────────────
   ОБНОВЛЕНИЕ ГОСТ / КЛАССА
   ────────────────────────────────────────────────────────────── */
function updateGostUI() {
  const gostId = $('#gost-select').value;
  const pipeCat = $('#field-pipe-cat');
  const sensCls = $('#sens-class');

  if (gostId === 'gost-31385-2023') {
    pipeCat.style.display = 'none';
    sensCls.value = '2';
    sensCls.disabled = true;
    $('#scheme-select').value = 'one_wall';
    updateAutoF();
    updateSchemeFields();
  } else if (gostId === 'gost-32569-2013') {
    pipeCat.style.display = '';
    sensCls.disabled = true;
    $('#scheme-select').value = 'pipe_two_close';
    updateAutoF();
    updateSchemeFields();
  } else {
    pipeCat.style.display = 'none';
    sensCls.disabled = false;
  }
}

/* ──────────────────────────────────────────────────────────────
   ПРЕСЕТЫ
   ────────────────────────────────────────────────────────────── */
function applyPreset(s, d) {
  $('#obj-s').value = s;
  if (d > 0) {
    $('#obj-d').value = d;
    const gost = $('#gost-select').value;
    if (gost === 'gost-32569-2013') {
      $('#scheme-select').value = 'pipe_two_close';
    } else if ($('#scheme-select').value === 'one_wall') {
      $('#scheme-select').value = 'pipe_two_close';
    }
  } else {
    // РВС
    $('#scheme-select').value = 'one_wall';
    $('#obj-d').value = 0;
  }
  updateSchemeFields();
  updateAutoF();
  calculate();
}

/* ──────────────────────────────────────────────────────────────
   ВКЛАДКА 2: РАСКЛАДКА ПЛЁНКИ
   ────────────────────────────────────────────────────────────── */
function calcLayout() {
  const L = num('film-length', 300);
  const O = num('film-overlap', 20);
  const D = num('film-diameter', 159);

  if (L <= O || D <= 0) {
    toast('Проверьте параметры раскладки', 'error');
    return;
  }

  const circ = Math.PI * D;
  const n = Math.max(1, Math.ceil((circ - O) / (L - O)));
  const totalCovered = (n - 1) * (L - O) + L;
  const fullCoverage = totalCovered >= circ - 0.01;

  const positions = [];
  for (let i = 0; i < n; i++) {
    const start = i * (L - O);
    const end = start + L;
    positions.push({ i: i + 1, start, end });
  }

  // ── Проверка угла раскрытия пучка ──
  // Для панорамного аппарата (panoramic=true) или угла ≥ 180°
  // ограничение по ширине пучка НЕ применяется — пучок круговой.
  const ap = State.apparats.find(a => a.id === $('#apparatus-select').value);
  let angleWarning = '';

  if (ap && typeof ap.beam_angle_deg === 'number' && !ap.panoramic && ap.beam_angle_deg < 180) {
    const F = num('focus-dist', 600) + (ap.focus_offset_mm || 0);
    const maxL = 2 * F * Math.tan(ap.beam_angle_deg * Math.PI / 360);
    if (L > maxL) {
      angleWarning =
        `⚠ Длина плёнки ${L} мм > макс. ${maxL.toFixed(0)} мм по углу пучка ` +
        `${ap.beam_angle_deg}° на F=${F.toFixed(0)} мм. Края плёнки могут остаться белыми. ` +
        `Увеличьте F или уменьшите длину плёнки.`;
    }
  }
  // Для панорамного (panoramic=true, beam_angle_deg=360) — ограничений по ширине нет.

  // Рендер
  const out = $('#layout-result');
  let html = `
    <div class="layout-summary">
      <div class="result-item">
        <div class="result-label">Длина окружности</div>
        <div class="result-value">${circ.toFixed(1)} мм</div>
      </div>
      <div class="result-item">
        <div class="result-label">Количество снимков</div>
        <div class="result-value">${n}</div>
      </div>
      <div class="result-item">
        <div class="result-label">Покрытие</div>
        <div class="result-value">${totalCovered.toFixed(0)} мм</div>
      </div>
      <div class="result-item">
        <div class="result-label">Запас</div>
        <div class="result-value">${(totalCovered - circ).toFixed(0)} мм</div>
      </div>
    </div>
  `;

  if (!fullCoverage) {
    html += `<div class="warning">Покрытие недостаточно — увеличьте длину плёнки или количество снимков.</div>`;
  }
  if (angleWarning) {
    html += `<div class="warning warn">${angleWarning}</div>`;
  }

  html += `
    <table class="layout-table">
      <thead>
        <tr>
          <th>№</th>
          <th>Начало, мм</th>
          <th>Конец, мм</th>
        </tr>
      </thead>
      <tbody>
  `;
  positions.forEach(p => {
    html += `<tr><td>${p.i}</td><td class="val">${p.start.toFixed(0)}</td><td class="val">${p.end.toFixed(0)}</td></tr>`;
  });
  html += `</tbody></table>`;

  out.innerHTML = html;
  $('#layout-result-card').classList.remove('hidden');
}

/* ──────────────────────────────────────────────────────────────
   ВКЛАДКА 3: ДОЗИМЕТР ИД-02
   ────────────────────────────────────────────────────────────── */
function calcDos() {
  const apId = $('#dos-apparatus').value;
  const ap = State.apparats.find(a => a.id === apId);
  const film = State.films.find(f => f.id === $('#dos-film').value);
  const screen = State.screens.find(s => s.id === $('#dos-screen').value);
  if (!ap || !film || !screen) return;

  const scheme = $('#dos-scheme').value;
  const S = num('dos-s', 0);
  const kv = num('dos-kv', 0);
  const ma = num('dos-ma', 0);
  const F_in = num('dos-f', 0);
  const tUsed = num('dos-time', 0);
  const D_target = num('dos-density', BASE_DENSITY);
  const reading = num('dos-reading', 0);

  if (!reading || !tUsed) {
    toast('Введите показание и время', 'error');
    return;
  }

  // Модель
  const S_rad = computeSRad(scheme, S, 0, 0, 0);
  const F_total = computeFTotal(scheme, F_in, 0, S, ap.focus_offset_mm || 0);

  const fakeInp = {
    apparatus: ap, film, screen,
    scheme, S, reinforcement: 0, D: 0, S2: 0, ellipseAngle: 0,
    kv, ma, F_input: F_in,
    targetD: D_target,
    temp: 20, wear: 0, count: 1,
    gost: 'gost-7512-82', sensClass: 2
  };

  // Временно отключаем калибровку для «чистой» модели
  const saved = State.calibration[apId];
  State.calibration[apId] = 1.0;

  let r;
  if (ap.type === 'pulse') r = calcPulse(fakeInp, S_rad, F_total);
  else r = calcDC(fakeInp, S_rad, F_total);

  if (saved !== undefined) State.calibration[apId] = saved;
  else delete State.calibration[apId];

  if (!r) { toast('Ошибка модели', 'error'); return; }

  // Модель предсказывает targetDose при времени t_model
  // Пользователь использовал tUsed и получил reading
  const modelRate = r.targetDose / r.t;
  const actualRate = reading / tUsed;
  const coeff = modelRate / actualRate;

  $('#dos-coeff-result').textContent = `× ${coeff.toFixed(3)}`;
  $('#dos-message').innerHTML =
    `Модель: <b>${fmt(r.t, 1)} с</b> для ${Math.round(r.targetDose)} мР.<br>` +
    `Модель-ставка: <b>${modelRate.toFixed(2)} мР/с</b>.<br>` +
    `Реальная ставка: <b>${actualRate.toFixed(2)} мР/с</b>.<br>` +
    `Коэффициент (множитель времени): <b>× ${coeff.toFixed(3)}</b>.<br>` +
    `<span class="muted">После применения будущие расчёты для этого аппарата будут умножаться на этот коэффициент.</span>`;

  $('#btn-dos-apply').disabled = false;
  $('#btn-dos-apply').dataset.coeff = coeff.toFixed(4);
  $('#btn-dos-apply').dataset.apId = apId;
}

function applyDos() {
  const btn = $('#btn-dos-apply');
  const coeff = parseFloat(btn.dataset.coeff);
  const apId = btn.dataset.apId;
  if (!isFinite(coeff) || !apId) {
    toast('Сначала рассчитайте коэффициент', 'error');
    return;
  }
  State.calibration[apId] = coeff;
  lsSet(LS_CALIB, State.calibration);
  toast(`Применено × ${coeff.toFixed(3)}`, 'success');
  calculate();
}

/* ──────────────────────────────────────────────────────────────
   ВКЛАДКА 4: КАЛИБРОВКА ПО ПЛОТНОСТИ
   ────────────────────────────────────────────────────────────── */
function calcDensityAdjust() {
  const t1 = num('cal-time', 0);
  const d1 = num('cal-d1', 0);
  const d2 = num('cal-d2', 0);
  const film = State.films.find(f => f.id === $('#cal-film').value);
  if (!film || t1 <= 0) { toast('Заполните поля', 'error'); return; }

  const gamma = film.gamma;
  const t2 = t1 * Math.pow(10, (d2 - d1) / gamma);

  $('#cal-density-result').textContent = `${t2.toFixed(1)} с (${fmtTime(t2)})`;
}

/* ──────────────────────────────────────────────────────────────
   ВКЛАДКА 4: СТЫКИ
   ────────────────────────────────────────────────────────────── */
function renderJoints() {
  const list = $('#joints-list');
  list.innerHTML = '';

  if (!State.joints.length) return;

  State.joints.forEach((j, idx) => {
    const el = document.createElement('div');
    el.className = 'joint-item';
    el.innerHTML = `
      <div style="flex:1;min-width:0;">
        <div class="joint-name">${escapeHtml(j.name)}</div>
        <div class="joint-meta">S=${j.params.S}, D=${j.params.D}, ${j.params.scheme}</div>
      </div>
      <div class="joint-actions">
        <button type="button" data-load="${idx}">Загрузить</button>
        <button type="button" class="danger" data-del="${idx}">✕</button>
      </div>
    `;
    list.appendChild(el);
  });

  list.querySelectorAll('[data-load]').forEach(btn => {
    btn.addEventListener('click', () => loadJoint(parseInt(btn.dataset.load)));
  });
  list.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => deleteJoint(parseInt(btn.dataset.del)));
  });
}

function saveJoint() {
  const name = $('#joint-name').value.trim();
  if (!name) { toast('Введите имя стыка', 'error'); return; }

  const params = {
    S: num('obj-s', 0),
    reinforcement: num('obj-reinf', 0),
    D: num('obj-d', 0),
    S2: num('obj-s2', 0),
    ellipseAngle: parseInt($('#ellipse-angle').value),
    scheme: $('#scheme-select').value,
    gost: $('#gost-select').value,
    sensClass: parseInt($('#sens-class').value),
    filmId: $('#film-select').value,
    screenId: $('#screen-select').value,
    apparatusId: $('#apparatus-select').value
  };

  State.joints.push({ id: Date.now(), name, params });
  lsSet(LS_JOINTS, State.joints);
  $('#joint-name').value = '';
  renderJoints();
  toast(`Стык «${name}» сохранён`, 'success');
}

function loadJoint(idx) {
  const j = State.joints[idx];
  if (!j) return;
  const p = j.params;
  $('#obj-s').value = p.S;
  $('#obj-reinf').value = p.reinforcement;
  $('#obj-d').value = p.D;
  $('#obj-s2').value = p.S2;
  $('#ellipse-angle').value = p.ellipseAngle;
  $('#scheme-select').value = p.scheme;
  $('#gost-select').value = p.gost;
  $('#sens-class').value = p.sensClass;
  if (p.filmId) $('#film-select').value = p.filmId;
  if (p.screenId) $('#screen-select').value = p.screenId;
  if (p.apparatusId) $('#apparatus-select').value = p.apparatusId;

  updateGostUI();
  updateSchemeFields();
  updateApparatusUI();
  calculate();
  switchTab('calc');
  toast(`Загружен: ${j.name}`, 'success');
}

function deleteJoint(idx) {
  State.joints.splice(idx, 1);
  lsSet(LS_JOINTS, State.joints);
  renderJoints();
}

/* ──────────────────────────────────────────────────────────────
   ЭКСПОРТ / ИМПОРТ
   ────────────────────────────────────────────────────────────── */
function exportAll() {
  const bundle = {
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    customApparatus: lsGet(LS_APPARATS_CUSTOM, []),
    calibration: State.calibration,
    joints: State.joints
  };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rk2-backup-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast('Бэкап скачан', 'success');
}

function importAll(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.customApparatus) lsSet(LS_APPARATS_CUSTOM, data.customApparatus);
      if (data.calibration)     lsSet(LS_CALIB, data.calibration);
      if (data.joints)          lsSet(LS_JOINTS, data.joints);

      State.calibration = data.calibration || {};
      State.joints = data.joints || [];

      const custom = lsGet(LS_APPARATS_CUSTOM, []);
      custom.forEach(a => {
        const idx = State.apparats.findIndex(x => x.id === a.id);
        if (idx >= 0) State.apparats[idx] = a;
        else State.apparats.push(a);
      });

      populateApparatus('apparatus-select');
      populateApparatus('dos-apparatus');
      renderJoints();
      renderApparatusList();
      calculate();
      toast('Импорт успешен', 'success');
    } catch (err) {
      toast('Ошибка импорта: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
}

/* ──────────────────────────────────────────────────────────────
   СПРАВОЧНИК: список аппаратов
   ────────────────────────────────────────────────────────────── */
function renderApparatusList() {
  const list = $('#apparatus-list');
  if (!list) return;
  list.innerHTML = '';
  const custom = lsGet(LS_APPARATS_CUSTOM, []);
  State.apparats.forEach(a => {
    const isCustom = custom.some(c => c.id === a.id);
    const el = document.createElement('div');
    el.className = 'apparatus-item' + (isCustom ? ' custom' : '');
    const typeLabel = { dc: 'DC', pulse: 'Импульсный', ac_halfwave: 'AC' }[a.type] || a.type;
    el.innerHTML = `
      <b>${escapeHtml(a.name)}${isCustom ? ' ★' : ''}</b>
      <div class="meta">${typeLabel} · ${a.kv_min}–${a.kv_max} кВ · фокус ${a.focus_mm} мм · вылет ${a.focus_offset_mm} мм</div>
    `;
    list.appendChild(el);
  });
}

/* ──────────────────────────────────────────────────────────────
   СПРАВОЧНИК: ГОСТ 7512 таблица
   ────────────────────────────────────────────────────────────── */
function renderGost7512() {
  const el = $('#gost-7512-table');
  if (!el) return;
  let html = `<table class="gost-table">
    <thead>
      <tr>
        <th>H, мм</th>
        <th>1 класс</th>
        <th>2 класс</th>
        <th>3 класс</th>
      </tr>
    </thead><tbody>`;
  GOST_7512.forEach(r => {
    html += `<tr>
      <td>${r.h_lo}–${r.h_hi}</td>
      <td>${r.c1.toFixed(2)}</td>
      <td>${r.c2.toFixed(2)}</td>
      <td>${r.c3.toFixed(2)}</td>
    </tr>`;
  });
  html += '</tbody></table>';
  el.innerHTML = html;
}

/* ──────────────────────────────────────────────────────────────
   СПРАВОЧНИК: ГОСТ 23055 таблица
   ────────────────────────────────────────────────────────────── */
function renderGost23055() {
  const H = num('ref-h', 10);
  const row = GOST_23055.find(r => H >= r.h_lo && H < r.h_hi)
           || GOST_23055[GOST_23055.length - 1];

  const el = $('#gost-23055-table');
  if (!el) return;
  let html = `<table class="gost-table">
    <thead>
      <tr>
        <th>Класс</th>
        <th>Поры, мм</th>
        <th>Шлаки, мм</th>
        <th>Сум. длина / 100 мм</th>
      </tr>
    </thead><tbody>`;
  for (let k = 1; k <= 7; k++) {
    const c = row.c[String(k)];
    if (!c) continue;
    html += `<tr>
      <td>${k}</td>
      <td>${c.p.toFixed(1)}</td>
      <td>${c.s.toFixed(1)}</td>
      <td>${c.t}</td>
    </tr>`;
  }
  html += '</tbody></table>';
  el.innerHTML = html;
}

/* ──────────────────────────────────────────────────────────────
   ДОБАВЛЕНИЕ СВОЕГО АППАРАТА
   ────────────────────────────────────────────────────────────── */
function openAddApparatus() {
  $('#new-name').value = '';
  $('#new-type').value = 'dc';
  $('#new-kv-min').value = 150;
  $('#new-kv-max').value = 300;
  $('#new-ma-max').value = 3;
  $('#new-power').value = 900;
  $('#new-focus').value = 2.5;
  $('#new-offset').value = 70;
  $('#new-ref-json').value = '';
  $('#new-notes').value = '';
  $('#modal-add-apparatus').classList.remove('hidden');
}

function saveApparatus() {
  const name = $('#new-name').value.trim();
  if (!name) { toast('Введите название', 'error'); return; }

  const type = $('#new-type').value;
  const kv_min = num('new-kv-min', 100);
  const kv_max = num('new-kv-max', 300);
  const ma_max = num('new-ma-max', 3);
  const power = num('new-power', 900);
  const focus = num('new-focus', 2.5);
  const offset = num('new-offset', 70);
  const notes = $('#new-notes').value.trim();

  const id = 'custom-' + Date.now().toString(36);

  const ap = {
    id, name, type,
    kv_min, kv_max,
    focus_mm: focus,
    focus_offset_mm: offset,
    beam_angle_deg: 40,
    notes: notes || 'Пользовательский'
  };

  if (type === 'dc' || type === 'ac_halfwave') {
    ap.ma_max = ma_max;
    ap.power_max_w = power;
    ap.hvl_table = [
      { kv: kv_min + 20, hvl: 1.8 },
      { kv: Math.round((kv_min + kv_max) / 2), hvl: 2.6 },
      { kv: kv_max, hvl: 3.4 }
    ];
    if (type === 'ac_halfwave') ap.efficiency_factor = 0.6;

    let ref = null;
    try {
      const refJson = $('#new-ref-json').value.trim();
      if (refJson) ref = JSON.parse(refJson);
    } catch {}
    ap.ref = ref || {
      kv: kv_max, ma: Math.min(ma_max, power / kv_max),
      focus_dist: 600, thickness_mm: 10,
      time_sec: 60, film_id: 'fuji-ix100', screen_id: 'pb'
    };
  } else {
    ap.pasp_dose_mr = 1000;
    ap.pasp_time_sec = 90;
    ap.pasp_dist_mm = 500;
    ap.hvl_steel_mm = 15;
    ap.pulses_per_sec = 3;
    ap.duty_cycle_min_per_hour = 30;
  }

  const custom = lsGet(LS_APPARATS_CUSTOM, []);
  custom.push(ap);
  lsSet(LS_APPARATS_CUSTOM, custom);

  State.apparats.push(ap);
  populateApparatus('apparatus-select');
  populateApparatus('dos-apparatus');
  renderApparatusList();
  $('#apparatus-select').value = id;
  updateApparatusUI();
  calculate();

  $('#modal-add-apparatus').classList.add('hidden');
  toast(`Аппарат «${name}» добавлен`, 'success');
}

/* ──────────────────────────────────────────────────────────────
   КОПИРОВАНИЕ РЕЗУЛЬТАТА
   ────────────────────────────────────────────────────────────── */
function copyResult() {
  const r = State.lastResult;
  if (!r) { toast('Сначала выполните расчёт', 'error'); return; }

  const rc_sec = Math.round(r.t / 6) * 6;
  const lines = [
    '════ РК КАЛЬКУЛЯТОР 2.1 ════',
    `Стандарт: ${r.inp.gost}`,
    `Класс: ${r.inp.sensClass}`,
    `Схема: ${r.inp.scheme}`,
    `S_рад = ${fmt(r.S_rad, 1)} мм · F итог = ${fmt(r.F_total, 0)} мм`,
    `Аппарат: ${r.inp.apparatus.name}`,
    `Режим: U = ${fmt(r.inp.kv, 0)} кВ${r.inp.apparatus.type !== 'pulse' ? ', I = ' + fmt(r.inp.ma, 2) + ' мА' : ''}`,
    `Плёнка: ${r.inp.film.name}, экран: ${r.inp.screen.name}, D = ${fmt(r.inp.targetD, 2)}`,
    `Эталон: ${fmt(r.iqi, 2)} мм`,
    `U_g факт = ${fmt(r.geometry.ug_actual, 3)} мм (норма ≤ ${r.ug_max})`,
    `f_min = ${fmt(r.geometry.F_min, 0)} мм`,
    `─────────────────`,
    `ВРЕМЯ: ${fmtTime(r.t)} (RayCraft: ${(rc_sec / 60).toFixed(1)} мин / ${rc_sec} с)`,
    r.pulses !== undefined ? `Импульсов: ${r.pulses}` : '',
    `Доза ИД-02: ~ ${Math.round(r.targetDose)} мР`,
    r.pauseMin > 0.5 ? `Пауза: ≥ ${fmt(r.pauseMin, 1)} мин` : '',
    `Коэффициент: × ${fmt(r.calib, 3)}`,
    '════════════════════════════'
  ].filter(Boolean).join('\n');

  navigator.clipboard.writeText(lines)
    .then(() => toast('Скопировано', 'success'))
    .catch(() => {
      const ta = document.createElement('textarea');
      ta.value = lines;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('Скопировано', 'success'); }
      catch { toast('Ошибка', 'error'); }
      document.body.removeChild(ta);
    });
}

/* ──────────────────────────────────────────────────────────────
   ВКЛАДКИ
   ────────────────────────────────────────────────────────────── */
function switchTab(name) {
  $$('.tab').forEach(t => {
    const active = t.dataset.tab === name;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  $$('.tab-panel').forEach(p => {
    p.classList.toggle('active', p.dataset.panel === name);
  });
}

/* ──────────────────────────────────────────────────────────────
   ИНИЦИАЛИЗАЦИЯ
   ────────────────────────────────────────────────────────────── */
async function init() {
  await loadData();

  // Заполняем селекты
  populateApparatus('apparatus-select');
  populateApparatus('dos-apparatus');
  populateFilms('film-select');
  populateFilms('dos-film');
  populateFilms('cal-film');
  populateScreens('screen-select');
  populateScreens('dos-screen');

  // Справочники
  renderApparatusList();
  renderGost7512();
  renderGost23055();
  renderJoints();

  // Начальный аппарат — RayCraft CD-300
  const cd300 = State.apparats.find(a => a.id === 'raycraft-cd-300');
  if (cd300) {
    $('#apparatus-select').value = cd300.id;
    if (cd300.kv_max) {
      $('#kv-slider').value = cd300.kv_max;
    }
  }

  updateGostUI();
  updateSchemeFields();
  updateApparatusUI();
  calculate();

  // ─── Вкладки ───
  $$('.tab').forEach(t => {
    t.addEventListener('click', () => switchTab(t.dataset.tab));
  });

  // ─── События расчёта (live) ───
  ['obj-s', 'obj-reinf', 'obj-s2', 'ellipse-angle'].forEach(id => {
    $('#' + id)?.addEventListener('input', () => calculate());
  });

  // Диаметр — отдельный обработчик (автовыбор схемы для труб)
  $('#obj-d')?.addEventListener('input', () => {
    if ($('#gost-select').value === 'gost-32569-2013') {
      const D = num('obj-d', 0);
      if (D > 114) $('#scheme-select').value = 'pipe_two_f';
      else if (D > 0) $('#scheme-select').value = 'pipe_two_close';
      updateSchemeFields();
      updateAutoF();
    }
    calculate();
  });

  $('#scheme-select').addEventListener('change', () => {
    updateSchemeFields();
    updateAutoF();
    calculate();
  });

  $('#kv-slider').addEventListener('input', () => {
    $('#kv-value').textContent = $('#kv-slider').value + ' кВ';
    updateMaUI();
    calculate();
  });

  $('#ma-slider').addEventListener('input', () => {
    updateMaUI();
    calculate();
  });

  $('#focus-dist').addEventListener('input', calculate);

  $('#film-select').addEventListener('change', calculate);
  $('#screen-select').addEventListener('change', calculate);

  $('#density-slider').addEventListener('input', () => {
    $('#density-value').textContent = `D = ${parseFloat($('#density-slider').value).toFixed(2)}`;
    calculate();
  });

  $('#temp-dev').addEventListener('input', calculate);
  $('#wear-slider').addEventListener('input', () => {
    $('#wear-value').textContent = $('#wear-slider').value + '%';
    calculate();
  });
  $('#count-shots').addEventListener('input', calculate);

  $('#apparatus-select').addEventListener('change', () => {
    updateApparatusUI();
    calculate();
  });

  $('#gost-select').addEventListener('change', () => {
    updateGostUI();
    calculate();
  });
  $('#sens-class').addEventListener('change', calculate);
  $('#pipe-category').addEventListener('change', () => {
    updateGostUI();
    calculate();
  });

  // Пресеты
  $$('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = parseFloat(btn.dataset.s);
      const d = parseFloat(btn.dataset.d);
      applyPreset(s, d);
    });
  });

  // Копировать
  $('#btn-copy-result').addEventListener('click', copyResult);

  // Раскладка
  $('#btn-calc-layout').addEventListener('click', calcLayout);

  // ИД-02
  $('#btn-dos-calc').addEventListener('click', calcDos);
  $('#btn-dos-apply').addEventListener('click', applyDos);

  // Калибровка
  $('#btn-cal-density').addEventListener('click', calcDensityAdjust);
  $('#btn-save-joint').addEventListener('click', saveJoint);

  // Экспорт/импорт
  $('#btn-export-all').addEventListener('click', exportAll);
  $('#btn-import-all').addEventListener('click', () => $('#file-import').click());
  $('#file-import').addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      importAll(e.target.files[0]);
      e.target.value = '';
    }
  });

  // Справочник
  $('#btn-add-apparatus').addEventListener('click', openAddApparatus);
  $('#btn-save-apparatus').addEventListener('click', saveApparatus);
  $('#btn-export-apparatus').addEventListener('click', () => {
    const custom = lsGet(LS_APPARATS_CUSTOM, []);
    if (!custom.length) { toast('Нет своих аппаратов', 'error'); return; }
    const blob = new Blob([JSON.stringify({ apparatus: custom }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `custom-apparatus-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('Экспорт готов', 'success');
  });

  $('#ref-h').addEventListener('input', renderGost23055);

  // Модалки
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-close]')) {
      $('#' + e.target.dataset.close).classList.add('hidden');
      document.body.style.overflow = '';
    }
    if (e.target.classList.contains('modal')) {
      e.target.classList.add('hidden');
      document.body.style.overflow = '';
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal').forEach(m => m.classList.add('hidden'));
      document.body.style.overflow = '';
    }
  });

  // SW
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  console.log(`[РК Калькулятор 2.1] v${APP_VERSION}`);
}

document.addEventListener('DOMContentLoaded', init);
