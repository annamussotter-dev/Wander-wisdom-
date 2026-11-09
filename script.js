/* Wander Wisdom — map of wisdom
 *
 * EXAMPLE entries below. Replace them with real answers from the journal
 * (with each person's permission), then set `example: false`.
 *
 * x / y are positions on the 1000 x 500 map. To add a new place, see README.md.
 */
const PEOPLE = [
  {
    example: true,
    place: "Lisbon, Portugal", date: "March 2024", x: 478.3, y: 134.7,
    question: "Life is about…",
    answer: "Saying yes to the conversation you almost didn’t start.",
    name: "Marta", hometown: "Porto",
  },
  {
    example: true,
    place: "Chiang Mai, Thailand", date: "May 2024", x: 749.6, y: 194.2,
    question: "What did travelling teach you?",
    answer: "That home is not a place. It’s the people who make you feel seen.",
    name: "Niran", hometown: "Bangkok",
  },
  {
    example: true,
    place: "Ubud, Bali", date: "June 2024", x: 794.3, y: 275.7,
    question: "Advice for people in their 20s",
    answer: "Don’t rush to become someone. Take the time to find out who you already are.",
    name: "Kadek", hometown: "Denpasar",
  },
  {
    example: true,
    place: "Byron Bay, Australia", date: "August 2024", x: 878.6, y: 335.2,
    question: "What makes a good friend?",
    answer: "Someone who remembers the little things you told them months ago.",
    name: "Jess", hometown: "Brisbane",
  },
  {
    example: true,
    place: "Melbourne, Australia", date: "September 2024", x: 846.1, y: 362.6,
    question: "A lesson that had great impact on you",
    answer: "Strangers are only strangers until you ask them a real question.",
    name: "Tom", hometown: "Hobart",
  },
];

const SVG_NS = "http://www.w3.org/2000/svg";
// the map is the one colourful thing on the page: one ink per person
const DOT_COLOURS = ["#ff6b3d", "#4fb3ff", "#ff5c93", "#ffc23d", "#3ddc97"];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const map = document.querySelector(".hero .map");
const peopleLayer = map.querySelector(".people");
const route = map.querySelector(".route");
const routeMask = map.querySelector(".route-mask");

const card = document.getElementById("card");
const el = (sel) => card.querySelector(sel);
let current = -1;
let lastTrigger = null;

/* --- journey line: gentle arcs from person to person --- */
function buildRoute(points) {
  if (points.length < 2) return "";
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const dx = b.x - a.x, dy = b.y - a.y;
    const bend = 0.22;
    d += ` Q${(mx + dy * bend).toFixed(1)} ${(my - dx * bend).toFixed(1)} ${b.x} ${b.y}`;
  }
  return d;
}
const routeD = buildRoute(PEOPLE);
route.setAttribute("d", routeD);
routeMask.setAttribute("d", routeD);

/* --- people dots --- */
PEOPLE.forEach((p, i) => {
  const g = document.createElementNS(SVG_NS, "g");
  g.setAttribute("class", "person");
  g.setAttribute("tabindex", "0");
  g.setAttribute("role", "button");
  g.setAttribute("aria-label", `${p.name} in ${p.place}${p.example ? " (example)" : ""}`);
  g.dataset.index = i;

  const hit = document.createElementNS(SVG_NS, "circle");
  hit.setAttribute("class", "hit");
  hit.setAttribute("cx", p.x); hit.setAttribute("cy", p.y); hit.setAttribute("r", 26);

  const ring = document.createElementNS(SVG_NS, "circle");
  ring.setAttribute("class", "ring");
  ring.setAttribute("cx", p.x); ring.setAttribute("cy", p.y); ring.setAttribute("r", 8);
  ring.style.animationDelay = `${i * 0.45}s`;

  g.style.setProperty("--c", DOT_COLOURS[i % DOT_COLOURS.length]);

  const core = document.createElementNS(SVG_NS, "circle");
  core.setAttribute("class", "core");
  core.setAttribute("cx", p.x); core.setAttribute("cy", p.y); core.setAttribute("r", 8);

  // the city name sits in a white pill, so it reads as something to tap
  const pill = document.createElementNS(SVG_NS, "g");
  pill.setAttribute("class", "person-pill");
  const pillBg = document.createElementNS(SVG_NS, "rect");
  const label = document.createElementNS(SVG_NS, "text");
  label.setAttribute("class", "person-label");
  label.textContent = p.place.split(",")[0];
  // keep the two Australian labels from overlapping
  const left = p.x > 860 ? false : p.x > 820;
  pill.dataset.side = left ? "left" : "right";
  pill.append(pillBg, label);

  g.append(hit, ring, core, pill);
  g.addEventListener("click", () => open(i, g));
  g.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(i, g); }
  });
  peopleLayer.appendChild(g);
});

/* --- size each pill to its text (again after fonts load and when the screen changes) --- */
function layoutPills() {
  peopleLayer.querySelectorAll(".person").forEach((g) => {
    const p = PEOPLE[g.dataset.index];
    const pill = g.querySelector(".person-pill"), text = pill.querySelector("text"), bg = pill.querySelector("rect");
    const fs = parseFloat(getComputedStyle(text).fontSize) || 13;
    const padX = fs * 0.7, h = fs * 1.9, gap = fs * 0.9;
    text.setAttribute("x", 0); text.setAttribute("y", 0);
    const w = text.getComputedTextLength() + padX * 2;
    const left = pill.dataset.side === "left";
    const x = left ? p.x - gap - w : p.x + gap;
    bg.setAttribute("x", x); bg.setAttribute("y", p.y - h / 2);
    bg.setAttribute("width", w); bg.setAttribute("height", h); bg.setAttribute("rx", h / 2);
    text.setAttribute("x", x + padX); text.setAttribute("y", p.y + fs * 0.36);
  });
}

/* on phones, zoom the map to the part of the world where the people are */
function fitMap() {
  const small = window.innerWidth <= 760;
  if (small && PEOPLE.length) {
    const xs = PEOPLE.map((p) => p.x), ys = PEOPLE.map((p) => p.y);
    const x0 = Math.min(...xs) - 50, x1 = Math.max(...xs) + 140;
    const y0 = Math.min(...ys) - 50, y1 = Math.max(...ys) + 45;
    map.setAttribute("viewBox", `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
  } else {
    map.setAttribute("viewBox", "0 0 1000 500");
  }
  layoutPills();
}
fitMap();
window.addEventListener("resize", fitMap);
document.fonts && document.fonts.ready.then(layoutPills);

/* --- the one orchestrated moment: draw the journey, then the dots start breathing --- */
function startMap() {
  const len = routeMask.getTotalLength();
  if (reduceMotion) {
    map.classList.add("is-live");
    return;
  }
  routeMask.style.strokeDasharray = len;
  routeMask.style.strokeDashoffset = len;
  routeMask.getBoundingClientRect();
  routeMask.style.transition = "stroke-dashoffset 2.4s cubic-bezier(.45,.05,.25,1)";
  routeMask.style.strokeDashoffset = "0";
  setTimeout(() => map.classList.add("is-live"), 1900);
}
/* --- intro: the book opens, three pages turn, a pen writes, then the map --- */
const intro = document.getElementById("intro");
const leaves = [...intro.querySelectorAll(".leaf")]
  .sort((x, y) => x.style.getPropertyValue("--i") - y.style.getPropertyValue("--i"));
let introDone = false;
const timers = [];
const at = (ms, fn) => timers.push(setTimeout(fn, ms));

function turn(leaf) {
  leaf.classList.add("is-turning", "is-flipped");
  setTimeout(() => leaf.classList.remove("is-turning"), 1050);
}

/* the pen writes each line on the last page; returns how long that takes */
function writeLastPage() {
  const page = intro.querySelector(".page-base");
  const pen = intro.querySelector(".pen");
  const pageBox = page.getBoundingClientRect();
  const penBox = pen.getBoundingClientRect();
  let delay = 0;
  intro.querySelectorAll(".ink").forEach((ink) => {
    const box = ink.getBoundingClientRect();
    const x0 = box.left - pageBox.left, x1 = box.right - pageBox.left;
    const y = box.bottom - pageBox.top - box.height * 0.25;
    const duration = 1150;
    ink.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }],
      { duration, delay, fill: "forwards", easing: "linear" });
    const steps = 10, frames = [];
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps - penBox.width / 2;
      const wobble = i % 2 ? -3 : 2;
      frames.push({ opacity: 1, transform: `translate(${x}px, ${y - penBox.height + wobble}px) rotate(22deg)` });
    }
    pen.animate(frames, { duration, delay, fill: "forwards", easing: "linear" });
    delay += duration + 280;
  });
  pen.animate([{ opacity: 1 }, { opacity: 0, transform: getComputedStyle(pen).transform + " translateY(-30px)" }],
    { duration: 350, delay: delay - 200, fill: "forwards" });
  return delay;
}

function finishIntro() {
  if (introDone) return;
  introDone = true;
  timers.forEach(clearTimeout);
  intro.classList.add("is-in", "is-open", "is-zoom");
  document.body.classList.remove("intro-on");
  try { sessionStorage.setItem("ww-intro-seen", "1"); } catch (e) {}
  setTimeout(() => { intro.hidden = true; }, 1200);
  setTimeout(startMap, 600);
}

function playIntro() {
  let seen = false;
  try { seen = sessionStorage.getItem("ww-intro-seen") === "1"; } catch (e) {}
  if (new URLSearchParams(location.search).has("intro")) seen = false; // add ?intro to see it again
  if (reduceMotion || seen) {
    intro.hidden = true;
    introDone = true;
    startMap();
    return;
  }
  document.body.classList.add("intro-on");
  at(80, () => intro.classList.add("is-in"));
  at(1000, () => { intro.classList.add("is-open"); turn(leaves[0]); });   // cover opens: the world map
  at(2400, () => turn(leaves[1]));                                        // entries
  at(3700, () => turn(leaves[2]));                                        // canvas of emotions + last page
  at(4900, () => { const t = writeLastPage(); at(t + 500, finishIntro); }); // the pen writes
  intro.querySelector(".intro-skip").addEventListener("click", finishIntro);
  intro.addEventListener("click", finishIntro);
  document.addEventListener("keydown", (e) => { if (!introDone && e.key === "Escape") finishIntro(); });
}

const coverImg = intro.querySelector(".cover img");
const whenReady = (fn) => {
  let started = false;
  const go = () => { if (!started) { started = true; fn(); } };
  if (coverImg.complete) go(); else coverImg.addEventListener("load", go);
  setTimeout(go, 1200);
};
whenReady(playIntro);

/* --- journal card --- */
function open(i, trigger) {
  const p = PEOPLE[i];
  current = i;
  if (trigger) lastTrigger = trigger;

  el(".card-example").hidden = !p.example;
  el(".card-place").textContent = p.place;
  el(".card-date").textContent = p.date;
  el(".card-question").textContent = p.question;
  el(".card-answer").textContent = p.answer;
  el(".card-name").textContent = p.name;
  el(".card-home").textContent = p.hometown;

  peopleLayer.querySelectorAll(".person").forEach((g) =>
    g.classList.toggle("is-active", Number(g.dataset.index) === i));

  card.classList.toggle("on-left", p.x > 520);
  const wasHidden = card.hidden;
  card.hidden = false;
  card.classList.remove("is-entering");
  void card.offsetWidth;
  card.classList.add("is-entering");
  if (wasHidden) el(".card-next").focus({ preventScroll: true });
}

function close() {
  card.hidden = true;
  peopleLayer.querySelectorAll(".person").forEach((g) => g.classList.remove("is-active"));
  if (lastTrigger) lastTrigger.focus({ preventScroll: true });
  current = -1;
}

el(".card-next").addEventListener("click", () => {
  const next = (current + 1) % PEOPLE.length;
  open(next, peopleLayer.querySelector(`[data-index="${next}"]`));
});
el(".card-close").addEventListener("click", close);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) close(); });
