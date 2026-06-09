/**
 * graph.js — Canvas prerequisite dependency graph + animated DFS log
 * Features: animated pulsing nodes, floating effect, glow on hover
 */

let graphMode   = 'all';
let dfsTimer    = null;
let animFrame   = null;
let graphPhase  = 0; // for animation
let graphNodes  = []; // cached for hover/animation

function drawGraph(mode) {
  graphMode = mode;

  // Highlight active button
  document.querySelectorAll('#graph-btn-group .btn').forEach(b => b.classList.remove('active-btn'));
  const btnMap = { all: 'gbtn-all', remaining: 'gbtn-remaining', completed: 'gbtn-completed' };
  const activeBtn = document.getElementById(btnMap[mode]);
  if (activeBtn) activeBtn.classList.add('active-btn');

  const canvas = document.getElementById('graph-canvas');
  if (!canvas) return;

  // Cancel previous animation loop
  if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }

  const W = canvas.offsetWidth || 800;
  const H = 460;
  canvas.width  = W;
  canvas.height = H;

  const u  = users[currentUser];
  let list = courses;
  if (mode === 'remaining') list = courses.filter(c => !u.completed.includes(c.id));
  if (mode === 'completed') list = courses.filter(c =>  u.completed.includes(c.id) || u.current.includes(c.id));

  const ids = list.map(c => c.id);
  const { order } = topoSort(list);

  // Compute levels
  const levelMap = {};
  order.forEach(id => {
    const c = list.find(x => x.id === id);
    if (!c) return;
    const maxPre = c.prereqs
      .filter(p => ids.includes(p))
      .reduce((a, p) => Math.max(a, (levelMap[p] || 0) + 1), 0);
    levelMap[id] = maxPre;
  });

  const levels = {};
  Object.entries(levelMap).forEach(([id, lv]) => {
    levels[lv] = levels[lv] || [];
    levels[lv].push(id);
  });
  const maxLv = Math.max(...Object.keys(levels).map(Number), 1);

  // Build nodes
  graphNodes = [];
  Object.entries(levels).forEach(([lv, lvIds]) => {
    const x = ((Number(lv)) / maxLv) * (W - 160) + 80;
    lvIds.forEach((id, i) => {
      const course = list.find(c => c.id === id);
      let color = '#6C63FF';
      if (u.completed.includes(id))    color = '#10B981';
      else if (u.current.includes(id)) color = '#F59E0B';

      graphNodes.push({
        id,
        name: course ? course.name : id,
        x,
        baseY: 50 + (i + 0.5) * ((H - 60) / lvIds.length),
        color,
        floatOffset: Math.random() * Math.PI * 2, // random phase for float
        pulseOffset: Math.random() * Math.PI * 2,
        hovered: false,
      });
    });
  });

  // Animate toggle
  const animEnabled = document.getElementById('anim-toggle');
  const doAnimate   = !animEnabled || animEnabled.checked;

  // Mouse hover detection
  canvas.onmousemove = (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    graphNodes.forEach(n => {
      const dy  = my - (n.baseY + Math.sin(graphPhase + n.floatOffset) * 4);
      const dx  = mx - n.x;
      n.hovered = Math.sqrt(dx*dx + dy*dy) < 24;
    });
    canvas.style.cursor = graphNodes.some(n => n.hovered) ? 'pointer' : 'default';
    if (!doAnimate) renderGraphStatic(canvas, list, ids);
  };
  canvas.onmouseleave = () => {
    graphNodes.forEach(n => n.hovered = false);
    canvas.style.cursor = 'default';
  };

  if (doAnimate) {
    const loop = (ts) => {
      graphPhase = ts / 1000;
      renderGraphFrame(canvas, list, ids);
      animFrame = requestAnimationFrame(loop);
    };
    animFrame = requestAnimationFrame(loop);
  } else {
    renderGraphStatic(canvas, list, ids);
  }
}

function renderGraphStatic(canvas, list, ids) {
  graphPhase = 0;
  renderGraphFrame(canvas, list, ids);
}

function renderGraphFrame(canvas, list, ids) {
  const ctx  = canvas.getContext('2d');
  const W    = canvas.width;
  const H    = canvas.height;
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const bgCol   = dark ? '#0F1525' : '#F8FAFF';
  const edgeCol = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
  const textCol = dark ? '#F1F5FF' : '#0F172A';

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgCol;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Resolve animated y positions
  const posMap = {};
  graphNodes.forEach(n => {
    posMap[n.id] = {
      x: n.x,
      y: n.baseY + Math.sin(graphPhase + n.floatOffset) * 5,
    };
  });

  // Draw edges
  list.forEach(c => {
    c.prereqs.filter(p => ids.includes(p)).forEach(p => {
      const from = posMap[p];
      const to   = posMap[c.id];
      if (!from || !to) return;

      // Gradient edge
      const grad = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
      grad.addColorStop(0, 'rgba(108,99,255,0.2)');
      grad.addColorStop(1, 'rgba(34,211,238,0.2)');

      ctx.beginPath();
      ctx.strokeStyle = grad;
      ctx.lineWidth   = 1.5;

      // Curved path
      const cx = (from.x + to.x) / 2;
      const cy = (from.y + to.y) / 2 - 20;
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(cx, cy, to.x, to.y);
      ctx.stroke();

      // Arrowhead
      const dx = to.x - cx, dy = to.y - cy;
      const len = Math.sqrt(dx*dx + dy*dy) || 1;
      const nx = dx/len, ny = dy/len;
      const tx = -ny, ty = nx;
      const ax = to.x - nx*22, ay = to.y - ny*22;

      ctx.beginPath();
      ctx.fillStyle = 'rgba(108,99,255,0.5)';
      ctx.moveTo(ax + tx*5, ay + ty*5);
      ctx.lineTo(ax - tx*5, ay - ty*5);
      ctx.lineTo(to.x - nx*10, to.y - ny*10);
      ctx.fill();
    });
  });

  // Draw nodes
  graphNodes.forEach(n => {
    const pos  = posMap[n.id];
    if (!pos) return;

    const radius = n.hovered ? 26 : 22;
    const pulse  = Math.sin(graphPhase * 2 + n.pulseOffset) * 0.5 + 0.5;

    // Outer glow ring (animated)
    if (n.hovered || true) {
      const glowR  = radius + 6 + pulse * 5;
      const grad   = ctx.createRadialGradient(pos.x, pos.y, radius, pos.x, pos.y, glowR + 4);
      grad.addColorStop(0, n.color + (n.hovered ? '55' : '22'));
      grad.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, glowR + 4, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Node fill
    const nodeFill = ctx.createRadialGradient(pos.x - 4, pos.y - 4, 2, pos.x, pos.y, radius);
    nodeFill.addColorStop(0, n.color + 'DD');
    nodeFill.addColorStop(1, n.color + '44');
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = nodeFill;
    ctx.fill();

    // Node border
    ctx.strokeStyle = n.hovered ? n.color : n.color + '88';
    ctx.lineWidth   = n.hovered ? 2.5 : 1.5;
    ctx.stroke();

    // ID label
    ctx.fillStyle    = n.hovered ? '#fff' : textCol;
    ctx.font         = `bold ${n.hovered ? 9 : 8}px 'JetBrains Mono', monospace`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(n.id, pos.x, pos.y);

    // Tooltip on hover
    if (n.hovered && n.name) {
      const pad  = 8;
      const tw   = ctx.measureText(n.name).width + pad * 2 + 30;
      const th   = 24;
      const tx   = Math.min(Math.max(pos.x - tw / 2, 4), W - tw - 4);
      const ty   = pos.y - radius - th - 8;

      ctx.fillStyle    = dark ? 'rgba(20,27,46,0.95)' : 'rgba(255,255,255,0.95)';
      ctx.strokeStyle  = n.color + '80';
      ctx.lineWidth    = 1;
      roundRect(ctx, tx, ty, tw, th, 6);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle    = n.color;
      ctx.font         = '12px "DM Sans", sans-serif';
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.name, tx + tw / 2, ty + th / 2);
    }
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function runDFS() {
  if (dfsTimer) { clearInterval(dfsTimer); dfsTimer = null; }

  const u         = users[currentUser];
  const remaining = courses.filter(c => !u.completed.includes(c.id));
  const { order, cycles, log } = topoSort(remaining);

  const logCard = document.getElementById('dfs-log');
  logCard.style.display = 'block';
  const out = document.getElementById('dfs-output');
  out.textContent = '';

  const lines = [...log];
  if (cycles.size > 0) lines.unshift(`⚠ CYCLE DETECTED in: ${[...cycles].join(', ')}\n`);
  lines.push('');
  lines.push('── Topological Order (Decrease & Conquer) ──');
  lines.push(order.join(' → '));

  let i = 0;
  dfsTimer = setInterval(() => {
    if (i >= lines.length) { clearInterval(dfsTimer); dfsTimer = null; return; }
    out.textContent += lines[i] + '\n';
    out.scrollTop    = out.scrollHeight;
    i++;
  }, 55);
}