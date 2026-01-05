const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

/* =====================
   UI
===================== */
const levelEl = document.getElementById("level");
const hpEl = document.getElementById("hp");
const livesEl = document.getElementById("lives");
const scoreEl = document.getElementById("score");
const progressBar = document.getElementById("progressBar");

/* =====================
   CONSTANT
===================== */
const TILE = 40;
const MAX_LEVEL = 50;

/* =====================
   PLAYER
===================== */
const player = {
  x: 80,
  y: 80,
  r: 14,
  hp: 100,
  maxHp: 100,
  speed: 120, // px per second
  lives: 3
};

/* =====================
   GAME STATE
===================== */
let level = 0;
let score = 0;
let lastTime = performance.now();
let invincible = 0;

/* =====================
   MAP CACHE (INI KUNCI)
===================== */
let currentMap = null;

/* =====================
   FIXED MAPS (LEVEL 1–5)
===================== */
const fixedMaps = [
  [
    [1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,3,1],
    [1,0,5,5,0,5,0,0,1],
    [1,0,0,0,0,0,0,2,1],
    [1,1,1,1,1,1,1,1,1],
  ],
  [
    [1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,3,1],
    [1,0,5,1,5,0,1,0,1],
    [1,0,0,0,0,0,0,2,1],
    [1,1,1,1,1,1,1,1,1],
  ],
  [
    [1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,3,1],
    [1,0,5,5,0,5,5,0,1],
    [1,0,0,0,0,0,0,2,1],
    [1,1,1,1,1,1,1,1,1],
  ],
  [
    [1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,3,1],
    [1,0,0,1,1,1,0,0,1],
    [1,0,0,0,0,0,0,2,1],
    [1,1,1,1,1,1,1,1,1],
  ],
  [
    [1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,3,0,1],
    [1,1,1,1,1,1,1,1,1],
  ],
];

/* =====================
   MAP GENERATOR (LEVEL 6–50)
===================== */
function generateMap(lv) {
  const w = 9, h = 5;
  const map = [];

  for (let y = 0; y < h; y++) {
    map[y] = [];
    for (let x = 0; x < w; x++) {
      if (y === 0 || y === h - 1 || x === 0 || x === w - 1) {
        map[y][x] = 1;
      } else {
        map[y][x] = 0;
      }
    }
  }

  // pintu (selalu reachable)
  map[1][w - 2] = 3;

  // hazard (tidak nutup jalur utama)
  const hazardCount = Math.min(8, 2 + Math.floor(lv / 4));
  for (let i = 0; i < hazardCount; i++) {
    const x = Math.floor(Math.random() * (w - 4)) + 2;
    const y = Math.floor(Math.random() * (h - 4)) + 2;
    if (map[y][x] === 0) {
      map[y][x] = Math.random() > 0.5 ? 5 : 2;
    }
  }

  return map;
}

/* =====================
   LOAD MAP (SATU KALI PER LEVEL)
===================== */
function loadMap(lv) {
  if (lv < fixedMaps.length) {
    currentMap = fixedMaps[lv];
  } else {
    currentMap = generateMap(lv);
  }
}

/* =====================
   ENEMIES
===================== */
let enemies = [];

function spawnEnemies() {
  enemies = [];
  const map = currentMap;
  const w = map[0].length * TILE;
  const h = map.length * TILE;

  const count = Math.min(6, 2 + Math.floor(level / 3));
  for (let i = 0; i < count; i++) {
    enemies.push({
      x: Math.random() * (w - 80) + 40,
      y: Math.random() * (h - 80) + 40,
      r: 14,
      hp: 40 + level * 2,
      speed: 60 + level * 1.2
    });
  }
}

/* =====================
   INPUT (KEY + MOBILE)
===================== */
const keys = { w:false, a:false, s:false, d:false, space:false };

addEventListener("keydown", e => {
  if (e.key === " ") keys.space = true;
  else keys[e.key.toLowerCase()] = true;
});
addEventListener("keyup", e => {
  if (e.key === " ") keys.space = false;
  else keys[e.key.toLowerCase()] = false;
});

const dirMap = { up:"w", down:"s", left:"a", right:"d" };
document.querySelectorAll("[data-dir]").forEach(btn=>{
  const k = dirMap[btn.dataset.dir];
  btn.onpointerdown = e => { e.preventDefault(); keys[k] = true; };
  btn.onpointerup = btn.onpointerleave = () => keys[k] = false;
});

const atk = document.getElementById("attack");
atk.onpointerdown = e => { e.preventDefault(); keys.space = true; };
atk.onpointerup = atk.onpointerleave = () => keys.space = false;

/* =====================
   DAMAGE SYSTEM
===================== */
function applyDamage(dmg) {
  if (invincible > 0) return;
  player.hp -= dmg;
  invincible = 0.6;
}

/* =====================
   START GAME (AUTO)
===================== */
loadMap(level);
spawnEnemies();

/* =====================
   UPDATE
===================== */
function update(dt) {
  invincible = Math.max(0, invincible - dt);

  let nx = player.x;
  let ny = player.y;

  if (keys.w) ny -= player.speed * dt;
  if (keys.s) ny += player.speed * dt;
  if (keys.a) nx -= player.speed * dt;
  if (keys.d) nx += player.speed * dt;

  const map = currentMap;
  const tx = Math.floor(nx / TILE);
  const ty = Math.floor(ny / TILE);
  const tile = map[ty]?.[tx];

  if (tile === 0 || tile === 3) {
    player.x = nx;
    player.y = ny;
  }

  if (tile === 5) applyDamage(12 * dt);
  if (tile === 2) applyDamage(20 * dt);

  // PINTU → LEVEL BERIKUTNYA
  if (tile === 3 && enemies.length === 0) {
    level++;
    if (level >= MAX_LEVEL) {
      alert("🎉 SELAMAT! 50 LEVEL SELESAI");
      location.reload();
      return;
    }
    loadMap(level);
    player.x = 80;
    player.y = 80;
    spawnEnemies();
  }

  // ENEMY AI
  enemies.forEach(e=>{
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx,dy) || 1;

    e.x += (dx/dist) * e.speed * dt;
    e.y += (dy/dist) * e.speed * dt;

    if (dist < e.r + player.r) applyDamage(25 * dt);

    if (dist < 30 && keys.space) {
      e.hp -= 50 * dt;
      if (e.hp <= 0) {
        score += 100;
        player.hp = Math.min(player.maxHp, player.hp + 8);
      }
    }
  });

  enemies = enemies.filter(e=>e.hp > 0);

  if (player.hp <= 0) location.reload();
}

/* =====================
   DRAW
===================== */
function draw() {
  ctx.clearRect(0,0,canvas.width,canvas.height);

  const map = currentMap;
  const mw = map[0].length * TILE;
  const mh = map.length * TILE;
  const ox = (canvas.width - mw)/2;
  const oy = (canvas.height - mh)/2;

  map.forEach((row,y)=>row.forEach((t,x)=>{
    ctx.fillStyle =
      t===1?"#0f5132":
      t===2?"#7f1d1d":
      t===3?"#22c55e":
      t===5?"#fb923c":"#1e293b";
    ctx.fillRect(ox+x*TILE,oy+y*TILE,TILE,TILE);
  }));

  enemies.forEach(e=>{
    ctx.fillStyle="#ef4444";
    ctx.beginPath();
    ctx.arc(ox+e.x,oy+e.y,e.r,0,Math.PI*2);
    ctx.fill();
  });

  ctx.fillStyle = invincible>0 ? "#67e8f9" : "#22d3ee";
  ctx.beginPath();
  ctx.arc(ox+player.x,oy+player.y,player.r,0,Math.PI*2);
  ctx.fill();

  levelEl.textContent = `Level: ${level+1}/${MAX_LEVEL}`;
  hpEl.textContent = `HP: ${Math.floor(player.hp)}`;
  livesEl.textContent = `Lives: ${player.lives}`;
  scoreEl.textContent = `Score: ${score}`;
  progressBar.style.width = ((level+1)/MAX_LEVEL*100)+"%";
}

/* =====================
   LOOP
===================== */
function loop(t){
  const dt = Math.min(0.05,(t-lastTime)/1000);
  lastTime = t;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
