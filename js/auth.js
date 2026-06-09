

function setAuthTab(tab) {
  document.getElementById('login-form').style.display    = tab === 'login'    ? 'block' : 'none';
  document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
  document.querySelectorAll('.tab-toggle button').forEach((btn, i) => {
    btn.classList.toggle('active', (tab === 'login' && i === 0) || (tab === 'register' && i === 1));
  });
}

function doLogin() {
  const id = document.getElementById('login-id').value.trim().toUpperCase();
  const pw = document.getElementById('login-pw').value;

  if (users[id] && users[id].pw === pw) {
    currentUser = id;
    showApp();
  } else {
    document.getElementById('login-err').innerHTML =
      notifHTML('error', 'Invalid credentials. Try one of the demo accounts.');
  }
}

function doRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const id   = document.getElementById('reg-id').value.trim().toUpperCase();
  const pw   = document.getElementById('reg-pw').value;

  if (!name || !id || !pw) {
    document.getElementById('reg-err').innerHTML = notifHTML('error', 'All fields are required.');
    return;
  }
  if (users[id]) {
    document.getElementById('reg-err').innerHTML = notifHTML('error', 'Student ID already exists.');
    return;
  }
  users[id] = { name, pw, completed: [], current: [] };
  currentUser = id;
  showApp();
}

function doLogout() {
  currentUser = null;
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('main-layout').style.display  = 'none';
}

function showApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('main-layout').style.display  = 'flex';

  const u       = users[currentUser];
  const initials = u.name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
  document.getElementById('top-avatar').textContent   = initials;
  document.getElementById('top-name').textContent     = u.name.split(' ')[0];
  document.getElementById('welcome-name').textContent = u.name.split(' ')[0];

  switchTab('dashboard');
  renderDashboard();
  renderCourses();
  renderPlanner();
  renderAdmin();
  setTimeout(() => drawGraph('all'), 80);
}