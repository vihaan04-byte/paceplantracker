// ---------- settings popup ----------
const settingsModal = document.getElementById('settingsModal');

function openSettings() { settingsModal.style.display = 'flex'; }
function closeSettings() { settingsModal.style.display = 'none'; }

document.getElementById('settingsBtn').addEventListener('click', openSettings);
document.getElementById('settingsCloseBtn').addEventListener('click', closeSettings);
document.getElementById('logoutBtn').addEventListener('click', closeSettings);
settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) closeSettings(); }); // click outside
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSettings(); });