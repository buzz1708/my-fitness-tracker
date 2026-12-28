
/* MY FITNESS TRACKER 4.0
   Safe dashboard foundation.
   Keeps the existing myFitV3 storage untouched.
*/
(function () {
  'use strict';

  const STORAGE_KEY = 'myFitV3';

  function readDatabase() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

      return {
        foods: Array.isArray(saved.foods) ? saved.foods : [],
        workouts: Array.isArray(saved.workouts) ? saved.workouts : [],
        settings: {
          weight: Number(saved.settings?.weight) || 107.1,
          kcal: Number(saved.settings?.kcal) || 1900,
          protein: Number(saved.settings?.protein) || 109
        }
      };
    } catch (error) {
      console.error('MFT4: Could not read existing data.', error);
      return null;
    }
  }

  function getTodaySummary() {
    const db = readDatabase();
    if (!db) return null;

    const today = new Date().toISOString().slice(0, 10);
    const foods = db.foods.filter(x => x.date === today);
    const workouts = db.workouts.filter(x => x.date === today);

    const total = key =>
      foods.reduce((sum, item) => sum + (Number(item[key]) || 0), 0);

    return {
      calories: Math.round(total('kcal')),
      protein: Math.round(total('p')),
      carbs: Math.round(total('c')),
      fat: Math.round(total('f')),
      exercise: Math.round(
        workouts.reduce((sum, item) => sum + (Number(item.burn) || 0), 0)
      ),
      calorieTarget: db.settings.kcal,
      proteinTarget: db.settings.protein,
      weight: db.settings.weight
    };
  }

  function renderDashboard() {
    const home = document.getElementById('home');
    if (!home) return;

    let panel = document.getElementById('mft4-dashboard');

    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'mft4-dashboard';
      panel.className = 'panel';
      home.insertBefore(panel, home.firstChild);
    }

    const data = getTodaySummary();
    if (!data) {
      panel.textContent = 'Dashboard data could not be loaded.';
      return;
    }

    const caloriePercent = Math.min(
      100,
      Math.round(data.calories / data.calorieTarget * 100)
    );

    const proteinPercent = Math.min(
      100,
      Math.round(data.protein / data.proteinTarget * 100)
    );

    panel.innerHTML = `
      <div class="sectionTitle">My Fitness Dashboard 4.0</div>

      <div class="grid">
        <div class="metric">
          <small>Calories eaten</small>
          <b>${data.calories}</b>
          <small>of ${data.calorieTarget} kcal</small>
        </div>

        <div class="metric">
          <small>Calories remaining</small>
          <b>${Math.max(0, data.calorieTarget - data.calories)}</b>
          <small>Daily target</small>
        </div>

        <div class="metric">
          <small>Protein</small>
          <b>${data.protein} g</b>
          <small>of ${data.proteinTarget} g</small>
        </div>

        <div class="metric">
          <small>Exercise</small>
          <b>${data.exercise}</b>
          <small>Estimated kcal burned</small>
        </div>

        <div class="metric">
          <small>Carbs</small>
          <b>${data.carbs} g</b>
        </div>

        <div class="metric">
          <small>Fat</small>
          <b>${data.fat} g</b>
        </div>
      </div>

      <p class="note">Calorie progress: ${caloriePercent}%</p>
      <div style="height:9px;background:#2a3a52;border-radius:20px;overflow:hidden">
        <div style="height:100%;width:${caloriePercent}%;background:#69d5a5"></div>
      </div>

      <p class="note">Protein progress: ${proteinPercent}%</p>
      <div style="height:9px;background:#2a3a52;border-radius:20px;overflow:hidden">
        <div style="height:100%;width:${proteinPercent}%;background:#69d5a5"></div>
      </div>

      <p class="note">Current profile weight: ${data.weight} kg</p>
      <p class="note">Your existing food and workout records remain in local storage.</p>
    `;
  }

  window.MFT4 = {
    readDatabase,
    getTodaySummary,
    renderDashboard
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderDashboard);
  } else {
    renderDashboard();
  }

  const oldSave = window.save;

  if (typeof oldSave === 'function') {
    window.save = function () {
      oldSave();
      renderDashboard();
    };
  }

  console.log('My Fitness Tracker 4.0 foundation loaded.');
})();
