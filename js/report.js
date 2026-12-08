// ---------- "Report a problem" ----------
// Sends a row to the Supabase `reports` table. Read them in the dashboard: Table Editor -> reports.

const reportModal = document.getElementById('reportModal');

async function openReport() {
  const select = document.getElementById('reportCourse');
  select.innerHTML = '';
  const general = document.createElement('option');
  general.value = '';
  general.textContent = 'Not about a specific course';
  select.appendChild(general);
  getStoredPlan().courses.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.course;
    opt.textContent = c.course;
    select.appendChild(opt);
  });
  document.getElementById('reportMessage').value = '';
  document.getElementById('reportStatus').textContent = '';
  document.getElementById('reportSendBtn').disabled = false;
  reportModal.style.display = 'flex';
}

function closeReport() { reportModal.style.display = 'none'; }

document.getElementById('reportBtn').addEventListener('click', openReport);
document.getElementById('reportCloseBtn').addEventListener('click', closeReport);
reportModal.addEventListener('click', (e) => { if (e.target === reportModal) closeReport(); });

document.getElementById('reportSendBtn').addEventListener('click', async () => {
  const status = document.getElementById('reportStatus');
  const btn = document.getElementById('reportSendBtn');
  const message = document.getElementById('reportMessage').value.trim();
  if (!message) { status.textContent = 'Write a quick description first.'; return; }

  btn.disabled = true;
  status.textContent = 'Sending…';
  const { data: { user } } = await sb.auth.getUser();
  const { error } = await sb.from('reports').insert({
    email: user ? user.email : null,
    course: document.getElementById('reportCourse').value || null,
    message
  });
  if (error) {
    btn.disabled = false;
    status.textContent = `Couldn't send that (${error.message}). Try again.`;
    return;
  }
  status.textContent = 'Sent. Thanks, this helps!';
  setTimeout(closeReport, 1200);
});