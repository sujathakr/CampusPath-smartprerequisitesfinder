/**
 * courses.js — Courses tab rendering
 */

const DIFF_COLOR = { Easy: 'green', Medium: 'amber', Hard: 'red' };

function renderCourses() {
  const u    = users[currentUser];
  const q    = (document.getElementById('search-box')  || {}).value || '';
  const diff = (document.getElementById('filter-diff') || {}).value || '';

  const list = courses.filter(c =>
    (!q    || c.name.toLowerCase().includes(q.toLowerCase()) || c.id.toLowerCase().includes(q.toLowerCase())) &&
    (!diff || c.diff === diff)
  );

  if (!list.length) {
    document.getElementById('courses-table').innerHTML =
      '<p style="color:var(--gray-400);padding:1rem 0">No courses match your search.</p>';
    return;
  }

  const rows = list.map(c => {
    const avail   = c.seats - c.enrolled;
    const seatCls = avail < 5 ? 'red' : avail < 15 ? 'amber' : 'green';

    let statusBadge;
    if      (u.completed.includes(c.id)) statusBadge = '<span class="badge green">Completed</span>';
    else if (u.current.includes(c.id))   statusBadge = '<span class="badge blue">Enrolled</span>';
    else if (c.prereqs.every(p => u.completed.includes(p)))
                                         statusBadge = '<span class="badge gray">Available</span>';
    else                                 statusBadge = '<span class="badge amber">Prereqs Needed</span>';

    return `
      <tr>
        <td class="mono">${c.id}</td>
        <td><strong style="font-weight:500">${c.name}</strong></td>
        <td>${c.credits}</td>
        <td><span class="badge ${DIFF_COLOR[c.diff]}">${c.diff}</span></td>
        <td style="font-size:12px;color:var(--gray-500)">${c.prereqs.join(', ') || 'None'}</td>
        <td><span class="badge ${seatCls}">${avail}/${c.seats}</span></td>
        <td>${statusBadge}</td>
      </tr>`;
  }).join('');

  document.getElementById('courses-table').innerHTML = `
    <table>
      <thead>
        <tr>
          <th>ID</th><th>Course Name</th><th>Credits</th>
          <th>Level</th><th>Prerequisites</th><th>Seats</th><th>Status</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}