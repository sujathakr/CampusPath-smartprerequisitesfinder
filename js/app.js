/**
 * app.js — Tab switching and global initialization
 */

const TAB_RENDERERS = {
  dashboard:   () => renderDashboard(),
  courses:     () => renderCourses(),
  planner:     () => renderPlanner(),
  graph:       () => { drawGraph(graphMode || 'all'); },
  concurrency: () => renderConcurrency(),
  admin:       () => renderAdmin(),
};

function switchTab(name) {
  // Update panels
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('tab-' + name);
  if (panel) panel.classList.add('active');

  // Update nav buttons
  document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(b => {
    if (b.getAttribute('onclick') && b.getAttribute('onclick').includes(`'${name}'`)) {
      b.classList.add('active');
    } 
  });

  // Run renderer
  if (TAB_RENDERERS[name]) TAB_RENDERERS[name]();

  // Redraw graph on resize when switching to graph tab
  if (name === 'graph') {
    setTimeout(() => drawGraph(graphMode || 'all'), 50);
  }
}

// Allow Enter key on login form
document.addEventListener('DOMContentLoaded', () => {
  const loginPw = document.getElementById('login-pw');
  if (loginPw) loginPw.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });

  const loginId = document.getElementById('login-id');
  if (loginId) loginId.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });

  // Redraw graph on window resize
  window.addEventListener('resize', () => {
    if (currentUser && document.getElementById('tab-graph').classList.contains('active')) {
      drawGraph(graphMode || 'all');
    }
  });
});