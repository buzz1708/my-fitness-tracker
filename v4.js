
/* MY FITNESS TRACKER 4.0
   Professional dashboard foundation
   Preserves existing myFitV3 records.
*/
(function () {
  'use strict';

  const STORAGE_KEY = 'myFitV3';

  function readDatabase() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || '{}'
      );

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
      console.error('MFT4 database error:', error);
      return null;
    }
  }

  function getTodaySummary() {
    const db = readDatabase();
    if (!db) return null;

    // Match the date format used by Version 3.
    const today = new Date().toISOString().slice(0, 10);

    const foods = db.foods.filter(x => x.date === today);
    const workouts = db.workouts.filter(x => x.date === today);

    const total = key =>
      foods.reduce(
        (sum, item) => sum + (Number(item[key]) || 0),
        0
      );

    const calories = Math.round(total('kcal'));
    const protein = Math.round(total('p'));
    const carbs = Math.round(total('c'));
    const fat = Math.round(total('f'));
    const exercise = Math.round(
      workouts.reduce(
        (sum, item) => sum + (Number(item.burn) || 0),
        0
      )
    );

    return {
      calories,
      protein,
      carbs,
      fat,
      exercise,
      net: calories - exercise,
      remaining: db.settings.kcal - calories,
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
      home.insertBefore(panel, home.firstChild);
    }

    const data = getTodaySummary();

    if (!data) {
      panel.textContent = 'Unable to load dashboard data.';
      return;
    }

    const kcalPercent = Math.min(
      100,
      Math.round(data.calories / data.calorieTarget * 100)
    );

    const proteinPercent = Math.min(
      100,
      Math.round(data.protein / data.proteinTarget * 100)
    );

    panel.innerHTML = `
      <style>
        #mft4-dashboard {
          background: linear-gradient(145deg,#172b40,#121d2e);
          border: 1px solid #35516b;
          border-radius: 18px;
          padding: 16px;
          margin: 10px 0;
          color: #eef4ff;
        }

        #mft4-dashboard .v4-heading {
          font-size: 19px;
          font-weight: 800;
          margin-bottom: 4px;
        }

        #mft4-dashboard .v4-subtitle {
          color: #9eafc7;
          font-size: 12px;
          margin-bottom: 16px;
        }

        #mft4-dashboard .v4-calories {
          background: #1b2940;
          padding: 16px;
          border-radius: 14px;
          margin-bottom: 12px;
        }

        #mft4-dashboard .v4-number {
          font-size: 32px;
          font-weight: 800;
          color: #69d5a5;
        }

        #mft4-dashboard .v4-muted {
          color: #9eafc7;
          font-size: 12px;
        }

        #mft4-dashboard .v4-grid {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 9px;
        }

        #mft4-dashboard .v4-card {
          background: #1b2940;
          padding: 12px;
          border-radius: 12px;
          min-width: 0;
        }

        #mft4-dashboard .v4-value {
          font-size: 21px;
          font-weight: 750;
          margin-top: 5px;
        }

        #mft4-dashboard .v4-bar {
          height: 8px;
          background: #2a3a52;
          border-radius: 20px;
          overflow: hidden;
          margin-top: 9px;
        }

        #mft4-dashboard .v4-fill {
          height: 100%;
          background: #69d5a5;
          border-radius: 20px;
        }

        #mft4-dashboard .v4-section {
          font-size: 13px;
          color: #9eafc7;
          margin-top: 14px;
          margin-bottom: 5px;
        }
      </style>

      <div class="v4-heading">
        My Fitness Dashboard
      </div>

      <div class="v4-subtitle">
        Version 4.0 • Your daily progress
      </div>

      <div class="v4-calories">
        <div class="v4-muted">Calories consumed today</div>
        <div class="v4-number">${data.calories}</div>
        <div class="v4-muted">
          Target: ${data.calorieTarget} kcal
        </div>
        <div class="v4-bar">
          <div class="v4-fill"
            style="width:${kcalPercent}%"></div>
        </div>
        <p class="v4-muted">
          ${data.remaining >= 0
            ? data.remaining + ' kcal remaining'
            : Math.abs(data.remaining) + ' kcal above target'}
        </p>
      </div>

      <div class="v4-grid">
        <div class="v4-card">
          <div class="v4-muted">Protein</div>
          <div class="v4-value">${data.protein} g</div>
          <div class="v4-muted">
            Target ${data.proteinTarget} g
          </div>
          <div class="v4-bar">
            <div class="v4-fill"
              style="width:${proteinPercent}%"></div>
          </div>
        </div>

        <div class="v4-card">
          <div class="v4-muted">Carbohydrates</div>
          <div class="v4-value">${data.carbs} g</div>
        </div>

        <div class="v4-card">
          <div class="v4-muted">Fat</div>
          <div class="v4-value">${data.fat} g</div>
        </div>

        <div class="v4-card">
          <div class="v4-muted">Exercise burned</div>
          <div class="v4-value">${data.exercise}</div>
          <div class="v4-muted">Estimated kcal</div>
        </div>

        <div class="v4-card">
          <div class="v4-muted">Net calories</div>
          <div class="v4-value">${data.net}</div>
          <div class="v4-muted">Food minus exercise</div>
        </div>

        <div class="v4-card">
          <div class="v4-muted">Current weight</div>
          <div class="v4-value">${data.weight} kg</div>
        </div>
      </div>

      <div class="v4-section">
        Your existing Version 3.0 records are being used.
      </div>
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

  // Refresh the dashboard after existing app saves.
  const oldSave = window.save;

  if (typeof oldSave === 'function') {
    window.save = function (...args) {
      const result = oldSave.apply(this, args);
      renderDashboard();
      return result;
    };
  }

  console.log('My Fitness Tracker 4.0 dashboard loaded.');
})();
