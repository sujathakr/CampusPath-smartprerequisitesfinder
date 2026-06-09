/**
 * concurrency.js — OS Process Synchronization demos
 * Enhanced: dynamic course selector for seat counter & waitlist
 */

let raceRunning = false;

function populateCourseSelects() {
  // Seat counter selector – all courses
  const seatSel = document.getElementById('seat-course-select');
  if (seatSel) {
    const prev = seatSel.value;
    seatSel.innerHTML = courses.map(c =>
      `<option value="${c.id}" ${c.id === prev ? 'selected' : ''}>${c.name} (${c.id})</option>`
    ).join('');
    if (!seatSel.value) seatSel.value = courses[0].id;
  }

  // Waitlist selector – courses that have any enrolled
  const waitSel = document.getElementById('waitlist-course-select');
  if (waitSel) {
    const prev = waitSel.value;
    waitSel.innerHTML = courses.map(c =>
      `<option value="${c.id}" ${c.id === prev ? 'selected' : ''}>${c.name} (${c.id})</option>`
    ).join('');
    if (!waitSel.value) waitSel.value = courses[0].id;
  }
}

function renderSeats() {
  const seatSel  = document.getElementById('seat-course-select');
  const courseId = seatSel ? seatSel.value : (courses[0] && courses[0].id);
  const c        = courses.find(x => x.id === courseId) || courses[0];
  if (!c) return;

  const taken = c.enrolled;
  const avail = c.seats - taken;
  const pct   = Math.round((taken / c.seats) * 100);

  const dots = Array.from({ length: c.seats }, (_, i) =>
    `<div class="seat-dot${i < taken ? ' taken' : ''}"></div>`
  ).join('');

  document.getElementById('seat-display').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <span style="font-size:13px;color:var(--text-secondary)">${c.name}</span>
      <span class="badge ${avail < 5 ? 'red' : avail < 15 ? 'amber' : 'green'}">${taken}/${c.seats} taken</span>
    </div>
    <div class="progress-bar" style="margin-bottom:8px">
      <div class="progress-fill" style="width:${pct}%"></div>
    </div>
    <div class="seat-vis">${dots}</div>
    <div style="font-size:11px;color:var(--text-muted);margin-top:6px">
      ${avail} seat${avail !== 1 ? 's' : ''} available &nbsp;·&nbsp; Difficulty: <span class="badge ${DIFF_COLOR[c.diff]}">${c.diff}</span>
    </div>`;
}

function runRace() {
  if (raceRunning) return;
  raceRunning = true;

  const n         = Math.min(parseInt(document.getElementById('num-students').value) || 10, 50);
  let seatCount   = 20;
  const results   = [];
  const visCount  = Math.min(n, 8);

  document.getElementById('conc-status').innerHTML =
    notifHTML('warn', 'Running WITHOUT synchronization — race condition active!');

  document.getElementById('thread-viz').innerHTML = Array.from({ length: visCount }, (_, i) => `
    <div class="thread-row">
      <div class="thread-label">Student ${i + 1}</div>
      <div class="thread-bar waiting" id="tbar-${i}">Waiting</div>
    </div>`).join('');

  Array.from({ length: visCount }).forEach((_, i) => {
    setTimeout(() => {
      const bar = document.getElementById('tbar-' + i);
      if (bar) { bar.className = 'thread-bar running'; bar.textContent = 'Reading…'; }

      const readValue = seatCount;

      setTimeout(() => {
        const corrupt = Math.random() > 0.5;
        seatCount = corrupt
          ? readValue - 1 + Math.floor(Math.random() * 2)
          : readValue - 1;

        results.push(seatCount);
        if (bar) { bar.className = 'thread-bar done'; bar.textContent = `Done (seats: ${seatCount})`; }

        if (results.length === visCount) {
          raceRunning = false;
          document.getElementById('conc-status').innerHTML +=
            notifHTML('error', `Race condition! Expected ~${20 - visCount}, got ${seatCount} — data corrupted.`);
        }
      }, 200 + Math.random() * 400);
    }, Math.random() * 300);
  });
}

function runSafe() {
  if (raceRunning) return;
  raceRunning = true;

  const n        = Math.min(parseInt(document.getElementById('num-students').value) || 10, 50);
  let seatCount  = 20;
  let locked     = false;
  const queue    = [];
  const visCount = Math.min(n, 8);

  document.getElementById('conc-status').innerHTML =
    notifHTML('info', 'Running WITH mutex synchronization — safe!');

  document.getElementById('thread-viz').innerHTML = Array.from({ length: visCount }, (_, i) => `
    <div class="thread-row">
      <div class="thread-label">Student ${i + 1}</div>
      <div class="thread-bar waiting" id="tbar2-${i}">Queued</div>
    </div>`).join('');

  function processNext() {
    if (!queue.length) { raceRunning = false; return; }
    const { i } = queue.shift();
    locked = true;

    const bar = document.getElementById('tbar2-' + i);
    if (bar) { bar.className = 'thread-bar running'; bar.textContent = '🔒 Locked'; }

    setTimeout(() => {
      if (seatCount > 0) {
        seatCount--;
        if (bar) { bar.className = 'thread-bar done'; bar.textContent = `✓ Registered (${seatCount} left)`; }
      } else {
        if (bar) { bar.className = 'thread-bar locked'; bar.textContent = '✗ Full — Waitlisted'; }
      }
      locked = false;
      processNext();
    }, 200 + Math.random() * 200);
  }

  Array.from({ length: visCount }).forEach((_, i) => {
    setTimeout(() => {
      queue.push({ i });
      if (!locked) processNext();
    }, i * 100);
  });
}

/*function simulateDeadlock() {
  document.getElementById('deadlock-viz').innerHTML = `
    ${notifHTML('error', 'Deadlock simulated — circular wait!')}
    <div style="font-size:13px;line-height:2.4;color:var(--text-secondary);margin-top:10px;
                background:var(--bg-base);padding:12px;border-radius:10px;
                border:0.5px solid var(--border)">
      🧑 <strong style="color:var(--text-primary)">Student A:</strong> acquired lock on
         <span class="badge blue">Resource X</span> → waiting for
         <span class="badge amber">Resource Y</span><br>
      🧑 <strong style="color:var(--text-primary)">Student B:</strong> acquired lock on
         <span class="badge amber">Resource Y</span> → waiting for
         <span class="badge blue">Resource X</span><br>
      <span style="color:var(--danger);font-weight:500">
        ⚠ Both threads block forever — neither can proceed!
      </span>
    </div>`;
}

function resolveDeadlock() {
  document.getElementById('deadlock-viz').innerHTML = `
    ${notifHTML('success', 'Deadlock resolved — consistent lock ordering enforced')}
    <div style="font-size:13px;line-height:2.4;color:var(--text-secondary);margin-top:10px;
                background:var(--bg-base);padding:12px;border-radius:10px;
                border:0.5px solid var(--border)">
      <strong style="color:var(--text-primary)">Prevention strategy:</strong>
      always acquire locks in the same fixed order (X before Y).<br>
      🧑 <strong style="color:var(--text-primary)">Student A:</strong>
         acquires X → acquires Y → ✓ Done, releases both<br>
      🧑 <strong style="color:var(--text-primary)">Student B:</strong>
         waits for X (held by A) → acquires after A releases → ✓ Done
    </div>`;
}*/

function renderWaitlist() {
  const waitSel  = document.getElementById('waitlist-course-select');
  const courseId = waitSel ? waitSel.value : 'CS301';
  const c        = courses.find(x => x.id === courseId) || courses[1];
  if (!c) return;

  // Simulate 3 waitlisted students
  const waiting = ['STU2024010', 'STU2024011', 'STU2024012','STU2024014'];
  const avail   = c.seats - c.enrolled;

  document.getElementById('waitlist-display').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <span style="font-size:13px;color:var(--text-secondary)">${c.name}</span>
      <div style="display:flex;gap:6px">
        <span class="badge ${avail === 0 ? 'red' : 'green'}">${c.enrolled}/${c.seats} seats</span>
        <span class="badge amber">${waiting.length} waiting</span>
      </div>
    </div>
    ${waiting.map((sid, i) => `
      <div style="display:flex;align-items:center;gap:10px;padding:9px 0;
                  border-bottom:0.5px solid var(--border)">
        <span class="badge amber" style="min-width:28px;justify-content:center">#${i + 1}</span>
        <span style="font-size:13px;font-family:'JetBrains Mono',monospace;color:var(--text-secondary)">${sid}</span>
        <button class="btn sm success" style="margin-left:auto"
                onclick="admitFromWaitlist('${sid}','${c.id}')">
          <i class="ti ti-user-check"></i> Admit
        </button>
      </div>`).join('')}`;
}

function admitFromWaitlist(studentId, courseId) {
  const c = courses.find(x => x.id === courseId);
  if (c && c.enrolled < c.seats) {
    c.enrolled++;
    document.getElementById('conc-status').innerHTML =
      notifHTML('success', `${studentId} admitted to ${c.name} (${courseId})! Seat count updated.`);
    renderSeats();
    renderWaitlist();
  } else {
    document.getElementById('conc-status').innerHTML =
      notifHTML('error', `No seats available in ${courseId}.`);
  }
}

function renderConcurrency() {
  populateCourseSelects();
  renderSeats();
  renderWaitlist();
  document.getElementById('conc-status').innerHTML = '';
  document.getElementById('thread-viz').innerHTML  = '';
  document.getElementById('deadlock-viz').innerHTML = '';
}