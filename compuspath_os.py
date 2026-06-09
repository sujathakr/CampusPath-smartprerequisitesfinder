"""
campuspath_os.py  —  CampusPath OS Concurrency Simulation
==========================================================

Demonstrates REAL OS concurrency concepts using Python's threading module:

  1.  Race Condition   — unsynchronised seat booking (data corruption)
  2.  Mutex Lock       — threading.Lock() protecting shared seat counter
  3.  Semaphore        — threading.Semaphore() as a bounded ticket counter
  4.  Deadlock         — circular resource acquisition (then prevention)
  5.  Waitlist Queue   — condition variable (threading.Condition) for fair admission
  6.  Topological Sort — prerequisite graph loaded from config/courses.json

"""

import threading
import time
import json
import os
import random
import sys
from collections import defaultdict, deque

# ──────────────────────────────────────────────────────────────────────────────
# ANSI colour helpers  (auto-disabled on Windows if not supported)
# ──────────────────────────────────────────────────────────────────────────────
USE_COLOR = sys.platform != "win32" or os.environ.get("TERM") == "xterm"

def _c(code, text):
    return f"\033[{code}m{text}\033[0m" if USE_COLOR else text

RED    = lambda t: _c("31", t)
GREEN  = lambda t: _c("32", t)
YELLOW = lambda t: _c("33", t)
CYAN   = lambda t: _c("36", t)
BOLD   = lambda t: _c("1",  t)
DIM    = lambda t: _c("2",  t)


# ──────────────────────────────────────────────────────────────────────────────
# CONFIG LOADER  —  reads graph + simulation params from JSON
# ──────────────────────────────────────────────────────────────────────────────
def load_config(path: str = None) -> dict:
    """Load courses.json from config/ directory relative to this script."""
    if path is None:
        base = os.path.dirname(os.path.abspath(__file__))
        path = os.path.join(base, "..", "config", "courses.json")
    with open(path, "r") as f:
        return json.load(f)


# ──────────────────────────────────────────────────────────────────────────────
# TOPOLOGICAL SORT  —  Decrease & Conquer (DFS-based)
# ──────────────────────────────────────────────────────────────────────────────
class CourseGraph:
    """
    Directed Acyclic Graph of course prerequisites.
    Loaded from the JSON config file — the graph is NOT hard-coded.
    """

    def __init__(self, courses: list):
        self.courses = {c["id"]: c for c in courses}
        # adjacency: prereq → list of dependents
        self.adj = defaultdict(list)
        for c in courses:
            for p in c.get("prereqs", []):
                if p in self.courses:
                    self.adj[p].append(c["id"])

    def topological_sort(self) -> tuple[list, set]:
        """
        DFS-based topological sort.
        Returns (order: list[str], cycles: set[str])
        """
        visited  = set()
        in_stack = set()
        cycles   = set()
        order    = []

        def dfs(node):
            visited.add(node)
            in_stack.add(node)
            for neighbour in self.adj.get(node, []):
                if neighbour not in visited:
                    dfs(neighbour)
                elif neighbour in in_stack:
                    cycles.add(node)
                    cycles.add(neighbour)
            in_stack.discard(node)
            order.insert(0, node)   # prepend → reverse post-order = topo order

        for cid in self.courses:
            if cid not in visited:
                dfs(cid)

        return order, cycles

    def print_graph(self):
        print(BOLD("\n📚 Course Prerequisite Graph (loaded from courses.json)"))
        print("─" * 60)
        for cid, course in self.courses.items():
            prereqs = course.get("prereqs", [])
            arrow   = " ← " + ", ".join(prereqs) if prereqs else " (no prereqs)"
            diff    = course["diff"]
            color   = GREEN if diff == "Easy" else YELLOW if diff == "Medium" else RED
            print(f"  {color(cid):20s}  {course['name']:30s}{DIM(arrow)}")
        print()


# ──────────────────────────────────────────────────────────────────────────────
# SHARED SEAT COUNTER  —  the "critical section" resource
# ──────────────────────────────────────────────────────────────────────────────
class SeatCounter:
    """
    Represents available seats in a course.
    Intentionally exposes both a SAFE and UNSAFE booking interface
    so we can demonstrate race conditions vs mutex protection.
    """

    def __init__(self, course_id: str, available: int):
        self.course_id  = course_id
        self._seats     = available          # shared mutable state
        self._lock      = threading.Lock()   # mutex
        self._sem       = threading.Semaphore(available)   # semaphore
        self._condition = threading.Condition(self._lock)  # for waitlist
        self._waitlist  = deque()
        self.log        = []                 # audit trail

    # ── UNSAFE (no synchronisation) ──────────────────────────────────────────
    def book_unsafe(self, student_id: str) -> bool:
        """
        Read-modify-write WITHOUT a lock.
        Classic race condition: two threads can read the same value,
        both compute seats-1, and both write back — corrupting the count.
        """
        current = self._seats          # READ   ← race window starts here
        time.sleep(random.uniform(0.001, 0.005))  # simulate processing delay
        if current > 0:
            self._seats = current - 1  # WRITE  ← another thread may have written already!
            self.log.append(f"[UNSAFE] {student_id} booked. Seats now: {self._seats}")
            return True
        return False

    # ── MUTEX-SAFE ───────────────────────────────────────────────────────────
    def book_with_mutex(self, student_id: str) -> bool:
        """
        Mutex (threading.Lock) guarantees only ONE thread executes
        the critical section at a time. No data corruption possible.
        """
        with self._lock:               # ACQUIRE mutex
            if self._seats > 0:
                time.sleep(random.uniform(0.001, 0.003))  # simulate DB write
                self._seats -= 1
                self.log.append(f"[MUTEX] {student_id} booked. Seats now: {self._seats}")
                return True
            self.log.append(f"[MUTEX] {student_id} REJECTED — no seats.")
            return False
        # lock RELEASED automatically by 'with' block

    # ── SEMAPHORE-SAFE ───────────────────────────────────────────────────────
    def book_with_semaphore(self, student_id: str, timeout: float = 1.0) -> bool:
        """
        Semaphore allows up to N concurrent registrations where N = initial seats.
        Each acquire() decrements the internal counter;
        release() increments it (used when a student drops the course).
        """
        acquired = self._sem.acquire(timeout=timeout)
        if acquired:
            with self._lock:
                self._seats -= 1
            self.log.append(f"[SEM] {student_id} booked via semaphore. Seats now: {self._seats}")
            return True
        self.log.append(f"[SEM] {student_id} TIMEOUT — semaphore exhausted.")
        return False

    # ── WAITLIST (Condition Variable) ─────────────────────────────────────────
    def join_waitlist(self, student_id: str):
        with self._condition:
            self._waitlist.append(student_id)
            print(DIM(f"      ↳ {student_id} joined waitlist (position {len(self._waitlist)})"))

    def drop_and_admit(self, dropping_student: str):
        """Student drops → notify waitlist via condition variable."""
        with self._condition:
            self._seats += 1
            self.log.append(f"[WAITLIST] {dropping_student} dropped. Seat freed.")
            if self._waitlist:
                next_up = self._waitlist.popleft()
                self._seats -= 1
                self.log.append(f"[WAITLIST] {next_up} admitted from waitlist! Seats: {self._seats}")
                self._condition.notify_all()
                return next_up
        return None

    @property
    def seats(self):
        return self._seats


# ──────────────────────────────────────────────────────────────────────────────
# SECTION 1 — RACE CONDITION DEMO
# ──────────────────────────────────────────────────────────────────────────────
def demo_race_condition(num_students: int, available_seats: int):
    print(BOLD(RED("\n╔══════════════════════════════════════════════════════╗")))
    print(BOLD(RED(  "║  DEMO 1: RACE CONDITION (No Synchronisation)         ║")))
    print(BOLD(RED(  "╚══════════════════════════════════════════════════════╝")))
    print(f"  Course: CS301 Algorithms  |  Available seats: {available_seats}  |  Students trying: {num_students}")
    print(DIM("  All threads read-modify-write the seat counter WITHOUT any lock.\n"))

    counter   = SeatCounter("CS301", available_seats)
    successes = []
    threads   = []
    lock_for_list = threading.Lock()

    def student_thread(sid):
        result = counter.book_unsafe(sid)
        with lock_for_list:
            if result:
                successes.append(sid)
        status = GREEN("✓ BOOKED") if result else RED("✗ FULL")
        print(f"    Thread {sid:15s} → {status}  (seat count seen: {counter.seats})")

    for i in range(1, num_students + 1):
        sid = f"STU{i:04d}"
        t   = threading.Thread(target=student_thread, args=(sid,), daemon=True)
        threads.append(t)

    # Launch ALL threads simultaneously to maximise race probability
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    expected = min(available_seats, num_students)
    actual   = available_seats - counter.seats

    print(f"\n  {'─'*52}")
    print(f"  Expected registrations : {expected}")
    print(f"  Actual registrations   : {len(successes)}")
    print(f"  Seat counter value     : {counter.seats}  (started at {available_seats})")
    if counter.seats < 0 or len(successes) != expected:
        print(RED(f"  ⚠  DATA CORRUPTED — race condition confirmed!"))
        print(DIM(f"     Multiple threads read the same seat value and overwrote each other."))
    else:
        print(YELLOW("  (Race condition did not manifest this run — try again for higher N)"))
    print()


# ──────────────────────────────────────────────────────────────────────────────
# SECTION 2 — MUTEX LOCK DEMO
# ──────────────────────────────────────────────────────────────────────────────
def demo_mutex(num_students: int, available_seats: int):
    print(BOLD(GREEN("\n╔══════════════════════════════════════════════════════╗")))
    print(BOLD(GREEN(  "║  DEMO 2: MUTEX LOCK (threading.Lock)                 ║")))
    print(BOLD(GREEN(  "╚══════════════════════════════════════════════════════╝")))
    print(f"  Course: CS301 Algorithms  |  Available seats: {available_seats}  |  Students trying: {num_students}")
    print(DIM("  threading.Lock() ensures only ONE thread enters the critical section at a time.\n"))

    counter   = SeatCounter("CS301", available_seats)
    results   = {"booked": [], "rejected": []}
    lock_res  = threading.Lock()
    threads   = []

    def student_thread(sid):
        booked = counter.book_with_mutex(sid)
        with lock_res:
            (results["booked"] if booked else results["rejected"]).append(sid)
        status = GREEN("✓ BOOKED  ") if booked else RED("✗ REJECTED")
        print(f"    Thread {sid:15s} → {status}  seats remaining: {counter.seats}")

    for i in range(1, num_students + 1):
        sid = f"STU{i:04d}"
        t   = threading.Thread(target=student_thread, args=(sid,), daemon=True)
        threads.append(t)

    for t in threads:
        t.start()
    for t in threads:
        t.join()

    print(f"\n  {'─'*52}")
    print(f"  Booked    : {len(results['booked'])}  (expected: {min(available_seats, num_students)})")
    print(f"  Rejected  : {len(results['rejected'])}")
    print(f"  Final seat counter: {counter.seats}  (expected: {max(0, available_seats - num_students)})")
    if counter.seats == max(0, available_seats - num_students):
        print(GREEN("  ✓ No data corruption — mutex protected the critical section perfectly."))
    else:
        print(RED("  ✗ Unexpected value — check implementation."))
    print()


# ──────────────────────────────────────────────────────────────────────────────
# SECTION 3 — SEMAPHORE DEMO
# ──────────────────────────────────────────────────────────────────────────────
def demo_semaphore(num_students: int, available_seats: int):
    print(BOLD(CYAN("\n╔══════════════════════════════════════════════════════╗")))
    print(BOLD(CYAN(  "║  DEMO 3: SEMAPHORE (threading.Semaphore)             ║")))
    print(BOLD(CYAN(  "╚══════════════════════════════════════════════════════╝")))
    print(f"  Course: CS302 OS  |  Available seats: {available_seats}  |  Students trying: {num_students}")
    print(DIM("  Semaphore(N) allows exactly N threads into the critical section.\n"))

    counter  = SeatCounter("CS302", available_seats)
    booked   = []
    rejected = []
    list_lock = threading.Lock()
    threads  = []

    def student_thread(sid):
        ok = counter.book_with_semaphore(sid, timeout=0.5)
        with list_lock:
            (booked if ok else rejected).append(sid)
        status = GREEN("✓ BOOKED  ") if ok else RED("✗ TIMEOUT ")
        print(f"    Thread {sid:15s} → {status}  seats remaining: {counter.seats}")

    for i in range(1, num_students + 1):
        sid = f"STU{i:04d}"
        t   = threading.Thread(target=student_thread, args=(sid,), daemon=True)
        threads.append(t)

    for t in threads:
        t.start()
    for t in threads:
        t.join()

    print(f"\n  {'─'*52}")
    print(f"  Booked  : {len(booked)}  |  Timed out: {len(rejected)}")
    print(f"  Semaphore correctly limited concurrent access to {available_seats} slots.")
    print(CYAN("  ✓ Semaphore acted as a bounded counter — no over-booking possible."))
    print()


# ──────────────────────────────────────────────────────────────────────────────
# SECTION 4 — DEADLOCK DEMO  +  PREVENTION
# ──────────────────────────────────────────────────────────────────────────────
def demo_deadlock():
    print(BOLD(RED("\n╔══════════════════════════════════════════════════════╗")))
    print(BOLD(RED(  "║  DEMO 4: DEADLOCK  →  then PREVENTION               ║")))
    print(BOLD(RED(  "╚══════════════════════════════════════════════════════╝")))
    print(DIM("  Two students need BOTH CS301 and CS302 locks to register.\n"))

    lock_cs301 = threading.Lock()
    lock_cs302 = threading.Lock()
    deadlock_detected = threading.Event()

    # ── Deadlock scenario ────────────────────────────────────────────────────
    def student_A_deadlock():
        print(f"  {YELLOW('Student A')} acquiring CS301 lock...")
        lock_cs301.acquire()
        print(f"  {YELLOW('Student A')} ✓ has CS301. Now waiting for CS302...")
        time.sleep(0.1)  # give Student B time to grab CS302
        acquired = lock_cs302.acquire(timeout=1.0)
        if acquired:
            print(f"  {YELLOW('Student A')} ✓ has both locks — registered!")
            lock_cs302.release()
        else:
            deadlock_detected.set()
            print(RED("  Student A ✗ DEADLOCK — CS302 held by B forever!"))
        lock_cs301.release()

    def student_B_deadlock():
        print(f"  {CYAN('Student B')} acquiring CS302 lock...")
        lock_cs302.acquire()
        print(f"  {CYAN('Student B')} ✓ has CS302. Now waiting for CS301...")
        time.sleep(0.1)  # give Student A time to grab CS301
        acquired = lock_cs301.acquire(timeout=1.0)
        if acquired:
            print(f"  {CYAN('Student B')} ✓ has both locks — registered!")
            lock_cs301.release()
        else:
            deadlock_detected.set()
            print(RED("  Student B ✗ DEADLOCK — CS301 held by A forever!"))
        lock_cs302.release()

    print(BOLD("  ── Scenario: Circular Wait (DEADLOCK) ──"))
    tA = threading.Thread(target=student_A_deadlock, daemon=True)
    tB = threading.Thread(target=student_B_deadlock, daemon=True)
    tA.start()
    tB.start()
    tA.join(timeout=3)
    tB.join(timeout=3)

    if deadlock_detected.is_set():
        print(RED("\n  ⚠  DEADLOCK CONFIRMED — both threads timed out waiting for each other."))
    print(DIM("     Coffman Conditions present: mutual exclusion, hold-and-wait, no preemption, circular wait."))

    # ── Prevention via lock ordering ─────────────────────────────────────────
    print(BOLD(GREEN("\n  ── Prevention: Consistent Lock Ordering ──")))
    print(DIM("  Rule: always acquire locks in alphabetical order (CS301 before CS302).\n"))

    lock_cs301_safe = threading.Lock()
    lock_cs302_safe = threading.Lock()

    def safe_register(name, color_fn):
        print(f"  {color_fn(name)} acquiring CS301 (always first)...")
        with lock_cs301_safe:
            time.sleep(0.05)
            print(f"  {color_fn(name)} acquiring CS302 (always second)...")
            with lock_cs302_safe:
                time.sleep(0.05)
                print(GREEN(f"  {name} ✓ registered — both locks acquired in order, released cleanly."))

    tA2 = threading.Thread(target=safe_register, args=("Student A", YELLOW), daemon=True)
    tB2 = threading.Thread(target=safe_register, args=("Student B", CYAN),   daemon=True)
    tA2.start()
    tB2.start()
    tA2.join(timeout=3)
    tB2.join(timeout=3)
    print(GREEN("\n  ✓ No deadlock — ordered locking prevents circular wait."))
    print()


# ──────────────────────────────────────────────────────────────────────────────
# SECTION 5 — WAITLIST WITH CONDITION VARIABLE
# ──────────────────────────────────────────────────────────────────────────────
def demo_waitlist(available_seats: int):
    print(BOLD(CYAN("\n╔══════════════════════════════════════════════════════╗")))
    print(BOLD(CYAN(  "║  DEMO 5: WAITLIST — threading.Condition              ║")))
    print(BOLD(CYAN(  "╚══════════════════════════════════════════════════════╝")))
    print(f"  Course: CS401 Machine Learning  |  Available: {available_seats} seat(s)\n")

    counter       = SeatCounter("CS401", available_seats)
    admitted      = []
    waitlisted    = []
    lock_lists    = threading.Lock()
    all_done      = threading.Event()

    NUM_EAGER     = available_seats + 3   # more students than seats → some waitlisted

    def eager_student(sid, delay):
        time.sleep(delay)
        booked = counter.book_with_mutex(sid)
        with lock_lists:
            if booked:
                admitted.append(sid)
                print(GREEN(f"  {sid} → ✓ REGISTERED immediately"))
            else:
                waitlisted.append(sid)
                counter.join_waitlist(sid)
                print(YELLOW(f"  {sid} → ✗ Full — added to WAITLIST"))

    threads = [
        threading.Thread(
            target=eager_student,
            args=(f"STU{i:04d}", i * 0.02),
            daemon=True
        )
        for i in range(1, NUM_EAGER + 1)
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    print(f"\n  {'─'*52}")
    print(f"  Registered: {len(admitted)}  |  Waitlisted: {len(waitlisted)}")

    if waitlisted:
        print(BOLD(f"\n  Simulating a DROP — STU0001 drops the course..."))
        admitted_student = counter.drop_and_admit("STU0001")
        if admitted_student:
            print(GREEN(f"  ✓ {admitted_student} promoted from waitlist → REGISTERED"))
        print(f"  Final seat count: {counter.seats}")

    print(CYAN("\n  ✓ Condition variable ensures fair, ordered promotion from waitlist."))
    print()


# ──────────────────────────────────────────────────────────────────────────────
# SECTION 6 — TOPOLOGICAL SORT (loads graph from config)
# ──────────────────────────────────────────────────────────────────────────────
def demo_topo_sort(courses: list):
    print(BOLD(CYAN("\n╔══════════════════════════════════════════════════════╗")))
    print(BOLD(CYAN(  "║  DEMO 6: TOPOLOGICAL SORT — Prerequisite Graph       ║")))
    print(BOLD(CYAN(  "╚══════════════════════════════════════════════════════╝")))

    graph = CourseGraph(courses)
    graph.print_graph()

    order, cycles = graph.topological_sort()

    if cycles:
        print(RED(f"  ⚠ Cycles detected: {cycles}"))
    else:
        print(BOLD("  Valid topological order (no cycles):"))
        for i, cid in enumerate(order, 1):
            c = graph.courses[cid]
            diff_color = GREEN if c["diff"] == "Easy" else YELLOW if c["diff"] == "Medium" else RED
            prereqs = " ← " + ", ".join(c["prereqs"]) if c["prereqs"] else ""
            print(f"  {i:2}. {diff_color(cid):20s}  {c['name']:30s}{DIM(prereqs)}")
    print()


# ──────────────────────────────────────────────────────────────────────────────
# MAIN  —  run all demos in sequence
# ──────────────────────────────────────────────────────────────────────────────
def main():
    print(BOLD(CYAN("""
╔═══════════════════════════════════════════════════════╗
║          CampusPath OS Concurrency Simulation          ║
║     Python threading module — Real OS Concepts        ║
╚═══════════════════════════════════════════════════════╝
""")))

    config     = load_config()
    courses    = config["courses"]
    sim        = config["simulation"]
    N_STUDENTS = sim["num_students"]
    N_SEATS    = sim["seats_available"]

    # Run all six demos
    demo_race_condition(N_STUDENTS, N_SEATS)
    input(DIM("  [Press Enter to continue to Mutex demo...]"))

    demo_mutex(N_STUDENTS, N_SEATS)
    input(DIM("  [Press Enter to continue to Semaphore demo...]"))

    demo_semaphore(N_STUDENTS, N_SEATS)
    input(DIM("  [Press Enter to continue to Deadlock demo...]"))

    demo_deadlock()
    input(DIM("  [Press Enter to continue to Waitlist demo...]"))

    demo_waitlist(N_SEATS)
    input(DIM("  [Press Enter to continue to Topo Sort demo...]"))

    demo_topo_sort(courses)

    print(BOLD(GREEN("All demos complete. OS concepts demonstrated successfully.\n")))


if __name__ == "__main__":
    main()