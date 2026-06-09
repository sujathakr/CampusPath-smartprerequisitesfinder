/**
 * dashboard.js — Dashboard tab rendering
 * Enhanced: beautiful notification list with icons, tags, staggered animation
 */

function renderDashboard() {
  const u = users[currentUser];
  const total      = courses.length;
  const done       = u.completed.length;
  const curr       = u.current.length;
  const remaining  = total - done - curr;
  const totalCreds = courses.reduce((a, c) => a + c.credits, 0);
  const earnedCreds = courses
    .filter(c => u.completed.includes(c.id))
    .reduce((a, c) => a + c.credits, 0);
  const pctDone  = Math.round((done / total) * 100) || 0;
  const pctCreds = Math.round((earnedCreds / totalCreds) * 100) || 0;

  // Stats row
  document.getElementById('stats-row').innerHTML = [
    { val: done,            lbl: 'Completed',       icon: 'ti-check' },
    { val: curr,            lbl: 'In Progress',     icon: 'ti-loader' },
    { val: remaining,       lbl: 'Remaining',       icon: 'ti-clock' },
    { val: earnedCreds,     lbl: 'Credits Earned',  icon: 'ti-award' },
    { val: pctDone + '%',   lbl: 'Degree Progress', icon: 'ti-chart-pie' },
  ].map((s, i) => `
    <div class="stat-card" style="animation-delay:${i * 60}ms">
      <div class="stat-val">${s.val}</div>
      <div class="stat-lbl">${s.lbl}</div>
    </div>`).join('');

  // Progress bars
  const diffRows = ['Easy', 'Medium', 'Hard'].map(d => {
    const color = d === 'Easy' ? 'var(--success)' : d === 'Medium' ? 'var(--warn)' : 'var(--danger)';
    const t = courses.filter(c => c.diff === d).length;
    const k = courses.filter(c => c.diff === d && u.completed.includes(c.id)).length;
    const pct = Math.round(((k / t) || 0) * 100);
    return `
      <div style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;font-size:12px;
                    color:var(--text-muted);margin-bottom:5px">
          <span style="color:${color};font-weight:500">${d}</span>
          <span>${k}/${t} courses</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${pct}%;background:${color}"></div>
        </div>
      </div>`;
  }).join('');

  document.getElementById('progress-bars').innerHTML = `
    <div style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;font-size:12px;
                  color:var(--text-muted);margin-bottom:5px">
        <span>Degree completion</span><span>${pctDone}%</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${pctDone}%"></div>
      </div>
    </div>
    <div style="margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;font-size:12px;
                  color:var(--text-muted);margin-bottom:5px">
        <span>Credits earned</span><span>${earnedCreds} / ${totalCreds}</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${pctCreds}%"></div>
      </div>
    </div>
    <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;
                letter-spacing:.06em;margin-bottom:10px">By difficulty</div>
    ${diffRows}`;

  // ── Notification list (new beautiful format) ──
  const notifs = [];

  u.current.forEach(cid => {
    const c = courses.find(x => x.id === cid);
    if (c) notifs.push({
      type: 'info',
      msg:  `Currently enrolled in <strong>${c.name}</strong>`,
      tag:  c.id,
    });
  });

  courses
    .filter(c =>
      !u.completed.includes(c.id) && !u.current.includes(c.id) &&
      c.prereqs.every(p => u.completed.includes(p))
    )
    .slice(0, 4)
    .forEach(c => notifs.push({
      type: 'success',
      msg:  `Ready to enroll in <strong>${c.name}</strong>`,
      tag:  c.id,
    }));

  // Courses where prereqs are close (1 remaining)
  courses
    .filter(c =>
      !u.completed.includes(c.id) && !u.current.includes(c.id) &&
      c.prereqs.filter(p => !u.completed.includes(p)).length === 1
    )
    .slice(0, 2)
    .forEach(c => {
      const missing = c.prereqs.find(p => !u.completed.includes(p));
      notifs.push({
        type: 'warn',
        msg:  `Almost ready for <strong>${c.name}</strong> — finish ${missing} first`,
        tag:  c.id,
      });
    });

  if (!notifs.length) {
    notifs.push({
      type: 'info',
      msg:  'Use the <strong>Planner</strong> tab to generate your personalised roadmap.',
      tag:  'Tip',
    });
  }

  document.getElementById('notif-area').innerHTML = notifs.map((n, i) => `
    <div class="notif-item" style="animation-delay:${i * 50}ms">
      <div class="notif-dot ${n.type}"></div>
      <span class="notif-text">${n.msg}</span>
      ${n.tag ? `<span class="notif-tag">${n.tag}</span>` : ''}
    </div>`).join('');

  // Upcoming semester preview
  const available = courses.filter(c =>
    !u.completed.includes(c.id) && !u.current.includes(c.id) &&
    c.prereqs.every(p => u.completed.includes(p) || u.current.includes(p))
  );
  const { order } = topoSort(available);
  const preview = order.slice(0, 5).map(id => courses.find(c => c.id === id)).filter(Boolean);

  document.getElementById('upcoming-sem').innerHTML = preview.length
    ? `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
        ${preview.map(c => `
          <span class="course-chip">
            <i class="ti ti-book"></i>
            ${c.name}
            <span class="badge ${DIFF_COLOR[c.diff]}" style="margin-left:4px">${c.credits}cr</span>
          </span>`).join('')}
        <span style="font-size:12px;color:var(--text-muted);margin-left:4px">
          ${preview.reduce((a,c) => a + c.credits, 0)} total credits
        </span>
      </div>`
    : '<p style="color:var(--text-muted);font-size:13px">No upcoming courses available yet.</p>';
}

function notifHTML(type, msg) {
  const icons = {
    success: 'ti-check-circle',
    error:   'ti-x-circle',
    warn:    'ti-alert-triangle',
    info:    'ti-info-circle',
  };
  return `<div class="notif ${type}">
    <i class="ti ${icons[type] || 'ti-info-circle'}"></i>
    <span>${msg}</span>
  </div>`;
}