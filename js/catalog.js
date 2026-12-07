// ---------- course catalog picker ----------
// Loads catalog/index.json (the list of every KWS course), shows it grouped by subject,
// and when a student hits "Add" it fetches that course's JSON and merges it into the same
// PLAN_KEY blob the upload flow uses. No Groq involved.

let catalogIndex = [];

let catalogSubject = 'All';

function renderCatalogChips() {
  const box = document.getElementById('catalogChips');
  const subjects = ['All', ...Array.from(new Set(catalogIndex.map(c => c.subject))).sort()];
  box.innerHTML = '';
  subjects.forEach(s => {
    const b = document.createElement('button');
    b.className = 'chip' + (s === catalogSubject ? ' active' : '');
    b.textContent = s;
    b.addEventListener('click', () => { catalogSubject = s; renderCatalogChips(); renderCatalog(); });
    box.appendChild(b);
  });
}

function openCatalogScreen() { document.getElementById('catalogScreen').style.display = 'block'; }
function closeCatalogScreen() { document.getElementById('catalogScreen').style.display = 'none'; }

// "Spanish 1A" + variant "Middle school only" -> "Spanish 1A (Middle school only)".
// This string is also the course's name inside the plan, so it must stay stable.
function catalogDisplayName(c) {
  return c.variant ? `${c.name} (${c.variant})` : c.name;
}

function getStoredPlan() {
  try { return JSON.parse(localStorage.getItem(PLAN_KEY) || 'null') || { courses: [] }; }
  catch (e) { return { courses: [] }; }
}

async function loadCatalog() {
  const list = document.getElementById('catalogList');
  if (!list) return;
  try {
    const res = await fetch('catalog/index.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    catalogIndex = await res.json();
    catalogIndex = await res.json();
    renderCatalogChips();
    renderCatalog();
  } catch (e) {
    list.textContent = "Couldn't load the course list. Try refreshing.";
  }
}

function renderCatalog() {
  const list = document.getElementById('catalogList');
  if (!list || !catalogIndex.length) return;

  const q = document.getElementById('catalogSearch').value.trim().toLowerCase();
  const have = new Set(getStoredPlan().courses.map(c => c.course));

  const bySubject = {};
  catalogIndex.forEach(c => {
    const name = catalogDisplayName(c);
    if (catalogSubject !== 'All' && c.subject !== catalogSubject) return;
    if (q && !(name + ' ' + c.subject).toLowerCase().includes(q)) return;
    (bySubject[c.subject] = bySubject[c.subject] || []).push(c);
  });

  list.innerHTML = '';
  const subjects = Object.keys(bySubject).sort();
  if (!subjects.length) {
    list.innerHTML = '<div class="empty-note">No courses match.</div>';
    return;
  }

  subjects.forEach(subject => {
    const h = document.createElement('div');
    h.className = 'cat-subject';
    h.textContent = subject;
    list.appendChild(h);

    bySubject[subject].forEach(c => {
      const added = have.has(catalogDisplayName(c));

      const row = document.createElement('div');
      row.className = 'cat-row';

      const info = document.createElement('div');
      info.className = 'cat-info';

      const name = document.createElement('div');
      name.className = 'cat-name';
      name.textContent = c.name;
      if (c.variant) {
        const tag = document.createElement('span');
        tag.className = 'custom-tag';
        tag.textContent = c.variant;
        name.appendChild(tag);
      }
      info.appendChild(name);

      if (c.description) {
        const desc = document.createElement('div');
        desc.className = 'cat-desc';
        desc.textContent = c.description;
        info.appendChild(desc);
      }
      if (!c.manual) {
        const meta = document.createElement('div');
        meta.className = 'cat-meta';
        meta.textContent = `${c.weeks} weeks · ${c.tasks} tasks`;
        info.appendChild(meta);
      }

      const btn = document.createElement('button');
      btn.className = 'add-btn';
      btn.textContent = added ? 'Added ✓' : 'Add';
      btn.disabled = added;
      btn.addEventListener('click', () => addCatalogCourse(c, btn));

      row.appendChild(info);
      row.appendChild(btn);
      list.appendChild(row);
    });
  });
}

async function addCatalogCourse(entry, btn) {
  const status = document.getElementById('catalogStatus');
  status.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Adding…';
  try {
    const displayName = catalogDisplayName(entry);
    let course;
    if (entry.manual) {
      course = { course: displayName, manual: true, weeks: [] };
    } else {
      const res = await fetch(`catalog/${entry.id}.json`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      course = { course: displayName, catalogId: entry.id, version: data.version, weeks: data.weeks };
    }

    const plan = getStoredPlan();
    plan.courses = plan.courses.filter(c => c.course !== displayName).concat(course);
    localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
    pushToSupabase(PLAN_KEY, plan);
    applyPlan(plan, document.getElementById('monthSwitcher').value);
  } catch (e) {
    btn.disabled = false;
    btn.textContent = 'Add';
    status.textContent = `Couldn't add that course (${e.message}). Try again.`;
  }
}

document.getElementById('catalogSearch').addEventListener('input', renderCatalog);
loadCatalog();

document.getElementById('openCatalogBtn').addEventListener('click', openCatalogScreen);
document.getElementById('catalogDoneBtn').addEventListener('click', closeCatalogScreen);
// Esc closes this screen first, without also closing Settings behind it.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('catalogScreen').style.display === 'block') {
    closeCatalogScreen();
    e.stopImmediatePropagation();
  }
}, true);