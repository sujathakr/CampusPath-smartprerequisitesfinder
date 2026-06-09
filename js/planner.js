/**
 * planner.js — Planner tab
 */

function renderPlanner() {
  const u = users[currentUser];

  document.getElementById('completed-chips').innerHTML = courses.map(c => {
    const done = u.completed.includes(c.id);
    return `
      <span class="course-chip ${done ? 'completed' : ''}" onclick="toggleCompleted('${c.id}')">
        <i class="ti ${done ? 'ti-check' : 'ti-circle'}"></i>${c.id}
      </span>`;
  }).join('');

  const enrollable = courses.filter(c => !u.completed.includes(c.id));
  document.getElementById('current-chips').innerHTML = enrollable.map(c => {
    const prereqsMet = c.prereqs.every(p => u.completed.includes(p));
    const isCurrent  = u.current.includes(c.id);
    const cls  = isCurrent ? 'current' : prereqsMet ? '' : 'locked';
    const icon = isCurrent ? 'ti-star' : prereqsMet ? 'ti-plus' : 'ti-lock';
    return `
      <span class="course-chip ${cls}" onclick="toggleCurrent('${c.id}')">
        <i class="ti ${icon}"></i>${c.name}
      </span>`;
  }).join('');
}

function toggleCompleted(id) {
  const u = users[currentUser];
  if (u.completed.includes(id)) {
    u.completed = u.completed.filter(x => x !== id);
  } else {
    u.completed.push(id);
    u.current = u.current.filter(x => x !== id);
  }
  renderPlanner();
  renderDashboard();
  renderCourses();
}

function toggleCurrent(id) {
  const u = users[currentUser];
  if (u.completed.includes(id)) return;

  const c    = courses.find(x => x.id === id);
  const unmet = c.prereqs.filter(p => !u.completed.includes(p));
  if (unmet.length) {
    alert(`Prerequisites not yet completed: ${unmet.join(', ')}`);
    return;
  }
  if (u.current.includes(id)) {
    u.current = u.current.filter(x => x !== id);
  } else {
    u.current.push(id);
  }
  renderPlanner();
  renderDashboard();
}

function generatePlan() {
  const u         = users[currentUser];
  const remaining = courses.filter(c =>
    !u.completed.includes(c.id) && !u.current.includes(c.id)
  );

  const { order, cycles } = topoSort(remaining);

  if (cycles.size > 0) {
    document.getElementById('plan-output').innerHTML = notifHTML(
      'error',
      `Cycle detected — impossible configuration! Courses: ${[...cycles].join(', ')}`
    );
    return;
  }

  if (!order.length) {
    document.getElementById('plan-output').innerHTML =
      notifHTML('success', 'You have completed all courses! Congratulations 🎉');
    return;
  }

  const doneSoFar = new Set([...u.completed, ...u.current]);
  const semesters = groupIntoSemesters(order, doneSoFar);

  const semHTML = semesters.map((sem, i) => {
    const totalCr = sem.reduce((a, c) => a + c.credits, 0);
    const chips   = sem.map(c =>
      `<span class="course-chip">
         <i class="ti ti-book"></i>${c.name}
         <span class="badge ${DIFF_COLOR[c.diff]}" style="margin-left:4px">${c.diff}</span>
       </span>`
    ).join('');
    return `
      <div class="semester-block">
        <div class="semester-label">Semester ${i + 1} &nbsp;·&nbsp; ${totalCr} credits</div>
        <div class="semester-courses">${chips}</div>
      </div>`;
  }).join('');

  document.getElementById('plan-output').innerHTML =
    notifHTML('success', `Plan ready — ${semesters.length} semester(s), ${order.length} courses remaining`) +
    semHTML;
}