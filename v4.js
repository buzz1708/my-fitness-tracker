/* MY FITNESS TRACKER 4.0 — V4 module v2
   Unified dashboard, weight tracking, step logging, planned vs actual chart.
   Preserves Version 3 records in myFitV3. V4 data stored in myFitV4_* keys.
*/
(function () {
  'use strict';

  const V3_KEY = 'myFitV3';
  const PROFILE_KEY = 'myFitV4_profile';
  const WEIGHT_KEY = 'myFitV4_weightLogs';
  const STEP_KEY = 'myFitV4_stepLogs';

  const DEFAULT_PROFILE = {
    startWeight: 107.1,
    targetWeight: 75,
    startDate: '2027-01-01',
    targetDate: '2027-09-05',
    stepsTarget: 10000,
    activityBurnTarget: 300,
    height: 183,
    age: 23
  };

  function $(id) { return document.getElementById(id); }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function num(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function safeParse(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (error) {
      console.error('MFT4 parse error:', key, error);
      return fallback;
    }
  }

  function safeSave(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error('MFT4 save error:', key, error);
      alert('Could not save data on this device.');
    }
  }

  function readV3Raw() {
    const saved = safeParse(V3_KEY, {});
    const raw = saved && typeof saved === 'object' ? saved : {};
    const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};

    return {
      raw,
      foods: Array.isArray(raw.foods) ? raw.foods : [],
      workouts: Array.isArray(raw.workouts) ? raw.workouts : [],
      settings: {
        weight: num(settings.weight, 107.1),
        kcal: num(settings.kcal, 1900),
        protein: num(settings.protein, 109)
      }
    };
  }

  function syncV3Weight(weight) {
    const v3 = readV3Raw();
    const raw = v3.raw;
    raw.settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    raw.settings.weight = weight;

    try {
      localStorage.setItem(V3_KEY, JSON.stringify(raw));
    } catch (error) {
      console.error('Could not sync weight to V3:', error);
    }

    try {
      if (typeof db !== 'undefined' && db && db.settings) {
        db.settings.weight = weight;
      }
    } catch (error) {
      // Ignore if global db is unavailable.
    }

    const input = $('settingWeight');
    if (input) input.value = weight;
  }

  function readProfile() {
    const saved = safeParse(PROFILE_KEY, {});
    const p = saved && typeof saved === 'object' ? saved : {};

    return {
      startWeight: num(p.startWeight, DEFAULT_PROFILE.startWeight),
      targetWeight: num(p.targetWeight, DEFAULT_PROFILE.targetWeight),
      startDate: typeof p.startDate === 'string' && p.startDate ? p.startDate : DEFAULT_PROFILE.startDate,
      targetDate: typeof p.targetDate === 'string' && p.targetDate ? p.targetDate : DEFAULT_PROFILE.targetDate,
      stepsTarget: num(p.stepsTarget, DEFAULT_PROFILE.stepsTarget),
      activityBurnTarget: num(p.activityBurnTarget, DEFAULT_PROFILE.activityBurnTarget),
      height: num(p.height, DEFAULT_PROFILE.height),
      age: num(p.age, DEFAULT_PROFILE.age)
    };
  }

  function saveProfile(profile) {
    safeSave(PROFILE_KEY, profile);
  }

  function readWeightLogs() {
    const arr = safeParse(WEIGHT_KEY, []);
    if (!Array.isArray(arr)) return [];

    return arr
      .filter(item =>
        item &&
        typeof item.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
        Number.isFinite(Number(item.weight))
      )
      .map(item => ({ date: item.date, weight: Number(item.weight) }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  function writeWeightLogs(logs) {
    safeSave(WEIGHT_KEY, logs);
  }

  function logWeight(date, weight) {
    if (!date || !Number.isFinite(weight) || weight <= 0) return;

    const logs = readWeightLogs();
    const existing = logs.find(item => item.date === date);

    if (existing) {
      existing.weight = weight;
    } else {
      logs.push({ date, weight });
    }

    logs.sort((a, b) => a.date.localeCompare(b.date));
    writeWeightLogs(logs);

    const latest = logs[logs.length - 1];
    if (latest) syncV3Weight(latest.weight);

    renderDashboard();
  }

  function readStepLogs() {
    const arr = safeParse(STEP_KEY, []);
    if (!Array.isArray(arr)) return [];

    return arr
      .filter(item =>
        item &&
        typeof item.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
        Number.isFinite(Number(item.steps))
      )
      .map(item => ({ date: item.date, steps: Math.max(0, Math.round(Number(item.steps))) }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  function writeStepLogs(logs) {
    safeSave(STEP_KEY, logs);
  }

  function logSteps(date, steps) {
    if (!date || !Number.isFinite(steps) || steps < 0) return;

    const logs = readStepLogs();
    const existing = logs.find(item => item.date === date);

    if (existing) {
      existing.steps = Math.round(steps);
    } else {
      logs.push({ date, steps: Math.round(steps) });
    }

    logs.sort((a, b) => a.date.localeCompare(b.date));
    writeStepLogs(logs);
    renderDashboard();
  }

  function getStepsForDate(date) {
    const found = readStepLogs().find(item => item.date === date);
    return found ? found.steps : 0;
  }

  function getLatestWeight() {
    const logs = readWeightLogs();
    if (logs.length) return logs[logs.length - 1].weight;
    return readV3Raw().settings.weight;
  }

  function getWeightForSelectedDate(date) {
    const exact = readWeightLogs().find(item => item.date === date);
    return exact ? exact.weight : getLatestWeight();
  }

  function daysBetween(startDateStr, endDateStr) {
    const start = new Date(startDateStr + 'T00:00:00');
    const end = new Date(endDateStr + 'T00:00:00');
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
    return Math.round((end.getTime() - start.getTime()) / 86400000);
  }

  function parseDateLocal(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function getPlanStats() {
    const profile = readProfile();
    const totalKg = profile.startWeight - profile.targetWeight;
    const totalDays = Math.max(1, daysBetween(profile.startDate, profile.targetDate));
    const perDay = totalKg / totalDays;
    const perWeek = perDay * 7;
    const today = todayISO();
    const elapsedDays = clamp(daysBetween(profile.startDate, today), 0, totalDays);
    const plannedWeightToday = profile.startWeight - perDay * elapsedDays;
    const latestWeight = getLatestWeight();
    const actualLoss = profile.startWeight - latestWeight;
    const remainingToLose = Math.max(0, latestWeight - profile.targetWeight);
    const progressPct = totalKg > 0 ? clamp((actualLoss / totalKg) * 100, 0, 100) : 0;

    const logs = readWeightLogs();
    let weeklyActual = null;

    if (logs.length >= 2) {
      const latest = logs[logs.length - 1];
      let reference = null;

      for (let i = logs.length - 2; i >= 0; i--) {
        const diff = daysBetween(logs[i].date, latest.date);
        if (diff >= 6 && diff <= 9) {
          reference = logs[i];
          break;
        }
        if (diff > 9) break;
      }

      if (!reference) reference = logs[logs.length - 2];

      const diff = Math.max(1, daysBetween(reference.date, latest.date));
      weeklyActual = ((reference.weight - latest.weight) / diff) * 7;
    }

    return {
      profile,
      totalKg,
      totalDays,
      perDay,
      perWeek,
      today,
      elapsedDays,
      plannedWeightToday,
      latestWeight,
      actualLoss,
      remainingToLose,
      progressPct,
      weeklyActual,
      logs
    };
  }

  function getDaySummary(date) {
    const v3 = readV3Raw();
    const profile = readProfile();
    const foods = v3.foods.filter(item => item.date === date);
    const workouts = v3.workouts.filter(item => item.date === date);

    const sum = key => foods.reduce((total, item) => total + (Number(item[key]) || 0), 0);

    const calories = Math.round(sum('kcal'));
    const protein = Math.round(sum('p'));
    const carbs = Math.round(sum('c'));
    const fat = Math.round(sum('f'));
    const exercise = Math.round(workouts.reduce((total, item) => total + (Number(item.burn) || 0), 0));
    const steps = getStepsForDate(date);

    return {
      date,
      calories,
      protein,
      carbs,
      fat,
      exercise,
      net: calories - exercise,
      remaining: v3.settings.kcal - calories,
      calorieTarget: v3.settings.kcal,
      proteinTarget: v3.settings.protein,
      steps,
      stepsTarget: profile.stepsTarget,
      workoutCount: workouts.length,
      weight: getLatestWeight(),
      targetWeight: profile.targetWeight,
      startWeight: profile.startWeight
    };
  }

  function getSelectedDate() {
    const input = $('diaryDate');
    if (input && /^\d{4}-\d{2}-\d{2}$/.test(input.value)) return input.value;
    return todayISO();
  }

  function buildWeightChartSvg() {
    const plan = getPlanStats();
    const profile = plan.profile;
    const logs = plan.logs;

    const width = 640;
    const height = 230;
    const pad = { l: 44, r: 14, t: 26, b: 30 };
    const plotW = width - pad.l - pad.r;
    const plotH = height - pad.t - pad.b;

    const start = parseDateLocal(profile.startDate) || parseDateLocal(todayISO()) || new Date();
    const end = parseDateLocal(profile.targetDate) || new Date(start.getTime() + 180 * 86400000);

    const startTime = start.getTime();
    let maxTime = end.getTime();

    logs.forEach(item => {
      const d = parseDateLocal(item.date);
      if (d && d.getTime() > maxTime) maxTime = d.getTime();
    });

    if (maxTime <= startTime) maxTime = startTime + 86400000;

    const weights = [profile.startWeight, profile.targetWeight].concat(logs.map(item => item.weight));
    const finiteWeights = weights.filter(Number.isFinite);
    let minW = Math.min(...finiteWeights) - 1;
    let maxW = Math.max(...finiteWeights) + 1;

    if (maxW - minW < 4) {
      const mid = (maxW + minW) / 2;
      minW = mid - 2;
      maxW = mid + 2;
    }

    const x = time => pad.l + ((time - startTime) / Math.max(1, maxTime - startTime)) * plotW;
    const y = weight => pad.t + ((maxW - weight) / Math.max(0.1, maxW - minW)) * plotH;

    const plannedLine = `M ${x(startTime).toFixed(1)} ${y(profile.startWeight).toFixed(1)} L ${x(end.getTime()).toFixed(1)} ${y(profile.targetWeight).toFixed(1)}`;

    const actualPoints = logs.map(item => {
      const d = parseDateLocal(item.date);
      if (!d) return null;
      return {
        x: x(d.getTime()),
        y: y(item.weight),
        date: item.date,
        weight: item.weight
      };
    }).filter(Boolean);

    const actualPath = actualPoints.length
      ? actualPoints.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')
      : '';

    let grid = '';
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const weight = minW + ((maxW - minW) * i) / ticks;
      const yy = y(weight);
      grid += `<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${width - pad.r}" y2="${yy.toFixed(1)}" stroke="#2a3a52" stroke-width="1"/>`;
      grid += `<text x="${pad.l - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" fill="#9eafc7" font-size="10">${weight.toFixed(1)}</text>`;
    }

    const dots = actualPoints.map(pt =>
      `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="4" fill="#69d5a5" stroke="#0b1220" stroke-width="1.5"><title>${pt.date}: ${pt.weight.toFixed(1)} kg</title></circle>`
    ).join('');

    const labels = `
      <text x="${pad.l}" y="${height - 8}" fill="#9eafc7" font-size="10">${profile.startDate}</text>
      <text x="${width - pad.r}" y="${height - 8}" text-anchor="end" fill="#9eafc7" font-size="10">${profile.targetDate}</text>
      <text x="${pad.l}" y="13" fill="#7aa7d9" font-size="10">Planned</text>
      <text x="${pad.l + 58}" y="13" fill="#69d5a5" font-size="10">Actual</text>
    `;

    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Planned versus actual weight chart">
      ${grid}
      <path d="${plannedLine}" fill="none" stroke="#7aa7d9" stroke-width="2" stroke-dasharray="6 5"/>
      ${actualPath ? `<path d="${actualPath}" fill="none" stroke="#69d5a5" stroke-width="2.5"/>` : ''}
      ${dots}
      ${labels}
    </svg>`;
  }

  function injectStyles() {
    if ($('mft4-styles')) return;

    const style = document.createElement('style');
    style.id = 'mft4-styles';
    style.textContent = `
      .mft4-progress { height: 8px; background: #2a3a52; border-radius: 20px; overflow: hidden; margin-top: 8px; }
      .mft4-progress > span { display: block; height: 100%; background: #69d5a5; border-radius: 20px; }
      .mft4-chart { background: #0c1626; border: 1px solid var(--line); border-radius: 12px; padding: 8px; margin-top: 10px; }
      .mft4-chart svg { display: block; width: 100%; height: auto; }
    `;
    document.head.appendChild(style);
  }

  function hideV3Duplicates() {
    document.querySelectorAll('#home .panel').forEach(panel => {
      const title = panel.querySelector('.sectionTitle');
      if (title && title.textContent.trim().toLowerCase() === "today's nutrition") {
        panel.style.display = 'none';
      }
    });
  }

  function renderDashboard() {
    const home = $('home');
    if (!home) return;

    injectStyles();
    hideV3Duplicates();

    let panel = $('mft4-dashboard');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'mft4-dashboard';
      panel.className = 'panel';
      home.insertBefore(panel, home.firstChild);
    }

    const selectedDate = getSelectedDate();
    const today = todayISO();
    const data = getDaySummary(selectedDate);
    const plan = getPlanStats();
    const profile = plan.profile;
    const latestWeight = plan.latestWeight;
    const remainingKg = Math.max(0, latestWeight - profile.targetWeight);

    const kcalPct = clamp(Math.round((data.calories / Math.max(1, data.calorieTarget)) * 100), 0, 100);
    const proteinPct = clamp(Math.round((data.protein / Math.max(1, data.proteinTarget)) * 100), 0, 100);
    const stepsPct = clamp(Math.round((data.steps / Math.max(1, data.stepsTarget)) * 100), 0, 100);
    const weightPct = clamp(Math.round(plan.progressPct), 0, 100);
    const activityPct = clamp(Math.round((data.exercise / Math.max(1, profile.activityBurnTarget)) * 100), 0, 100);

    let planLine = '';
    if (today < profile.startDate) {
      const daysToStart = Math.max(0, daysBetween(today, profile.startDate));
      planLine = `Plan starts ${profile.startDate} (${daysToStart} day${daysToStart === 1 ? '' : 's'} to go). Required pace: ~${plan.perWeek.toFixed(2)} kg/week.`;
    } else if (today > profile.targetDate) {
      planLine = `Target date ${profile.targetDate} has passed. Required pace was ~${plan.perWeek.toFixed(2)} kg/week.`;
    } else {
      const diff = latestWeight - plan.plannedWeightToday;
      let relation;
      if (Math.abs(diff) < 0.05) relation = 'on plan';
      else if (diff > 0) relation = `behind plan by ${diff.toFixed(1)} kg (planned ${plan.plannedWeightToday.toFixed(1)} kg)`;
      else relation = `ahead of plan by ${Math.abs(diff).toFixed(1)} kg (planned ${plan.plannedWeightToday.toFixed(1)} kg)`;
      planLine = `Planned weight today: ${plan.plannedWeightToday.toFixed(1)} kg • You are ${relation}.`;
    }

    let weeklyText;
    if (plan.weeklyActual === null) {
      weeklyText = 'Log at least two weights to see your weekly trend.';
    } else {
      const w = plan.weeklyActual;
      let paceNote = 'close to plan';
      if (w > plan.perWeek + 0.1) paceNote = 'faster than plan';
      else if (w < plan.perWeek - 0.1) paceNote = 'slower than plan';
      const direction = w >= 0 ? 'Losing' : 'Gaining';
      weeklyText = `${direction} ~${Math.abs(w).toFixed(2)} kg/week (${paceNote}; plan ~${plan.perWeek.toFixed(2)} kg/week).`;
    }

    const remainingText = data.remaining >= 0
      ? `${data.remaining} kcal remaining`
      : `${Math.abs(data.remaining)} kcal above target`;

    const weightInputValue = getWeightForSelectedDate(selectedDate);
    const exactStep = readStepLogs().find(item => item.date === selectedDate);
    const stepInputValue = exactStep ? exactStep.steps : '';

    panel.innerHTML = `
      <div class="row" style="align-items:flex-start;gap:10px">
        <div style="flex:1">
          <div class="sectionTitle" style="margin:0">My Fitness Dashboard</div>
          <div class="tiny">Version 4.0 • ${selectedDate === today ? "Today's records" : 'Records for ' + selectedDate}</div>
        </div>
        <span class="pill">${data.calories} / ${data.calorieTarget} kcal</span>
      </div>

      <div class="metric" style="margin-top:12px">
        <div class="row" style="align-items:baseline">
          <div style="flex:1">
            <small>Calories consumed</small>
            <b style="font-size:30px;color:var(--accent);display:block">${data.calories}</b>
            <small>Target ${data.calorieTarget} kcal • ${remainingText}</small>
          </div>
          <div class="right">
            <small>Exercise</small>
            <b style="display:block">${data.exercise}</b>
            <small>Net ${data.net}</small>
          </div>
        </div>
        <div class="mft4-progress"><span style="width:${kcalPct}%;${data.calories > data.calorieTarget ? 'background:#ff8d8d;' : ''}"></span></div>
      </div>

      <div class="grid" style="margin-top:10px">
        <div class="metric">
          <small>Protein</small>
          <b>${data.protein} g</b>
          <small>of ${data.proteinTarget} g</small>
          <div class="mft4-progress"><span style="width:${proteinPct}%"></span></div>
        </div>
        <div class="metric">
          <small>Carbs</small>
          <b>${data.carbs} g</b>
        </div>
        <div class="metric">
          <small>Fat</small>
          <b>${data.fat} g</b>
        </div>
        <div class="metric">
          <small>Steps</small>
          <b>${data.steps}</b>
          <small>of ${data.stepsTarget}</small>
          <div class="mft4-progress"><span style="width:${stepsPct}%"></span></div>
        </div>
      </div>

      <div class="panel" style="margin:10px 0 0;background:var(--panel2)">
        <div class="sectionTitle" style="font-size:15px">Weight goal</div>
        <div class="grid">
          <div class="metric"><small>Current</small><b>${latestWeight.toFixed(1)} kg</b></div>
          <div class="metric"><small>Target</small><b>${profile.targetWeight.toFixed(1)} kg</b></div>
          <div class="metric"><small>Remaining</small><b>${remainingKg.toFixed(1)} kg</b></div>
          <div class="metric"><small>Progress</small><b>${weightPct}%</b></div>
        </div>
        <div class="mft4-progress"><span style="width:${weightPct}%"></span></div>
        <p class="note" style="margin:10px 0 4px">${planLine}</p>
        <p class="note" style="margin:4px 0">${weeklyText}</p>
        <div class="mft4-chart">${buildWeightChartSvg()}</div>
      </div>

      <div class="row" style="margin-top:10px">
        <div style="flex:1">
          <label>Weight for ${selectedDate} (kg)</label>
          <input id="mft4-weight-input" type="number" step="0.1" min="20" max="400" value="${weightInputValue.toFixed(1)}">
        </div>
        <button id="mft4-log-weight" style="margin-top:22px">Log weight</button>
      </div>

      <div class="row">
        <div style="flex:1">
          <label>Steps for ${selectedDate}
