/**
 * algorithms.js — Core DAA implementations
 * Topological Sort (DFS/Decrease-and-Conquer) + Cycle Detection + Semester Grouping
 */

function topoSort(courseList) {
  const ids = new Set(courseList.map(c => c.id));

  const adj = {};
  ids.forEach(id => { adj[id] = []; });
  courseList.forEach(course => {
    course.prereqs
      .filter(p => ids.has(p))
      .forEach(prereq => adj[prereq].push(course.id));
  });

  const visited    = {};
  const inStack    = {};
  const cycleNodes = new Set();
  const stack      = [];
  const log        = [];

  function dfs(node) {
    visited[node] = true;
    inStack[node] = true;
    log.push(`→ Visiting: ${node}`);

    for (const neighbour of (adj[node] || [])) {
      if (!visited[neighbour]) {
        dfs(neighbour);
      } else if (inStack[neighbour]) {
        cycleNodes.add(neighbour);
        cycleNodes.add(node);
        log.push(`  ⚠ Cycle: ${node} ↔ ${neighbour}`);
      }
    }

    inStack[node] = false;
    stack.unshift(node);
    log.push(`  ✓ Finished: ${node}`);
  }

  courseList.forEach(course => {
    if (!visited[course.id]) dfs(course.id);
  });

  return { order: stack, cycles: cycleNodes, log };
}

function groupIntoSemesters(topoOrder, doneSoFar) {
  const MAX_COURSES = 4;
  const MAX_CREDITS = 18;

  const completed = new Set(doneSoFar);
  const semesters = [];
  let bucket = [];
  let bucketCredits = 0;
  let bucketHard    = 0;

  for (const id of topoOrder) {
    const course = courses.find(c => c.id === id);
    if (!course) continue;

    const prereqsMet = course.prereqs.every(p => completed.has(p));
    if (!prereqsMet) continue;

    const isHard = course.diff === 'Hard';
    const wouldExceedCourses = bucket.length >= MAX_COURSES;
    const wouldExceedCredits = bucketCredits + course.credits > MAX_CREDITS;
    const wouldExceedHard    = isHard && bucketHard >= 2;

    if (wouldExceedCourses || wouldExceedCredits || wouldExceedHard) {
      bucket.forEach(c => completed.add(c.id));
      semesters.push(bucket);
      bucket        = [];
      bucketCredits = 0;
      bucketHard    = 0;
    }

    bucket.push(course);
    bucketCredits += course.credits;
    if (isHard) bucketHard++;
  }

  if (bucket.length > 0) semesters.push(bucket);
  return semesters;
}

function wouldCreateCycle(existingIds, fromId, toId) {
  const tempCourse = { id: toId, prereqs: [fromId] };
  const subset = courses
    .filter(c => existingIds.includes(c.id))
    .map(c => (c.id === toId ? tempCourse : c));
  const { cycles } = topoSort(subset);
  return cycles.size > 0;
}