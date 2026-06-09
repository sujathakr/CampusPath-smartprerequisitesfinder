/**
 * admin.js — Admin panel: add courses, detect cycles, view registry
 */

function renderAdmin() {
  renderAdminTable();
}

function addCourse() {
  const id      = document.getElementById('new-id').value.trim().toUpperCase();
  const name    = document.getElementById('new-name').value.trim();
  const credits = parseInt(document.getElementById('new-credits').value) || 3;
  const diff    = document.getElementById('new-diff').value;
  const prereqRaw = document.getElementById('new-prereqs').value.trim();
  const seats   = parseInt(document.getElementById('new-seats').value) || 30;
  const notif   = document.getElementById('add-notif');

  if (!id || !name) {
    notif.innerHTML = notifHTML('error', 'Course ID and Name are required.');
    return;
  }
  if (courses.find(c => c.id === id)) {
    notif.innerHTML = notifHTML('error', `Course ID "${id}" already exists.`);
    return;
  }

  const prereqs = prereqRaw
    ? prereqRaw.split(',').map(p => p.trim().toUpperCase()).filter(p => p)
    : [];

  // Validate prereqs exist
  const missing = prereqs.filter(p => !courses.find(c => c.id === p));
  if (missing.length) {
    notif.innerHTML = notifHTML('warn', `Unknown prerequisite IDs: ${missing.join(', ')}. Course added anyway.`);
  }

  // Check for cycles
  const existingIds = courses.map(c => c.id);
  let cycleFound = false;
  for (const p of prereqs) {
    if (wouldCreateCycle([...existingIds, id], p, id)) {
      cycleFound = true;
      break;
    }
  }
  if (cycleFound) {
    notif.innerHTML = notifHTML('error', 'Adding this course would create a circular dependency! Aborted.');
    return;
  }

  courses.push({ id, name, credits, diff, prereqs, seats, enrolled: 0 });

  // Clear form
  ['new-id','new-name','new-prereqs'].forEach(f => document.getElementById(f).value = '');
  document.getElementById('new-credits').value = '3';
  document.getElementById('new-seats').value   = '30';

  if (!missing.length) {
    notif.innerHTML = notifHTML('success', `Course "${name}" (${id}) added successfully!`);
  }

  renderAdminTable();
  renderCourses();
  renderDashboard();
  renderPlanner();
}

function detectCycles() {
  const { cycles, log } = topoSort(courses);
  const out = document.getElementById('cycle-result');

  if (cycles.size === 0) {
    out.innerHTML = notifHTML('success', 'No cycles detected — prerequisite graph is a valid DAG!');
  } else {
    out.innerHTML = notifHTML('error', `Cycles found involving: ${[...cycles].join(', ')}`) +
      `<div style="font-size:12px;color:var(--gray-500);margin-top:8px;font-family:monospace;white-space:pre-wrap">${
        log.filter(l => l.includes('⚠')).join('\n')
      }</div>`;
  }
}

function removeCourse(id) {
  if (!confirm(`Remove course ${id}? This cannot be undone.`)) return;

  courses = courses.filter(c => c.id !== id);

  // Remove from all users
  Object.values(users).forEach(u => {
    u.completed = u.completed.filter(x => x !== id);
    u.current   = u.current.filter(x => x !== id);
  });

  renderAdminTable();
  renderCourses();
  renderDashboard();
  renderPlanner();
}

function renderAdminTable() {
  const rows = courses.map(c => `
    <tr>
      <td class="mono">${c.id}</td>
      <td>${c.name}</td>
      <td>${c.credits}</td>
      <td><span class="badge ${DIFF_COLOR[c.diff]}">${c.diff}</span></td>
      <td style="font-size:12px;color:var(--gray-500)">${c.prereqs.join(', ') || 'None'}</td>
      <td>${c.enrolled}/${c.seats}</td>
      <td>
        <button class="btn sm danger" onclick="removeCourse('${c.id}')">
          <i class="ti ti-trash"></i> Remove
        </button>
      </td>
    </tr>`).join('');

  document.getElementById('admin-table').innerHTML = `
    <table>
      <thead>
        <tr>
          <th>ID</th><th>Name</th><th>Credits</th><th>Level</th>
          <th>Prerequisites</th><th>Enrollment</th><th>Action</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}