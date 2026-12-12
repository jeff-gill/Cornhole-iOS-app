
// ───────────────────────── Cameras
const camPos = new THREE.Vector3(0, 9, 10), camLook = new THREE.Vector3(0, 0, -27);
const tPos = new THREE.Vector3(), tLook = new THREE.Vector3();
let tFov = 50;
// Clubhouse: hubYaw is where the venue orbit camera is.
let hubYaw = 0;
function camMode() {
  if (S.preview) return "preview";
  if (S.phase === "hub") return "intro";
  if (S.phase === "aiming") return "aim";
  if (S.phase === "throw") return "throw";
  if (S.phase === "cpu") return S.pull.active || S.cpuT >= (S.cpuPace ? S.cpuPace.wind : 0) ? "throw" : "aim"; // the opponent picking its spot, then its throw: the same views as yours
  if (S.phase === "remote") return S.pull.active ? "throw" : "aim";
  if (S.phase === "flight") {
    const b = S.world.bags.find(x => x.id === S.lastId);
    if (b && b.state === "flying" && b.y < FY - 7) return "follow";
    return "watch";
  }
  return "watch";
}
// ── See-through scenery on the main screen: while the camera circles the court, anything between it and the boards
// (a car, a tent, an umbrella, a person) fades out of the way, and comes back once the camera has passed.

const occFaded = new Map(), occHidden = new Map(); // object -> original materials; "mesh#instance" -> [mesh, id, matrix]
let occT = 0;
function occRoot(o) { while (o.parent && o.parent !== venueGroup && o.parent !== scene) o = o.parent; return o; }
function fadeObject(root) {
  if (occFaded.has(root)) return;
  const saved = [];
  root.traverse(m => { if (m.isMesh && !m.isInstancedMesh) { saved.push([m, m.material]); const mats = (Array.isArray(m.material) ? m.material : [m.material]).map(x => { const c = x.clone(); c.transparent = true; c.opacity = 0.18; c.depthWrite = false; return c; }); m.material = Array.isArray(m.material) ? mats : mats[0]; } });
  occFaded.set(root, saved);
}
function unfadeObject(root) { for (const [m, mat] of occFaded.get(root) || []) { (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.dispose()); m.material = mat; } occFaded.delete(root); }
function hideInstance(mesh, id) {
  const key = mesh.uuid + "#" + id; if (occHidden.has(key)) return key;
  const m4 = new THREE.Matrix4(); mesh.getMatrixAt(id, m4); occHidden.set(key, [mesh, id, m4.clone()]);
  mesh.setMatrixAt(id, new THREE.Matrix4().makeScale(0, 0, 0)); mesh.instanceMatrix.needsUpdate = true; return key;
}
function restoreOcclusion(keepRoots = new Set(), keepInst = new Set()) {
  for (const root of [...occFaded.keys()]) if (!keepRoots.has(root)) unfadeObject(root);
  for (const [key, [mesh, id, m4]] of [...occHidden]) if (!keepInst.has(key)) { mesh.setMatrixAt(id, m4); mesh.instanceMatrix.needsUpdate = true; occHidden.delete(key); }
}
const occRay = new THREE.Raycaster();
function updateOcclusion(dt) {
  if (camMode() !== "intro" && venueGroup && S.phase !== "hub") { // in play: fade anything between the camera and the board (a palm, a tent, a sign)
    const now = performance.now(); if (now - occT < 250) return; occT = now;
    const cam = camera.position, roots = new Set();
    for (const tgt of [W(HOLE.x, HOLE.y, plane(HOLE.y) + 0.3), W(0, FY + 0.3, FH + 0.2)]) {
      const dir = tgt.clone().sub(cam), far = dir.length() - 0.8;
      occRay.set(cam, dir.normalize()); occRay.far = Math.max(0.1, far); occRay.camera = camera;
      for (const h of occRay.intersectObjects(venueGroup.children, true)) {
        if (!h.object.isMesh || h.object.isInstancedMesh) continue;
        const root = occRoot(h.object); if (root.userData.isPerson) continue;
        if (!root.userData.occ) { const bb = new THREE.Box3().setFromObject(root); root.userData.occ = bb.isEmpty() ? { skip: true } : { c: bb.getCenter(new THREE.Vector3()), r: bb.getSize(new THREE.Vector3()).length() / 2, big: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) > 60, low: bb.max.y < 3 }; }
        const o = root.userData.occ; if (o.skip || o.big || o.low) continue; // never the ground, the water or the court itself
        fadeObject(root); roots.add(root);
      }
    }
    restoreOcclusion(roots, new Set());
    return;
  }
  if (camMode() !== "intro" || !venueGroup) { if (occFaded.size || occHidden.size) restoreOcclusion(); return; }
  const now = performance.now(); if (now - occT < 150) return; occT = now; // about 7 times a second
  // Only things right beside the camera that block the view: they fade when the camera comes close and stay faded until
  // it has moved well clear (so nothing flickers). People always stay solid.
  const cam = camera.position, fwd = camera.getWorldDirection(new THREE.Vector3()), roots = new Set(), inst = new Set(), pos = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const ahead = p => fwd.dot(pos.copy(p).sub(cam)) > -2;
  for (const ch of venueGroup.children) {
    if (ch.userData.isPerson || ch.isSprite || ch.isLine || ch.isPoints) continue;
    if (ch.isInstancedMesh) {
      for (let i = 0; i < ch.count; i++) {
        const key = ch.uuid + "#" + i, saved = occHidden.get(key); (saved ? m4.copy(saved[2]) : ch.getMatrixAt(i, m4)); const p = new THREE.Vector3().setFromMatrixPosition(m4), d = p.distanceTo(cam);
        if ((saved && d < 40) || (d < 32 && ahead(p))) inst.add(hideInstance(ch, i)); // rows of cars, umbrellas, loungers
      }
      continue;
    }
    if (!ch.userData.occ) { const bb = new THREE.Box3().setFromObject(ch); ch.userData.occ = bb.isEmpty() ? { skip: true } : { c: bb.getCenter(new THREE.Vector3()), r: bb.getSize(new THREE.Vector3()).length() / 2, big: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) > 60, low: bb.max.y < 3 }; }
    const o = ch.userData.occ; if (o.skip || o.big || o.low) continue;
    const d = o.c.distanceTo(cam) - o.r;
    if ((occFaded.has(ch) && d < 22) || (d < 12 && ahead(o.c))) { fadeObject(ch); roots.add(ch); }
  }
  restoreOcclusion(roots, inst);
}

function updateCamera(dt) {
  const mode = camMode(), rel = release(S.player), narrow = camera.aspect < 0.7;
  let k = 3, fov = narrow ? 50 : 42;
  const bbLanded = () => { const b = S.world.bags.find(x => x.id === S.lastId); return !!b && b.state !== "flying"; };
  if (S.kind === "bullseye" && (S.phase === "bbintro" || S.phase === "bbpreview" || S.phase === "bbdone" || (S.phase === "flight" && bbLanded()))) { // zoomed in over the board: what each ring is worth, and where the bag finished
    const top = plane(HOLE.y); tPos.set(0, top + (narrow ? 4.4 : 3.6), -(HOLE.y - (narrow ? 2.6 : 2.2))); tLook.set(0, top, -(HOLE.y - 0.45)); fov = narrow ? 50 : 42; k = 2.5;
  } else if (S.kind === "bullseye" && handFloor() > 0 && mode !== "intro" && mode !== "preview") { const c = bbCamera(mode, narrow); fov = c.fov; k = c.k; } // (a standard court uses the match cameras)
  else if (mode === "preview") {
    // Shop previews: a close look at the hole, or a side-on look at a throw.
    if (S.preview.kind === "hole") { tPos.set(1.6, 4.2, -(FY - 5.5)); tLook.set(0, 0.6, -(HOLE.y + 0.5)); }
    else { tPos.set(2.5, 7.5, 9); tLook.set(0, 1.2, -17); } // behind the thrower: the whole flight and its trail
    fov = narrow ? 58 : 46; k = 4;
  } else if (mode === "intro") {
    // A slow orbit outside the court looking in: both boards stay in view while the scenery turns behind them. The
    // camera stays low enough to see the surroundings, pulls back and widens over the sides (a phone is narrow and the
    // court is 31 ft long), and aims so the court rides above the clubhouse card.
    hubYaw += dt * 0.165;
    const a = hubYaw, side = Math.sin(a) ** 2, cz = -FY / 2 - 1;
    let d = narrow ? 38 + 16 * side : camera.aspect > 1.1 ? 42 + 8 * side : 30 + 6 * side; // (a wide iPad window: further back, so the near board clears the cards)
    const wall = VENUE_LOOK[venueId]?.wall; // stay inside the stands
    if (wall) d = Math.min(d, wall[0] / Math.max(Math.abs(Math.sin(a)), 0.01), wall[1] / Math.max(Math.abs(Math.cos(a)), 0.01));
    const h = Math.min(narrow ? 8 + 4 * side : 9, d * 0.2); // closer in (inside the stands) means lower, so the crowd shows
    fov = narrow ? 50 + 20 * side : 44;
    tPos.set(Math.sin(a) * d, h, cz + Math.cos(a) * d);
    // put the court centre this far above the screen centre (a wide iPad window: higher still, clear of the court card)
    const below = (narrow ? (wall ? 0.3 : 0.55) : camera.aspect > 1.1 ? 0.4 : 0.2) * fov / 2 * Math.PI / 180;
    const drop = d * Math.tan(Math.atan2(h, d) + below) - h;
    tLook.set(0, -drop, cz);
    k = 1.5;
  } else if (mode === "aim") {
    tPos.set(rel.x * 0.25, narrow ? 7.4 : 6.6, -(FY - (narrow ? 3.0 : 3.6))); tLook.set(0, 0.3, -(FY + 2.15));
    fov = narrow ? 41 : 36; // zoomed in on the board
  } else if (mode === "throw") {
    // Behind the thrower's hand in their pitcher's box, looking down their real line to the board.
    // straight behind whoever is throwing: their aim circle in the middle, the target board up the lane ahead
    // on the line from the thrower's aim circle to the target: the circle sits dead centre, and the view angles in from
    // their side of the board
    const tgt = S.landing || HOLE, az0 = S.ideal ? S.ideal.az : Math.atan2(tgt.x - rel.x, tgt.y - rel.y), ax = rel.x + Math.sin(az0) * 0.6, ay = rel.y + Math.cos(az0) * 0.6, ux0 = tgt.x - ax, uy0 = tgt.y - ay, ul = Math.hypot(ux0, uy0) || 1, ux = ux0 / ul, uy = uy0 / ul;
    tPos.set(ax - ux * 10, 6.6, -(ay - uy * 10)); tLook.set(ax + ux * 4, 0, -(ay + uy * 4)); // (looking a little lower, so the circle sits well clear of the score tables)
    fov = narrow ? 46 : 40;
  } else if (mode === "follow") {
    const b = S.world.bags.find(x => x.id === S.lastId);
    tPos.set(lerp(rel.x, b.x, 0.6), Math.max(3.2, b.z * 0.7 + 2.6), -b.y + 7.5); tLook.set(b.x * 0.5, b.z * 0.4, -b.y - 6);
    k = 5;
  } else {
    tPos.set(rel.x * 0.4, narrow ? 6.3 : 5.6, -(FY - (narrow ? 3.8 : 4.4))); tLook.set(0, 0.3, -(FY + 2.0));
    fov = narrow ? 42 : 36; // closer on the board while the bags settle
  }
  const t = 1 - Math.exp(-dt * k); tFov = fov;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = lerp(camera.fov, fov, t); camera.updateProjectionMatrix(); }
  camPos.lerp(tPos, t); camLook.lerp(tLook, t);
  camera.position.copy(camPos);
  if (shake > 0) camera.position.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, 0).multiplyScalar(shake * 0.3));
  camera.lookAt(camLook);
}

// ───────────────────────── Input
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
function courtPoint(e) { // where a screen point hits the (extended) board plane, in court feet
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const o = raycaster.ray.origin, d = raycaster.ray.direction, k = (BH - FH) / (BY - FY), denom = d.y + k * d.z;
  if (Math.abs(denom) < 1e-6) return null;
  const t = (FH - k * FY - k * o.z - o.y) / denom;
  if (t <= 0) return null;
  const p = o.clone().addScaledVector(d, t);
  return { x: p.x, y: -p.z };
}
function startPull(e, el) {
  el.setPointerCapture(e.pointerId);
  S.pull = { active: true, startY: e.clientY, fill: 0, raw: 0, phase: 0, swing: 0 };
}
const pullScale = () => Math.max(170, stage.clientHeight * 0.5);
stage.addEventListener("pointerdown", e => {
  initAudio();
  if (S.phase === "aiming" && canEdit()) {
    const p = courtPoint(e); if (!p) return;
    stage.setPointerCapture(e.pointerId);
    dragging = grabsLanding(p) ? "landing" : "end";
    moveMarker(dragging, p);
  } else if (S.phase === "throw") startPull(e, stage);
});
stage.addEventListener("pointermove", e => {
  if (dragging) { const p = courtPoint(e); if (p) pendingDrag = p; }
  else if (S.phase === "throw" && S.pull.active) S.pull.raw = Math.max(0, (e.clientY - S.pull.startY) / pullScale());
});
const endPointer = () => {
  if (dragging) { if (pendingDrag) { moveMarker(dragging, pendingDrag); pendingDrag = null; } dragging = null; }
  else if (S.phase === "throw" && S.pull.active) releasePull();
};
stage.addEventListener("pointerup", endPointer);
stage.addEventListener("pointercancel", endPointer);
const panelEl = $("panel");
panelEl.addEventListener("pointerdown", e => { if (S.phase === "throw" && !e.target.closest("button")) { initAudio(); startPull(e, panelEl); } });
panelEl.addEventListener("pointermove", e => { if (S.phase === "throw" && S.pull.active) S.pull.raw = Math.max(0, (e.clientY - S.pull.startY) / pullScale()); });
panelEl.addEventListener("pointerup", () => { if (S.phase === "throw" && S.pull.active) releasePull(); });

// ───────────────────────── HUD: pull gauge, swinging arrow, wind, opponent
function updateHUD() {
  // The pull-back arrow and power ring live in the 3D scene (updateAimRig); the old flat overlays stay hidden.
  $("gauge").hidden = true; $("aim").hidden = true;
  const inMatch = S.phase !== "hub";
  $("wind").hidden = !inMatch;
  $("opp").hidden = true; // (the opponent's name and stars are in their tile)
  if (inMatch) {
    $("windMph").textContent = `${S.wind.mph} mph`;
    // Screen up is down-range, so the arrow points the way the wind blows across the lane.
    $("windArrow").setAttribute("transform", `rotate(${(S.wind.dir * 180 / Math.PI).toFixed(1)})`);
    $("windArrow").style.display = S.wind.mph > 0 ? "" : "none"; // calm: no direction to show
  }
}

// ───────────────────────── Panel and scoreboard
const panel = $("panel");
function renderScore() {
  if (S.kind === "bullseye") { $("boardInfo").hidden = true; $("potBubble").hidden = true; for (const p of [0, 1]) $("io" + p).hidden = $("iobag" + p).hidden = true; return; } // no scoreboard: one throw
  const ir = inningResult();
  for (const p of [0, 1]) {
    const av = p === 0 ? career.avatar : S.opponent ? S.opponent.avatar : "a3";
    const nm = $("name" + p); if (nm.textContent !== S.names[p]) nm.textContent = S.names[p]; fitName(nm);
    $("av" + p).innerHTML = S.kind === "career" ? avatarHTML(av, "sm") : "";
    $("pts" + p).textContent = S.scores[p];
    // career matches: each player's career stars, under their name (practice has none)
    const stars = S.kind === "career" ? (p === 0 ? career.stars : S.opponent ? S.opponent.stars || 0 : 0) : null;
    $("live" + p).innerHTML = stars == null ? "" : `<span class="st">⭐</span><span class="sn">${bigNum(stars)}</span>`;
    const lost = (S.lost || [[], []])[p]; // bag k (0-based) empties dot 3-k
    $("dots" + p).innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < 4 - S.thrown[p] ? "on" : lost.includes(3 - i) ? "x" : ""}"></i>`).join("");
    $("card" + p).classList.toggle("active", S.player === p && !["inning", "over", "hub"].includes(S.phase));
  }
  $("inningNum").innerHTML = S.kind === "bullseye" ? S.inning : `${S.inning}<small class="innof">/${MAX_INNINGS}</small>`;
  $("toScore").textContent = Math.max(...S.scores) >= winScore() ? "win by 2" : "to " + winScore(); // (past the target but not 2 clear)
  const words = venue().name.split(" "); // "Pizza Patio" → PIZZA over a gold PATIO, like the title
  $("courtName").innerHTML = words.length > 1 ? `${esc(words[0])}<span>${esc(words.slice(1).join(" "))}</span>` : `<span>${esc(words[0])}</span>`;
  renderInOn(); renderBoardInfo();
}
// The board in play and its traits, while you pick your spots (hidden once you start the throw).
function renderBoardInfo() {
  const el = $("boardInfo"), show = S.board && S.phase === "aiming" && !isCPU(S.player) && !isRemote(S.player);
  el.hidden = !show; if (!show) return;
  const d = boardById(S.board);
  el.innerHTML = `<b>🪵 ${esc(d.name)}${S.boardMine ? " (yours)" : ""}</b>Surface <i>${SURF_NAMES[d.surf || 0]}</i> · Bounce <i>${BOUNCE_NAMES[d.bounce || 0]}</i>`;
}
// The bottom-corner tables: how many bags each side has in the hole and on the board this inning.
function renderInOn() {
  const show = S.world && !["hub"].includes(S.phase) && $("hub").hidden;
  for (const p of [0, 1]) {
    const el = $("io" + p); el.hidden = !show; if (!show) { $("iobag" + p).hidden = true; continue; }
    let hole = 0, on = 0;
    for (const b of S.world.bags) if (b.owner === p) { const pts = bagPoints(b); if (pts === 3) hole++; else if (pts === 1) on++; }
    el.style.borderColor = COL.p[p]; el.style.setProperty("--line", COL.p[p]);
    el.innerHTML = `<table><tr><th>IN</th><th>ON</th><th>PTS</th></tr><tr><td>${hole}</td><td>${on}</td><td class="pts">${hole * 3 + on}</td></tr></table>`; // this inning
    const bg = $("iobag" + p), gear = S.gear && S.gear[p];
    bg.hidden = !gear; if (!gear) continue;
    bg.style.bottom = (parseFloat(getComputedStyle(el).bottom) + el.offsetHeight + 4) + "px";
    if (bg.dataset.id !== gear.id) { // four of this player's bags, painted once
      bg.dataset.id = gear.id; bg.innerHTML = "";
      for (let k = 0; k < 4; k++) { const c = document.createElement("canvas"); c.width = c.height = 96; paintBag(c.getContext("2d"), 96, 96, gear); bg.appendChild(c); }
    }
    // the bag in hand big at the outside edge, the ones still to throw small beside it, thrown ones faint at the end
    const left = Math.max(0, 4 - S.thrown[p]);
    [...bg.children].forEach((c, k) => { c.classList.toggle("big", k === 0); c.classList.toggle("used", k >= left); });
  }
}
function renderBanner() {
  const el = $("banner");
  if (S.banner) { el.textContent = S.banner.text; el.style.background = `linear-gradient(${COL.pl[S.banner.pl] || "#666"}, ${COL.p[S.banner.pl] || "#333"})`; el.classList.add("show"); }
  else el.classList.remove("show");
}
const chip = (label, value, cls = "") => `<div class="chip ${cls}"><small>${label}</small><b>${value}</b></div>`;
const whoName = p => (S.kind === "career" || S.kind === "bullseye") && p === 0 ? "Your" : esc(throwerName(p)) + "'s";
function ui() {
  document.body.classList.toggle("bbmode", S.kind === "bullseye" && S.phase !== "hub");
  document.body.classList.toggle("nopanel", ["flight", "inning", "over"].includes(S.phase) && S.kind !== "bullseye");
  panel.classList.toggle("slim", ["throw", "cpu", "remote", "aiming", "flight", "inning", "over"].includes(S.phase)); // (every match panel sized to what it shows)
  panel.classList.toggle("lowpad", S.phase === "cpu" || S.phase === "remote"); // (only panels with no buttons tuck into the home-bar space) // throwing (yours or theirs): a slim panel, the court gets the screen
  renderScore();
  const hint = $("hint");
  const learning = !career.tutorialDone; // the on-court hints only while learning; after that the ⓘ button has them
  if (learning && canEdit() && !S.end) { hint.textContent = "Tap where you want the bag to end up"; hint.hidden = false; }
  else if (learning && canEdit() && S.landing) { hint.textContent = "Drag the yellow ring around the gold zone"; hint.hidden = false; }
  else hint.hidden = true;
  renderCoach();
  const side = SIDES[S.player] < 0 ? "Left box" : "Right box";
  const who = `<div class="who"><i style="background:${COL.p[S.player]}"></i>${whoName(S.player)} throw</div>`;
  if (S.phase === "aiming") {
    // (just the essentials while aiming, so the court gets the room: no arc / slide / spin readouts)
    const plan = S.ideal ? "" : `<div class="muted">Tap the board where you want your bag to end up.</div>`;
    panel.innerHTML = `<div class="row">${who}<button class="infobtn" id="aimInfo" aria-label="How to aim">i</button><span class="spacer"></span><span class="muted">${S.kind === "bullseye" ? bbPanelTag() : `${side} · Bag ${S.thrown[S.player] + 1} of 4`}</span></div>
      ${plan}
      <div class="btns">
        <button class="btn" id="clearBtn" ${S.end ? "" : "disabled"}>CLEAR</button>
        <button class="btn" id="stickBtn" ${S.end ? "" : "disabled"}>STICK IT</button>
        <button class="btn go red throwgo" id="throwBtn" style="background:linear-gradient(${COL.pl[S.player]}, ${COL.p[S.player]} 50%, ${COL.pd[S.player]})" ${S.ideal ? "" : "disabled"}>THROW</button>
      </div>`;
    $("aimInfo").onclick = () => showInfo(`<h2>How to aim</h2><div class="muted" style="text-align:left;line-height:1.45">
      <p>1. <b>Tap the board</b> where you want your bag to end up.</p>
      <p>2. <b>Drag the yellow ring</b> to pick where it lands first. Anywhere in the gold zone works: closer to the finish means a high, soft throw; farther back means a lower one that slides.</p>
      <p><b>STICK IT</b> lands it right on the spot with no slide. <b>CLEAR</b> starts over.</p>
      <p>3. Tap <b>THROW</b>, then <b>pull down and let go</b> when the ring is in the gold and the arrow points up the middle of the green.</p>
      <p>The green guide already allows for the wind. Bags in the way get pushed: yours onto the spot, theirs out of the way.</p></div>`);
    $("clearBtn").onclick = () => { S.end = null; S.landD = null; S.landPhi = 0; S.stick = false; refreshPlan(); ui(); };
    $("stickBtn").onclick = () => { if (S.end) { S.landD = 0; S.landPhi = 0; S.stick = true; refreshPlan(); ui(); } };
    $("throwBtn").onclick = () => { initAudio(); beginThrow(); };
  } else if (S.phase === "throw") {
    // while throwing, just one slim row: the court gets the screen
    panel.innerHTML = `<div class="pullpad"><div class="bag" style="background:linear-gradient(${COL.pl[S.player]}, ${COL.p[S.player]})">↓</div>
      <div class="big">Pull down for power, let go to throw</div><span class="spacer"></span><button class="btn small" id="backBtn">↩ AIM</button></div>`;
    $("backBtn").onclick = () => { S.phase = "aiming"; ui(); };
  } else if (S.phase === "bbintro") {
    panel.innerHTML = `<div class="center" style="margin:auto"><div class="big">Here's what each ring is worth</div><div class="muted">Win a ring and it's gone for the rest of the day. The hole is the top prize.</div></div>
      <div class="btns" style="grid-template-columns:1fr"><button class="btn green go" id="bbSkip">NEXT: AIM</button></div>`;
    $("bbSkip").onclick = bbEndIntro;
  } else if (S.phase === "bbpreview") {
    panel.innerHTML = bbPreviewPanel();
    $("bbPrevBack").onclick = bbPreviewBack; $("bbPrevPlay").onclick = bbPreviewPlay;
  } else if (S.phase === "remote") {
    panel.innerHTML = `<div class="center" style="margin:auto"><div class="big">${esc(S.names[1])} is lining up…</div><div class="muted">${side} · ${S.wind.mph} mph wind</div></div>`;
  } else if (S.phase === "cpu") {
    panel.innerHTML = `<div class="center" style="margin:auto"><div class="big">${esc(S.names[S.player])} is lining up…</div><div class="muted">${side} · ${S.wind.mph} mph wind</div></div>`;
  } else if (["flight", "inning", "over"].includes(S.phase)) {
    panel.innerHTML = ""; // (no panel while the bag flies: the court takes the whole screen; the release shows on it)
  } else panel.innerHTML = "";
  // the release result floats on the court while the bag flies
  const fbf = $("fbFloat"), showFb = false; // (no release readout: the PERFECT / SWISH / CORNHOLE banners say enough)
  fbf.hidden = !showFb;
  if (showFb) fbf.innerHTML = `<b style="color:${S.perfect ? COL.gold : S.overdrive ? "#ff6a5a" : "#fff"}">${S.perfect ? "PERFECT!" : S.overdrive ? "OVERDRIVE!" : "Release"}</b>${S.feedback.filter(f => f.title !== "Overdrive").map(f => `<span>${f.title} <i class="${f.text === "Perfect" ? "perfect" : ""}">${f.text}</i></span>`).join("")}`;
  updateHUD(); renderClock();
  renderInningSheet(); bbRenderLegend();
}
// First career match only: one step at a time, following what the player is doing.
function coachText() {
  if (S.kind !== "career" || career.tutorialDone || isCPU(S.player)) return "";
  const skip = `<button id="coachSkip" class="coachskip">Skip tutorial</button>`; // (only while aiming: during the pull a tap would start a throw)
  if (S.phase === "aiming" && !S.end) return "👆 <b>Tap the board</b> where you want your bag to finish." + skip;
  if (S.phase === "aiming" && !S.tut.dragged) return "👉 <b>Drag the yellow ring</b> to pick where it lands first. Close to the green spot sticks, farther back slides." + skip;
  if (S.phase === "aiming") return "👇 Happy with it? <b>Tap THROW.</b>" + skip;
  if (S.phase === "throw" && !S.pull.active) return "⬇️ <b>Pull down anywhere</b> and watch the ring fill.";
  if (S.phase === "throw") return "Let go when the ring is in the <b>gold</b> and the <b>arrow points straight</b>. Red is OVERDRIVE!";
  if (S.phase === "flight" && S.tut.thrown) return "🌬️ The <b>wind</b> (top left) pushes your bag. Aim a little into it next time.";
  return "";
}
// The first turn of a new player's first match: how a throw works, in three steps, before the step-by-step hints.
function showThrowTutorial() {
  if (S.phase !== "aiming" || career.tutorialDone) return;
  const step = (n, icon, html) => `<div class="tutstep"><i>${n}</i><span class="ti">${icon}</span><div>${html}</div></div>`;
  showChoice(`<h2>🎯 How to throw</h2>
    ${step(1, "👆", "<b>Tap the board</b> where you want your bag to end up.")}
    ${step(2, "🟡", "<b>Drag the yellow ring</b> to choose where it lands first. Short of the spot slides up to it; on the spot sticks.")}
    ${step(3, "⬇️", "Tap <b>THROW</b>, then <b>pull down</b> anywhere. Let go when the ring is in the <b>gold</b> and the arrow points <b>straight</b>.")}
    <div class="muted" style="font-size:13px;margin-top:6px">Tips will walk you through your first throw. The 🌬️ wind (top left) pushes your bag, so aim a little into it.</div>`,
    "LET'S THROW", () => ui(), "SKIP TUTORIAL", () => { career.tutorialDone = true; save(); ui(); });
}
// "Skip tutorial" on the coach bubble: no more hints (and the turn clock runs from the next turn, as in any match).
$("coach").addEventListener("pointerdown", e => { if (e.target.closest("#coachSkip")) e.stopPropagation(); });
$("coach").addEventListener("click", e => { if (!e.target.closest("#coachSkip")) return; career.tutorialDone = true; save(); sfx.tick(); ui(); });
function renderCoach() {
  const el = $("coach"), text = coachText();
  el.hidden = !text;
  renderInOn();
  el.classList.toggle("top", S.phase === "throw"); // keep the arrow clear while pulling
  $("swipeHint").hidden = !(S.phase === "throw" && !S.pull.active && !isCPU(S.player)); // a finger showing the pull-down, until they start pulling
  if (text && el.innerHTML !== text) el.innerHTML = text;
  if (text) $("hint").hidden = true;
  // at the bottom, sit above the corner IN | ON tables and bag rows (not behind them)
  const bg = $("iobag0"), io = $("io0");
  el.style.bottom = text && !el.classList.contains("top") && !io.hidden ? (bg.hidden ? parseFloat(getComputedStyle(io).bottom) + io.offsetHeight : parseFloat(bg.style.bottom) + bg.offsetHeight) + 8 + "px" : "";
}
// Between innings: a highlight card for the inning just played (inning scores, On | In, the points that counted and the
// game totals counting up), then the innings played so far with each player's running total.
const ROW_COLORS = ["#ffc93a", "#3ee07a", "#ff8a1f", "#a24bff", "#00c2d1", "#ff2e88", "#7ab4ff", "#c7f03a"];
function scorecardHTML() {
  const h = S.history[S.history.length - 1];
  if (!h) return "";
  const k = S.history.length - 1, c = ROW_COLORS[k % ROW_COLORS.length];
  const before = [h.totals[0] - (h.winner === 0 ? h.awarded : 0), h.totals[1] - (h.winner === 1 ? h.awarded : 0)];
  // Between innings and at the end of the match alike: the game score big (the points bag lands on it), with the inning
  // under it.
  const side = p => `<div class="hp ${h.winner === p ? "won" : ""}" style="--pc:${COL.p[p]};--pl:${COL.pl[p]};--pd:${COL.pd[p]}">
      <div class="hn">${esc(S.names[p])}</div>
      <div class="ht big" data-from="${before[p]}" data-to="${h.totals[p]}">${before[p]}</div>
      <div class="hi"><small>${S.phase === "over" ? "LAST INNING" : "THIS INNING"}</small><b>${h.raw[p]}</b>
        <div class="oi"><span>On <b>${h.on[p]}</b></span><i></i><span>In <b>${h.hole[p]}</b></span></div></div>
    </div>`;
  // The points bubble sits on the bottom inside corner of the winner's tile (it drops in; see head.html).
  const badge = h.winner === null ? `<div class="vs wash">WASH</div>`
    : `<div class="vs bagvs ${h.winner === 0 ? "left" : "right"}"><canvas width="128" height="128"></canvas><span class="flipin">+${h.awarded}</span></div>`; // the winner's own bag, with the points on it
  const over = S.phase === "over", last = S.history.length - 1; // the match is over: list every inning, the last one too
  const rows = (over ? S.history : S.history.slice(0, -1)).map((r, n) => {
    const cell = p => `<td class="rs" style="color:${COL.pl[p]}"><b>${r.totals[p]}</b><small>${r.raw[p]} · ${r.on[p]} | ${r.hole[p]}</small></td>`; // the game score after the inning, then that inning's points · On | In
    const pts = r.winner === null ? `<span class="pts wash">WASH</span>` : `<span class="pts" style="--c:linear-gradient(${COL.pl[r.winner]}, ${COL.p[r.winner]} 55%, ${COL.pd[r.winner]})">${r.winner === 0 ? "◀" : ""}+${r.awarded}${r.winner === 1 ? "▶" : ""}</span>`;
    return `<tr${over && n === last ? ' class="final"' : ""}><td class="no">${r.inning}</td>${cell(0)}<td>${pts}</td>${cell(1)}</tr>`;
  }).reverse().join("");
  return `<div class="hero">${side(0)}${side(1)}${badge}</div>
    ${rows ? `<div class="hist"><div class="histh"><span>${over ? "Innings" : "Earlier innings"}</span><span>Score · inning · On | In</span></div>
      <table class="mini"><tbody>${rows}</tbody></table></div>` : ""}`;
}
// The game score counts up for whoever scored, as the points bubble bursts over it.
function animateTotals() {
  for (const el of document.querySelectorAll("#inningBody .ht")) {
    const from = +el.dataset.from, to = +el.dataset.to;
    if (from === to) continue;
    const t0 = performance.now() + BAG_BURST_MS; // as the points bag bursts over it
    const step = now => {
      const k = clamp((now - t0) / 300, 0, 1);
      el.textContent = Math.round(lerp(from, to, k));
      if (k < 1) requestAnimationFrame(step); else el.classList.add("bump");
    };
    requestAnimationFrame(step);
  }
}
const INNING_CARD_SECS = 7; // (long enough to see the points bag land, burst after 3 seconds, and the new score)
const BAG_LAND_MS = 950, BAG_BURST_MS = 3950; // the points bag lands on the winner's score, then bursts and the score jumps up
function renderInningSheet() {
  const sheet = $("inningSheet");
  if (!((S.phase === "inning" || S.phase === "over") && S.lastInning)) { sheet.hidden = true; return; }
  const r = S.lastInning;
  const line = r.winner === null ? `${r.raw[0]} − ${r.raw[1]} cancels out: no points`
    : `${r.raw[r.winner]} − ${r.raw[1 - r.winner]} = ${esc(S.names[r.winner])} +${r.awarded}`;
  let body;
  if (S.phase === "over") {
    const res = S.result;
    const capNote = S.capEnd ? `<div class="center capnote">${S.capEnd.by === "draw" ? `Tied after ${MAX_INNINGS} innings on points, cornholes and bags on the board.`
        : S.capEnd.by === "points" ? `${MAX_INNINGS} innings played: most points wins.` : `Tied on points after ${MAX_INNINGS} innings: decided on ${S.capEnd.by} (${Math.max(...S.capEnd.a)}–${Math.min(...S.capEnd.a)}).`}</div>` : "";
    const head0 = res && res.draw ? `<div class="big3">IT'S A DRAW</div>` : S.winner === null ? `<div class="big3">IT'S A DRAW</div>` : null;
    const head = head0 ? head0 + capNote : (S.online ? (res.won ? `<div class="big3" style="color:${COL.gold};font-size:30px">You won the Throwdown!</div>` : `<div class="big3" style="font-size:30px">You lost the Throwdown</div>`)
      : S.kind === "career" ? (res.won ? `<div class="big3" style="color:${COL.gold}">YOU WIN!</div>` : `<div class="big3">YOU LOSE</div>`)
      : `<div class="big3" style="color:${COL.gold}">${esc(S.names[S.winner])} WINS!</div>`) + capNote;
    const pills = `<div class="rewards">
        <div class="pill"><span class="ico" style="background:#2f86ff">⭐</span><b>${res.starDelta >= 0 ? "+" : ""}${res.starDelta}</b></div>
        <div class="pill"><i class="coin"></i><b>+${short(res.coins)}</b></div>
        </div>`;
    const gotCan = res.can && !res.coolerFull;
    // a won can: its picture on the left, as tall as the two rows beside it (the rewards, then what you won)
    const rewards = S.kind === "career" && res.draw ? `<div class="center big">${res.refund ? `Your <i class="coin"></i> ${short(res.refund)} entry fee is back. ` : ""}No stars won or lost.</div>` : S.kind === "career" ? (gotCan ? `<div class="rewardrow"><div class="rwcan">${canPic(res.can)}</div><div class="rwright">${pills}
        <div class="rwtext">You won a ${esc(canById(res.can).name)} can!${coolerFull() ? " It's waiting for a free slot." : ""}</div></div></div>`
        : pills + (res.can ? `<div class="center big" style="color:${COL.gold}">Cooler and waiting line full, so no can this time</div>` : ""))
        + `${gotCan && res.holes ? `<div class="center muted">🎯 ${res.holes} cornhole${res.holes > 1 ? "s" : ""} boosted your can</div>` : ""}
        ${res.newly.length ? `<div class="center big" style="color:${COL.gold}">Unlocked: ${res.newly.map(esc).join(", ")}!</div>` : ""}` : "";
    const { again, off, O, no } = againState();
    const potAmt = matchPot();
    const potHTML = potAmt ? `<div class="overpot" id="overPot"><span>PRIZE</span><i class="coin"></i><b id="overPotAmt">${S.potPaid ? 0 : short(potAmt)}</b></div>` : "";
    body = `<button class="backbtn overback" id="nextBtn" aria-label="Back to the clubhouse">‹</button>${head}${potHTML}${scorecardHTML()}${rewards}
      <button class="btn go ${no ? "nope" : "green"}" id="againBtn" ${O || S.kind === "career" ? 'style="font-size:19px"' : ""} ${off ? "disabled" : ""}>${again}</button>
      ${S.kind === "career" ? `<button class="btn" id="courtsBtn">RETURN HOME</button>` : ""}`;
  } else {
    body = `<div class="ribbon">INNING ${S.inning}</div>${scorecardHTML()}<div class="center" style="font-size:15px">${line}</div>
      <button class="swipehint" id="nextBtn">Inning ${S.inning + 1} in <b id="innCount">${INNING_CARD_SECS}</b>… tap or swipe up <span>⇡</span></button>`;
  }
  renderInningBody(body, sheet);
  if (S.phase === "over" && $("overPot") && !S.potPaid) { S.potPaid = true; setTimeout(potPayout, 1100); }
}
// The pot pays out: its coins pour into the winner's tile (a draw: half back to each).
function potPayout() {
  const potEl = $("overPot"), tiles = document.querySelectorAll("#inningBody .hero .hp"); if (!potEl || tiles.length < 2) return;
  const amt = pot(venue()), to = S.winner === null ? [0, 1] : [S.winner], src = potEl.getBoundingClientRect(), N = 10; let landed = 0;
  for (let i = 0; i < N; i++) {
    const t = tiles[to[i % to.length]].getBoundingClientRect(), c = document.createElement("i"); c.className = "coin flycoin";
    const x0 = src.left + src.width / 2, y0 = src.top + src.height / 2, tx = t.left + t.width / 2 + (Math.random() - 0.5) * 50, ty = t.top + t.height * 0.4;
    c.style.left = x0 + "px"; c.style.top = y0 + "px"; document.body.appendChild(c);
    setTimeout(() => { c.style.transform = `translate(${tx - x0}px, ${ty - y0}px) scale(.85)`; c.style.opacity = "0"; }, i * 90);
    setTimeout(() => { c.remove(); landed++; const a = $("overPotAmt"); if (a) a.textContent = short(Math.round(amt * (1 - landed / N))); if (landed % 3 === 0) sfx.tick(); }, i * 90 + 700);
  }
  setTimeout(() => { for (const k of to) { tiles[k].classList.remove("paid"); void tiles[k].offsetWidth; tiles[k].classList.add("paid"); } potEl.classList.add("empty"); sfx.win(); haptic("success"); }, N * 90 + 760);
}
// The rematch button: what it says and whether it can be tapped.
function againState() {
  const fee = S.kind === "career" && !isBeginner() ? venue().fee : 0, canAgain = career.coins >= fee || (S.kind === "career" && freeEntry(S.venue));
  const O = S.online, R = O && O.rematch, who = esc(S.names[1]), bot = S.kind === "career" && !O;
  const again = !canAgain ? "NOT ENOUGH COINS"
      : bot && S.botRematch === "asking" ? "WAITING FOR AN ANSWER…"
      : bot && S.botRematch === "declined" ? "REMATCH DECLINED"
      : bot ? (fee ? `REMATCH · <i class="coin"></i> ${short(fee)}` : "REMATCH · FREE")
      : !O ? "PLAY AGAIN" + (fee ? ` · <i class="coin"></i> ${short(fee)}` : "")
      : O.gone ? (O.noRematch ? "REMATCH DECLINED" : "OPPONENT LEFT")
      : R.me ? "WAITING FOR AN ANSWER…"
      : R.them ? `ACCEPT REMATCH · <i class="coin"></i> ${short(fee)}`
      : `THROWDOWN REMATCH · <i class="coin"></i> ${short(fee)}`;
  return { again, O, no: !!(O && O.gone) || S.botRematch === "declined", off: !(canAgain && !(O && R.me) && S.botRematch !== "asking") };
}
// Update just the rematch button (the card and its score bubble stay put).
function refreshAgain() {
  const b = $("againBtn"); if (!b || S.phase !== "over") return;
  const { again, off, no } = againState(); b.innerHTML = again; b.disabled = off; b.classList.toggle("nope", no); b.classList.toggle("green", !no);
}
// A big message across the screen (rematch answers and the like).
function screenMsg(text, ms = 2600) {
  let el = $("screenMsg");
  if (!el) { el = document.createElement("div"); el.id = "screenMsg"; document.body.appendChild(el); }
  el.innerHTML = text; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  clearTimeout(screenMsg.t); screenMsg.t = setTimeout(() => el.classList.remove("show"), ms);
}
function renderInningBody(body, sheet) {
  $("inningBody").innerHTML = body;
  const wrap = $("inningBody").querySelector(".card-wrap");
  if (wrap) wrap.scrollTop = wrap.scrollHeight;
  animateTotals();
  // The bubble's landing: a thud, a little shake.
  const hero = $("inningBody").querySelector(".hero");
  const vs = hero && hero.querySelector(".vs.left, .vs.right");
  if (vs) { // the winner's bag is tossed onto their game score, sits there, then bursts (the score counts up as it pops)
    const w = vs.classList.contains("left") ? 0 : 1, tile = hero.querySelectorAll(".hp")[w], num = tile.querySelector(".ht");
    // over the winner's game score, measured once the card is on screen (layout positions: the tiles are still flipping in)
    const place = () => {
      const cx = tile.offsetLeft + num.offsetLeft + num.offsetWidth / 2, cy = tile.offsetTop + num.offsetTop + num.offsetHeight / 2;
      vs.style.left = cx - vs.offsetWidth / 2 + "px"; vs.style.top = cy - vs.offsetHeight / 2 + "px";
      return [cx, cy];
    };
    // Animated with the Web Animations API (plain numbers, no CSS variables in keyframes, which iPhone Safari can skip).
    // With Reduce Motion on: no toss or burst, just a fade in, the 3-second sit, and a fade out.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, fx = w ? 130 : -130, fr = w ? 200 : -200;
    vs.style.opacity = "0";
    requestAnimationFrame(() => {
      place(); vs.style.opacity = "";
      if (calm) { vs.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 250, fill: "backwards" }); return; }
      vs.animate([ // tossed up from below the tile in an arc, spinning, and dropped onto the score
        { transform: `translate(${fx}px, 150px) rotate(${fr}deg) scale(.55)`, opacity: 0 },
        { transform: `translate(${fx * .8}px, 60px) rotate(${fr * .8}deg) scale(.7)`, opacity: 1, offset: .15 },
        { transform: `translate(${fx * .35}px, -70px) rotate(${fr * .3}deg) scale(1.1)`, opacity: 1, offset: .55 },
        { transform: "translate(0px, 0px) rotate(0deg) scale(1)", opacity: 1 },
      ], { duration: 700, delay: 250, easing: "cubic-bezier(.35,.1,.55,1)", fill: "backwards" });
      vs.animate([{ transform: "scale(1.25, .7)" }, { transform: "scale(.9, 1.12)", offset: .45 }, { transform: "scale(1, 1)" }], { duration: 300, delay: BAG_LAND_MS, easing: "ease-out" }); // the landing squash
    });
    const cv = vs.querySelector("canvas"); if (cv) { // in the player's secondary colour (pattern in the primary), so it stands out on their primary-coloured tile
      const g = (S.gear && S.gear[w]) || bagById(career.bag);
      const alt = g.c2 || (S.colors && S.colors[w] && palHex(S.colors[w].s)) || "#f2f2f2"; // (exclusive bags: the secondary, else white)
      paintBag(cv.getContext("2d"), 128, 128, { ...g, c: alt, c2: g.c });
    }
    vs.classList.add("burst");
    setTimeout(() => { if (!sheet.hidden) { sfx.thud(); haptic("thud"); hero.classList.add("landed"); } }, BAG_LAND_MS);
    setTimeout(() => {
      if (sheet.hidden) return;
      sfx.tick(); haptic("success");
      const [cx, cy] = place();
      const pop = vs.animate(calm ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.35)", opacity: 1, offset: .3 }, { transform: "scale(2.1)", opacity: 0 }],
        { duration: calm ? 300 : 450, easing: "ease-in", fill: "forwards" });
      pop.onfinish = () => vs.remove(); setTimeout(() => vs.remove(), 1000); // (gone either way)
      if (calm) return;
      for (let i = 0; i < 14; i++) {
        const sp = document.createElement("i"), a = i / 14 * Math.PI * 2 + Math.random() * .3, d = 45 + Math.random() * 35;
        sp.className = "spark"; sp.style.left = cx + "px"; sp.style.top = cy + "px"; sp.style.background = ["#3ee07a", "#ffd23a", "#ffffff"][i % 3];
        hero.appendChild(sp);
        sp.animate([{ transform: "translate(0px, 0px) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(.3)`, opacity: 0 }], { duration: 600, easing: "ease-out", fill: "forwards" });
        setTimeout(() => sp.remove(), 700);
      }
    }, BAG_BURST_MS);
  }
  $("nextBtn").onclick = () => { if (S.phase === "over") { sheet.hidden = true; openHub(); } else dismissScorecard(0, -1); };
  const goHome = () => { sheet.hidden = true; openHub(); showHubPage("home"); }; // home, where a new can is waiting in the cooler
  if ($("courtsBtn")) $("courtsBtn").onclick = goHome;
  if ($("againBtn")) $("againBtn").onclick = () => {
    if ((S.online && S.online.gone) || S.botRematch === "declined") { goHome(); return; } // no rematch: back to the clubhouse, like Return Home
    if (S.online) { wantRematch(); return; }
    if (S.kind === "career" && !S.botRematch) { // a computer opponent mulls it over, then says yes or no, like a person
      S.botRematch = "asking"; refreshAgain(); screenMsg(`Waiting for <b>${esc(S.names[1])}</b>…`);
      setTimeout(() => {
        if (S.phase !== "over" || S.botRematch !== "asking") return;
        const v = S.venue, o = S.opponent, canPay = career.coins >= VENUES[v].fee || freeEntry(v);
        if (canPay && Math.random() < 0.45) {
          S.botRematch = "accepted"; screenMsg(`<b>${esc(S.names[1])}</b> wants a rematch!`);
          setTimeout(() => { if (S.phase !== "over") return; sheet.hidden = true; startMatch("career", v, null, { name: o.name, avatar: o.avatar, style: o.style, colors: S.oppColors }); }, 900);
        } else { S.botRematch = "declined"; refreshAgain(); screenMsg(`<b>${esc(S.names[1])}</b> has declined the rematch`, 3000); sfx.thud(); }
      }, 2000 + Math.random() * 4000);
      return;
    }
    sheet.hidden = true; const k = S.kind, v = S.venue; openHub();
    if (k === "career") playCourt(v); else startMatch(k, v);
  };
  const body0 = $("inningBody");
  body0.style.transition = "none"; body0.style.transform = ""; body0.style.opacity = "";
  sheet.hidden = false;
}
// The between-innings scorecard stays up until it is tapped or swiped away.
function dismissScorecard(dx, dy) {
  const el = $("inningBody"), sheet = $("inningSheet");
  const len = Math.hypot(dx, dy) || 1;
  el.style.transition = "transform .28s ease-in, opacity .28s ease-in";
  el.style.transform = `translate(${dx / len * 700}px, ${dy / len * 900}px) rotate(${dx / len * 10}deg)`;
  el.style.opacity = "0";
  setTimeout(() => { sheet.hidden = true; el.style.transition = "none"; el.style.transform = ""; el.style.opacity = ""; nextInning(); }, 260);
}
{
  let start = null;
  const sheet = $("inningSheet"), el = $("inningBody");
  sheet.addEventListener("pointerdown", e => {
    if (S.phase !== "inning" || e.target.closest("button")) return;
    start = { x: e.clientX, y: e.clientY }; el.style.transition = "none";
  });
  sheet.addEventListener("pointermove", e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.02}deg)`;
    el.style.opacity = String(Math.max(0.3, 1 - Math.hypot(dx, dy) / 500));
  });
  const end = e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
    if (Math.hypot(dx, dy) > 70) dismissScorecard(dx, dy);
    else if (Math.hypot(dx, dy) < 12) dismissScorecard(0, -1); // a tap sends it up and away
    else { el.style.transition = "transform .2s, opacity .2s"; el.style.transform = ""; el.style.opacity = ""; }
  };
  sheet.addEventListener("pointerup", end);
  sheet.addEventListener("pointercancel", end);
}

// ───────────────────────── Clubhouse (career hub) and shop
let hubVenue = venueUnlocked(career.venue || 0) ? (career.venue || 0) : 0; // the court you played last
let sceneVenue = hubVenue; // the court shown behind the clubhouse (the practice card keeps it)
function openHub() {
  musicScene("hub");
  $("timeupMsg").hidden = true;
  $("io0").hidden = $("io1").hidden = $("iobag0").hidden = $("iobag1").hidden = true; $("boardInfo").hidden = true; $("potBubble").hidden = true;
  showTeamCoolers(["#e8392b", "#2f86ff"]); // the clubhouse view: red and blue
  if (career.activeMatch && S.kind === "career" && S.phase !== "hub" && !glitching) { glitchOut(); return; } // left a match some way we didn't plan for
  leaveOnline(); S.online = null;
  bbExit();
  S.phase = "hub"; S.world = new World(); clearBagMeshes(); S.end = null; S.plan = null; S.planVersion++;
  $("inningSheet").hidden = true; $("pause").hidden = true;
  if (hubVenue >= 0 && !venueUnlocked(hubVenue)) hubVenue = 0;
  renderHub(); $("hub").hidden = false; document.body.classList.add("inhub"); ui();
  hubWake();
  if (career.justGraduated) { career.justGraduated = false; save(); setTimeout(() => { sfx.win(); haptic("success"); showInfo(`<div class="lifebig">🎓</div><h2>You're a Rookie!</h2><div class="muted">Bags &amp; Boards is unlocked, your cans can be better than Picnic White now, and you're on this month's season titles. Nice throwing!</div>`); }, 700); }
  else if (career.roughOffer != null && S.kind === "career") setTimeout(offerStarTrade, 900);
  else if (S.kind === "career" && career.colorNag >= 5 && !career.colors && !career.colorNagOff) setTimeout(offerColors, 900);
  else if (S.kind === "career") setTimeout(offerWelcome, 900);

}
// Idle clubhouse: after 5 seconds without a touch it fades to 50% so the court shows through. The first tap only wakes it
// (back to 100%), so nothing gets pressed by accident; after that the buttons work as usual.
let hubIdleT = null;
function hubWake() {
  $("hub").classList.remove("idle"); clearTimeout(hubIdleT);
  // (the clubhouse no longer fades: the courts have their own page now, so nothing hides the view)
}
for (const type of ["pointerdown", "click"]) $("hub").addEventListener(type, e => {
  if ($("hub").classList.contains("idle")) { e.stopPropagation(); e.preventDefault(); if (type === "click") hubWake(); return; }
  if (type === "pointerdown") hubWake();
}, true);
// 1,500 → 1.5K, 2,000,000 → 2M
// Shrink a number in a court-card bubble until it fits (big buy-ins on narrow phones).
function fitChips(root) {
  const bs = [...root.querySelectorAll(".venue.cur .facts .chip b")]; let min = 99;
  for (const b of bs) {
    b.style.fontSize = ""; let size = parseFloat(getComputedStyle(b).fontSize);
    while (b.getBoundingClientRect().width > b.parentElement.clientWidth - 10 && size > 9) b.style.fontSize = (size -= 0.5) + "px";
    min = Math.min(min, size);
  }
  for (const b of bs) b.style.fontSize = min + "px"; // the whole row at one size
}
// The practice card: first in the courts carousel, free, alone or with friends on one phone.
const practicePeek = cls => `<div class="venue side ${cls}" data-go="-1"><div class="lvlno">Free play</div><h3>Practice</h3></div>`;
function renderPracticeCard() {
  const v = VENUES[sceneVenue];
  $("venueCard").innerHTML = `<div class="venue cur"><div class="lvlno">Free play</div><h3>Practice</h3>
    <div class="muted" style="margin:6px 0 4px">No entry fee, no stars. Play alone or with friends on one phone.</div>
    <button class="btn green go" id="playBtn">PRACTICE · FREE</button></div>${`<div class="venue side next" data-go="0"><div class="lvlno">Court 1 of ${VENUES.length}</div><h3>${esc(VENUES[0].name)}</h3></div>`}
    <div class="vdots"><i class="on"></i>${VENUES.map(() => `<i></i>`).join("")}</div>`;
  for (const el of $("venueCard").querySelectorAll("[data-go]")) el.onclick = () => { hubVenue = +el.dataset.go; renderHub(); };
  $("playBtn").onclick = () => { initAudio(); openPractice(); };
  renderHubExtras(); rollSeason(); renderSeasonBadge(); renderDaily(); renderBBBtn();
}
// A player's name in their tile: as big as the tile's name row allows (about a third of the tile's height, up to 26px),
// shrinking only as much as a long name needs to fit the width; past 14px it's cut off with "…".
function fitName(el) {
  const card = el.closest(".card"); if (!card || !card.clientWidth) { requestAnimationFrame(() => fitName(el)); return; }
  let size = Math.min(26, Math.max(14, Math.round(card.clientHeight * 0.3)));
  el.style.fontSize = size + "px";
  while (el.scrollWidth > el.clientWidth + 1 && size > 14) el.style.fontSize = (size -= 1) + "px";
}
const refitNames = () => { for (const p of [0, 1]) { const nm = $("name" + p); if (nm) fitName(nm); } };
addEventListener("resize", refitNames); document.fonts?.ready.then(refitNames);
function short(n) { return String(bigNum(n)).replace(/\.0(?=[KMB])/, ""); } // 1.5K, 2.3M ... one decimal (10K, not 10.0K)
function renderHub() {
  $("coins").textContent = bigNum(career.coins);
  $("stars").textContent = bigNum(career.stars);
  if (hubVenue < 0) { renderPracticeCard(); return; }
  sceneVenue = hubVenue;
  const v = VENUES[hubVenue], open = venueUnlocked(hubVenue), have = courtStars(hubVenue), full = have >= v.max;
  buildVenue(v.id); setBoardDesign(isBeginner() ? "plain" : career.board, career.colors); // the clubhouse shows your own board in your colours (Beginners: the plain one)
  venueAmbience(v.id, Math.round((v.wind[0] + v.wind[1]) / 2));
  const prev = hubVenue ? VENUES[hubVenue - 1] : null;
  const track = `<div class="courtstars"><span>⭐ ${have.toLocaleString()} / ${v.max.toLocaleString()}</span><div class="progress"><i style="width:${Math.min(100, have / v.max * 100)}%"></i></div><span class="muted">${full ? "Complete!" : hubVenue < VENUES.length - 1 ? (VENUES[hubVenue + 1].soon ? "Court " + (hubVenue + 2) + " coming soon" : "to open Court " + (hubVenue + 2)) : "to finish the tour"}</span></div>`;
  // A carousel: this court in the middle, the previous and next ones peeking in at the sides. Swipe to move.
  // The side cards show the same top as the front card (centred label and name), so nothing jumps as they swipe in.
  const peek = (i, cls) => i === -1 ? practicePeek(cls) : i < 0 || i >= VENUES.length ? "" : `<div class="venue side ${cls}" data-go="${i}"><div class="lvlno">Court ${i + 1} of ${VENUES.length}</div><h3>${venueUnlocked(i) ? "" : "🔒 "}${esc(VENUES[i].name)}</h3></div>`;
  $("venueCard").innerHTML = `${peek(hubVenue - 1, "prev")}<div class="venue cur"><div class="lvlno">Court ${hubVenue + 1} of ${VENUES.length}</div><h3>${esc(v.name)}</h3>
    <div class="facts">${chip("Entry", freeEntry(hubVenue) ? "Free" : '<i class="coin"></i> ' + short(v.fee))}${isBeginner() ? chip("Win", "🥫 Can") : chip("Payout", '<i class="coin"></i> ' + short(pot(v)))}${chip("Stars", `+${starsForWin(hubVenue)}/−${starsForLoss(hubVenue)}`)}${chip("Wind", v.wind[0] === v.wind[1] ? `${v.wind[0]}` : `${v.wind[0]}–${v.wind[1]}`)}</div>
    ${open ? track : ""}
    ${open ? "" : v.soon ? `<div class="locked">🚧 Coming soon</div>` : `<div class="locked">🔒 Earn all ${prev.max} ⭐<br>at ${esc(prev.name)}</div>`}<button class="btn green go" id="playBtn"></button></div>${peek(hubVenue + 1, "next")}
    <div class="vdots"><i></i>${VENUES.map((_, i) => `<i class="${i === hubVenue ? "on" : ""}"></i>`).join("")}</div>`;
  for (const el of $("venueCard").querySelectorAll("[data-go]")) el.onclick = () => { hubVenue = +el.dataset.go; renderHub(); };
  fitChips($("venueCard")); document.fonts?.ready.then(() => fitChips($("venueCard")));
  $("playBtn").onclick = () => { initAudio(); playCourt(hubVenue); };
    const play = $("playBtn"), afford = career.coins >= v.fee || freeEntry(hubVenue);
  renderHubExtras(); rollSeason(); renderSeasonBadge(); renderDaily(); renderBBBtn();
  const nb = newCount(); $("gearBadge").hidden = !nb; $("gearBadge").textContent = nb; // items your cards just unlocked: they're in Bags & Boards
  play.disabled = !open || !afford;
  play.innerHTML = !open ? (v.soon ? "COMING SOON" : "LOCKED") : !afford ? (dailyReady() ? "NOT ENOUGH COINS · OPEN 🎁" : `NOT ENOUGH COINS · 🎁 IN ${timeText(giftNextIn())}`) : isBeginner() ? "PLAY · FREE" : houseCovers(hubVenue) ? "PLAY · ON THE HOUSE" : `PLAY · <i class="coin"></i> ${short(v.fee)}`;
}
// Game Center: the iPhone app signs the player in and opens Apple's leaderboards.
// Game Center: your handle defaults to your Game Center name until you choose your own.
window.__gcPlayer = p => {
  gcSignedIn = p ? String(p.name || "Signed in") : ""; gcPlayerId = p && p.id ? String(p.id) : ""; gcIdTemporary = !!(p && p.persistent === false);
  if (!$("avatarSheet").hidden && ptab === "settings") renderProfile();
  if (p && p.name && !career.handleSet) { career.handle = String(p.name).slice(0, 24); save(); }
  if (p) { postScores(); joinSeason(); }
};
window.__gcPhoto = url => {
  if (typeof url !== "string" || !url.startsWith("data:image/png;base64,")) return;
  gcPhoto = url;
  if (!career.avatarSet) { career.avatar = "gc"; save(); } // default to your Game Center picture
  renderHubExtras();
};
window.__gcMessage = m => { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; $("hub").appendChild(t); setTimeout(() => t.remove(), 3400); };
// ── Clubhouse pages and the bottom bar
let hubPage = "home";
function showHubPage(p) {
  hubPage = p; $("hub").classList.toggle("page-home", p === "home"); $("hub").classList.toggle("page-courts", p === "courts");
  for (const b of document.querySelectorAll("#navbar button")) b.classList.toggle("on", b.dataset.nav === (p === "courts" ? "home" : p));
  renderHub();
}
$("courtsBack").onclick = () => showHubPage("home");
$("throwBagsBtn").onclick = () => { initAudio(); showHubPage("courts"); };
const PAGES = ["shop", "avatarSheet", "bbSheet", "helpSheet", "practiceSheet", "rankSheet"];
function closePages() { for (const id of PAGES) $(id).hidden = true; }
function shopMode(m) { const el = $("shop"); el.classList.toggle("mode-store", m === "store"); el.classList.toggle("mode-gear", m === "gear"); $("shopTitle").textContent = m === "store" ? "Store" : m === "gear" ? "Bags & Boards" : "Pro Shop"; }
for (const b of document.querySelectorAll("#navbar button")) b.onclick = () => {
  const n = b.dataset.nav;
  closePages();
  if (n === "rank") { openSeason(); return; }
  if (n === "home") showHubPage("home");
  else if (n === "store") { shopMode("store"); shopMsg = ""; shopTab = "store"; renderShop(); $("shop").hidden = false; $("shop").classList.add("noback"); }
  else if (n === "gear" && isBeginner()) showInfo(`<div class="lifebig">🔒</div><h2>Bags &amp; Boards</h2><div class="muted">Unlocks when you reach <b>Rookie</b>: win ${BEGINNER_WINS} matches.<br><br>${beginnerHTML()}.</div>`);
  else if (n === "gear") { shopMode("gear"); shopTab = "bags"; openShopNews(); $("shop").classList.add("noback"); }
  else if (n === "settings") { openAvatars("settings"); $("avatarSheet").classList.add("noback"); }
};
// which bottom-bar button is lit: the page that's open, else Home
function syncNavbar() {
  const gear = document.querySelector('#navbar [data-nav="gear"]'); if (gear && gear.classList.contains("locked") !== isBeginner()) gear.classList.toggle("locked", isBeginner());
  const on = !$("rankSheet").hidden ? "rank" : !$("shop").hidden ? ($("shop").classList.contains("mode-store") ? "store" : "gear") : !$("avatarSheet").hidden && $("avatarSheet").classList.contains("noback") ? "settings" : "home";
  for (const b of document.querySelectorAll("#navbar button")) { const lit = b.dataset.nav === on; if (b.classList.contains("on") !== lit) b.classList.toggle("on", lit); }
  const top = $("hub").querySelector(".hubtop"), nav = $("navbar");
  if (!$("hub").hidden && top && nav) {
    const t = Math.round(top.getBoundingClientRect().bottom + 8) + "px", n = Math.round(innerHeight - nav.getBoundingClientRect().top) + "px", r = document.documentElement.style;
    if (r.getPropertyValue("--topbar-h") !== t) r.setProperty("--topbar-h", t);
    if (r.getPropertyValue("--navbar-h") !== n) r.setProperty("--navbar-h", n);
  }
}
function openRankings() { if (nativeBridge && nativeBridge.leaderboards) postNative("leaderboards", ""); else window.__gcMessage("Rankings are in the iPhone app"); };
// Swiping the court card left or right moves to the next or previous court.
{
  const car = $("venueCard"); let sw = null;
  car.addEventListener("pointerdown", e => { sw = { x: e.clientX, y: e.clientY, dx: 0, id: e.pointerId }; });
  car.addEventListener("pointermove", e => {
    if (!sw) return;
    sw.dx = e.clientX - sw.x;
    if (!sw.on && Math.abs(sw.dx) > 8 && Math.abs(sw.dx) > Math.abs(e.clientY - sw.y)) { sw.on = true; car.classList.add("dragging"); car.setPointerCapture(sw.id); }
    if (!sw.on) return;
    const edge = (sw.dx > 0 && hubVenue === -1) || (sw.dx < 0 && hubVenue === VENUES.length - 1);
    const dx = edge ? sw.dx * 0.3 : sw.dx; // resist past the first and last court
    for (const c of car.querySelectorAll(".venue")) c.style.transform = `translateX(${dx}px)`;
  });
  const end = () => {
    if (!sw) return;
    const s0 = sw; sw = null; car.classList.remove("dragging");
    if (!s0.on) return;
    const dir = s0.dx < -50 ? 1 : s0.dx > 50 ? -1 : 0, to = hubVenue + dir;
    const w = (car.querySelector(".venue.cur") || car).offsetWidth + 8;
    if (dir && to >= -1 && to < VENUES.length) {
      for (const c of car.querySelectorAll(".venue")) c.style.transform = `translateX(${-dir * w}px)`;
      sfx.tick(); haptic("light");
      setTimeout(() => { hubVenue = to; renderHub(); }, 260);
    } else for (const c of car.querySelectorAll(".venue")) c.style.transform = "";
  };
  car.addEventListener("pointerup", end); car.addEventListener("pointercancel", end);
  // a click right after a swipe shouldn't also open a side court
  car.addEventListener("click", e => { if (car.classList.contains("dragging")) e.stopPropagation(); }, true);
}

let shopTab = "bags";
function swatch(item, kind) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 128;
  const ctx = c.getContext("2d");
  if (kind === "bags") paintBag(ctx, 128, 128, item.premium ? item : bagInColors(item, boardColors(item))); // (bags: in the shop's colours, like the boards)
  else { ctx.save(); ctx.scale(0.5, 0.5); ctx.translate(64, 0); const tmp = document.createElement("canvas"); tmp.width = 128; tmp.height = 256; paintBoard(tmp.getContext("2d"), 128, 256, item); ctx.drawImage(tmp, 0, 0); ctx.restore(); }
  return c;
}
// Store preview: tap a bag or board in the shop to see it large, with a switch between random colours and yours.
// The switch is the shop's own "My colors" setting, so the list behind follows it. Its button does what the row's does.
function openItemPreview(it, kind, rowBtn) {
  const painted = kind === "bags" ? !it.premium : !(it.fixed || it.paint === "plain");
  const draw = () => {
    const box = $("prevArt"); box.innerHTML = "";
    const c = document.createElement("canvas");
    if (kind === "bags") { c.width = c.height = 320; paintBag(c.getContext("2d"), 320, 320, it.premium ? it : bagInColors(it, boardColors(it))); c.className = "prevbag"; }
    else { c.width = 240; c.height = 480; paintBoard(c.getContext("2d"), 240, 480, it); c.className = "prevboard"; const f = boardColors(it); if (painted) c.style.borderColor = palHex(f.s); }
    box.appendChild(c);
    const sw = $("prevSwitch"); if (sw) { sw.classList.toggle("on", boardMine); sw.setAttribute("aria-checked", boardMine ? "true" : "false"); }
    for (const l of document.querySelectorAll("#livesBody .prevlbl")) l.classList.toggle("lit", (l.dataset.side === "1") === boardMine);
  };
  const stats = kind === "bags" ? `${FEEL[it.feel].label} slide · Accuracy ${it.acc} · Control ${it.ctrl} · Spin ${it.spin}` : `Surface: ${SURF_NAMES[it.surf || 0]} · Bounce: ${BOUNCE_NAMES[it.bounce || 0]}`;
  $("livesBody").innerHTML = `<h2 style="margin:0 0 4px">${esc(it.name)}</h2><div class="muted" style="font-size:13px">${stats}</div>
    <div id="prevArt" class="prevart ${kind}"></div>
    ${painted ? `<div class="prevrow"><span class="prevlbl" data-side="0">🎲 Random</span><button id="prevSwitch" class="prevswitch" role="switch" aria-label="Show in my colors"><i></i></button><span class="prevlbl" data-side="1">🎨 My colors</span></div>
      ${career.colors ? "" : `<div class="muted" style="font-size:12px;margin-top:6px">You haven't picked colors yet, so yours change each match. <button class="linkbtn" id="prevPick">Pick my colors</button></div>`}`
    : `<div class="muted" style="font-size:13px;margin-top:4px">${kind === "bags" ? "These bags" : "This board"} always ${kind === "bags" ? "look" : "looks"} like this.</div>`}
    <div class="prevbtns"><button class="btn" id="prevClose">CLOSE</button>${rowBtn && !rowBtn.disabled ? `<button class="${rowBtn.className}" id="prevAct">${rowBtn.innerHTML}</button>` : ""}</div>`;
  if ($("prevSwitch")) $("prevSwitch").onclick = () => { boardMine = !boardMine; sfx.tick(); haptic("light"); draw(); renderShop(); };
  for (const l of document.querySelectorAll("#livesBody .prevlbl")) l.onclick = () => { if ((l.dataset.side === "1") !== boardMine) $("prevSwitch").click(); };
  if ($("prevPick")) $("prevPick").onclick = () => { $("livesSheet").hidden = true; closePages(); openAvatars("colours"); $("avatarSheet").classList.add("noback"); };
  $("prevClose").onclick = () => { $("livesSheet").hidden = true; };
  if ($("prevAct")) $("prevAct").onclick = () => { $("livesSheet").hidden = true; rowBtn.click(); };
  draw(); $("livesSheet").hidden = false;
}
// ── Real-money store. Inside the iPhone app purchases go through Apple (StoreKit, via the native bridge); in a browser
// the buttons explain that.
const storePrices = {};
let pendingBuy = null, shopMsg = "";
const canBuy = () => !!(nativeBridge && nativeBridge.purchase);
// Where paid random items aren't allowed (Belgium, the Netherlands), the Store doesn't sell cans; the app tells us the storefront.
let storeCountry = "";
const noPaidCans = () => ["BEL", "NLD"].includes(storeCountry);
window.__storePrices = prices => { if (prices && prices.__country) { storeCountry = String(prices.__country); delete prices.__country; } Object.assign(storePrices, prices || {}); if (!$("shop").hidden) renderShop(); };
window.__purchaseComplete = (id, ok, message, restored) => {
  if (pendingBuy === id) pendingBuy = null;
  if (ok) {
    const item = grantPurchase(id, !!restored);
    if (item && !restored) { shopMsg = item.kind === "coins" ? `+${item.coins.toLocaleString()} coins!` : item.kind === "caps" ? `+${item.caps} bottle caps!` : item.kind === "throws" ? `+${item.throws} Bullseye throw${item.throws > 1 ? "s" : ""}!` : item.kind === "spins" ? `+${item.spins} Daily Drop${item.spins > 1 ? "s" : ""}!` : item.kind === "tip" ? `Thank you for the ${item.title.toLowerCase()}! 💚` : item.kind === "can" ? (career.canBacklog?.length ? `${item.title} will go in your cooler when a slot opens.` : `${item.title} is in your cooler!`) : `${item.title} unlocked!`; sfx.win(); haptic("success"); }
  } else if (message) shopMsg = message;
  renderShop(); renderHub(); if (!$("bbSheet").hidden) renderBBSheet(ok ? "" : message); if (S.kind === "bullseye" && !$("livesSheet").hidden && $("livesBody").querySelector("[data-bbbuy]")) bbBuyPopup(ok ? "" : message); if (!$("wheelSheet").hidden && !wheelSpin) openWheel(ok ? "" : message);
  if (!$("livesSheet").hidden && $("livesBody").querySelector("[data-tip]")) { const it = ok && STORE.find(x => x.id === id); openTipJar(it && it.kind === "tip" && !restored ? `Thank you for the ${it.title.toLowerCase()}! 💚` : ok ? "" : message); }
};
// Tip Jar popup: six fixed tip amounts (Apple only allows set prices). A tip unlocks nothing; it's a thank-you.
function openTipJar(msg = "") {
  const price = it => storePrices[it.id] || it.price;
  const tips = STORE.filter(x => x.kind === "tip");
  $("livesBody").innerHTML = `<div style="font-size:44px">🫙</div><h2 style="margin:4px 0">Tip Jar</h2>
    <div class="muted" style="font-size:13px">Tips help us keep making the game. They don't unlock anything, they just make our day.</div>
    <div class="tipgrid">${tips.map(t => `<button class="tipbtn" data-tip="${t.id}"${pendingBuy === t.id ? " disabled" : ""}><span class="ic">${t.icon}</span><b>${pendingBuy === t.id ? "…" : price(t)}</b><small>${t.title}</small></button>`).join("")}</div>
    ${career.tips ? `<div class="muted" style="font-size:12px">You've tipped ${career.tips} time${career.tips > 1 ? "s" : ""}. Thank you! 💚</div>` : ""}
    ${msg ? `<div class="shoptoast">${esc(msg)}</div>` : ""}
    <button class="btn" id="tipClose" style="margin-top:10px">CLOSE</button>`;
  for (const b of document.querySelectorAll("[data-tip]")) b.onclick = () => buy(b.dataset.tip);
  $("tipClose").onclick = () => { $("livesSheet").hidden = true; };
  $("livesSheet").hidden = false;
}
window.__restoreDone = count => { shopMsg = count ? "Purchases restored" : "Nothing to restore"; renderShop(); renderHub(); };
function buy(id) {
  if (!canBuy()) { shopMsg = "Purchases are available in the iPhone app."; renderShop(); return; }
  pendingBuy = id; shopMsg = ""; postNative("purchase", id); renderShop();
}
// Cards collected toward an item (from cans).
function cardProgress(cat, it) {
  if (it.premium || !it.price) return "";
  const have = career.cards[cardKey(cat, it)] || 0, need = cardsNeeded(cat, it);
  return `<div class="cardprog">🃏 ${have}/${need}<div class="progress"><i style="width:${have / need * 100}%"></i></div></div>`;
}
// Drawn pictures for the Store's coin packs (SVG, 100×100), in the same gold as the game's coins.
function coinArt(kind) {
  const n = v => Math.round(v * 10) / 10;
  const face = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#caF)" stroke="#a86e00" stroke-width="${n(r * .13)}"/><circle cx="${x}" cy="${y}" r="${n(r * .7)}" fill="none" stroke="#c98a00" stroke-width="${n(r * .07)}" opacity=".7"/><text x="${x}" y="${n(y + r * .36)}" text-anchor="middle" font-family="Nunito,system-ui,sans-serif" font-weight="900" font-size="${n(r * 1.05)}" fill="#8a5600">$</text>`;
  const flat = (x, y, rx, ry, h) => `<path d="M${n(x - rx)} ${y}v${h}a${rx} ${ry} 0 0 0 ${2 * rx} 0v-${h}z" fill="url(#caE)" stroke="#8a5600" stroke-width="1"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#caF)" stroke="#a86e00" stroke-width="1.2"/>`;
  const stack = (x, base, count, rx = 17, ry = 6, h = 6) => Array.from({ length: count }, (_, i) => flat(x, base - i * h, rx, ry, h)).join("");
  const defs = `<defs><radialGradient id="caF" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6b0"/><stop offset=".38" stop-color="#ffd23a"/><stop offset=".7" stop-color="#e8a010"/><stop offset="1" stop-color="#b07400"/></radialGradient><linearGradient id="caE" x1="0" x2="1"><stop offset="0" stop-color="#b07400"/><stop offset=".35" stop-color="#f2b220"/><stop offset="1" stop-color="#9a6400"/></linearGradient></defs>`;
  let g = "";
  if (kind === "handful") g = face(29, 38, 20) + face(64, 34, 20) + face(48, 76, 20);
  else if (kind === "pile") g = stack(31, 86, 10) + stack(69, 86, 7);
  else if (kind === "bag") g = `<path d="M38 22h24l-6 10c18 6 28 22 28 40 0 14-10 20-34 20S16 86 16 72c0-18 10-34 28-40z" fill="#c8955a" stroke="#7a5228" stroke-width="3"/><path d="M36 31h28" stroke="#7a5228" stroke-width="5" stroke-linecap="round"/><text x="50" y="76" text-anchor="middle" font-family="Nunito,system-ui,sans-serif" font-weight="900" font-size="30" fill="#7a5228">$</text>` + face(80, 82, 12) + face(20, 86, 10);
  else if (kind === "cooler") g = face(36, 30, 10) + face(54, 26, 10) + face(66, 32, 9) + `<rect x="18" y="38" width="64" height="44" rx="7" fill="#2f7fd6" stroke="#174a85" stroke-width="3"/><rect x="14" y="31" width="72" height="12" rx="5" fill="#f4f7fb" stroke="#9aa7b8" stroke-width="3"/><rect x="40" y="48" width="20" height="6" rx="3" fill="#174a85"/>` + flat(13, 88, 9, 3.5, 3) + flat(31, 93, 9, 3.5, 3) + flat(70, 93, 9, 3.5, 3) + flat(88, 87, 9, 3.5, 3) + face(91, 72, 8);
  else if (kind === "truck") g = `<g transform="translate(-4 -8) scale(1.12)">` + face(38, 40, 17) + face(16, 50, 7) + face(58, 49, 7) + `<rect x="4" y="50" width="62" height="20" rx="3" fill="#e0402c" stroke="#8a1e12" stroke-width="3"/><path d="M66 70V40h15l12 14v16z" fill="#e0402c" stroke="#8a1e12" stroke-width="3" stroke-linejoin="round"/><path d="M71 45h8l8 10H71z" fill="#bfe6ff" stroke="#8a1e12" stroke-width="2"/>` + [18, 80].map(x => `<circle cx="${x}" cy="74" r="9" fill="#2a2a2a"/><circle cx="${x}" cy="74" r="4" fill="#bbb"/>`).join("") + "</g>";
  return `<svg class="coinart" viewBox="0 0 100 100" aria-hidden="true">${defs}${g}</svg>`;
}
function storeHTML() {
  const price = it => storePrices[it.id] || it.price;
  const btn = it => {
    const owned = it.kind === "once" && career.purchases.includes(it.id);
    if (owned) return `<button class="btn" disabled>OWNED</button>`;
    if (pendingBuy === it.id) return `<button class="btn" disabled>…</button>`;
    return `<button class="btn green" data-buy="${it.id}">${price(it)}</button>`;
  };
  const sw = keys => `<div class="swrow">${keys.filter(k => !k.startsWith("trail")).map(k => `<canvas data-sw="${k}" width="80" height="80"></canvas>`).join("")}</div>`;
  const starter = STORE.find(x => x.id === PID("starterpack"));
  const parts = [];
  if (!career.purchases.includes(starter.id)) parts.push(`<div class="storeitem hero"><span class="tag">${starter.tag}</span><div><h4>${starter.title} <span class="was"><s>${starter.value}</s> ${starter.off}% OFF</span></h4><div class="sub">${starter.blurb}</div>${welcomeLeft() > 0 ? `<div class="sub">Ends in ${timeText(welcomeLeft())}</div>` : ""}${sw(starter.grants)}</div>${btn(starter)}</div>`);
  // Tiles, three across: sets first, then cans, coins and bottle caps.
  const tile = (it, icon, title, sub = "", extra = "") => `<div class="storetile">${it.tag ? `<span class="tag">${it.tag}</span>` : ""}<div class="ic">${icon}</div><h4>${title}</h4>${sub ? `<div class="sub">${sub}</div>` : ""}${btn(it)}${extra}</div>`;
  const grid = tiles => `<div class="storegrid">${tiles.join("")}</div>`;
  const sets = STORE.filter(x => x.kind === "once" && x.id !== starter.id).map(it => tile(it, it.id === PID("trails") ? "✨" : sw(it.grants), it.title, "", `<button class="linkbtn oddslink" data-set="${it.id}">What's inside</button>`).replace('<div class="storetile">', `<div class="storetile settile" data-setile="${it.id}">`));
  if (sets.length) parts.push(`<div class="label">Sets</div>`, grid(sets));
  parts.push(`<div class="label">Cans</div>`, grid(STORE.filter(x => x.kind === "can" && !(noPaidCans() )).map(it => { const c = canById(it.can), g = canGuarantee(c); return tile(it, canPic(it.can, "store"), it.title.replace(/ can$/, ""), `${c.pulls} prizes · ${g.cards}+ cards`, `<button class="linkbtn oddslink" data-odds="${it.can}">Odds</button>`); })));
  parts.push(`<div class="storenote"><button class="linkbtn" id="oddsBtn">What's in a can?</button></div>`);
  parts.push(`<div class="label">Coins</div>`, grid(STORE.filter(x => x.kind === "coins").map(it => tile(it, it.art ? coinArt(it.art) : it.icon, short(it.coins), it.title))));
  parts.push(`<div class="label">Bottle caps</div>`, grid(STORE.filter(x => x.kind === "caps").map(it => tile(it, '<i class="bcap" style="width:38px;height:38px"></i>', it.caps.toLocaleString(), it.title))));
  parts.push(`<div class="storeitem tipjar" id="tipJarBtn"><div class="ic">🫙</div><div><h4>Tip Jar</h4><div class="sub">Enjoying the game? Leave a tip for the folks at __GAME_STUDIO__.</div></div><button class="btn go">TIP</button></div>`);
  parts.push(`<div class="storenote">No ads, ever. Coins and items are for the game only and have no cash value. Your progress is saved to your Game Center account.<br><button class="linkbtn" id="restoreBtn">Restore purchases</button></div>`);
  if (shopMsg) parts.push(`<div class="shoptoast">${esc(shopMsg)}</div>`);
  return parts.join("");
}
function renderShop() {
  $("shopCoins").textContent = bigNum(career.coins); $("shopCaps").textContent = bigNum(career.caps);
  const TAB_CAT = { bags: "bag", boards: "board", throw: "trail", hole: "fx" };
  for (const b of document.querySelectorAll("#shop .tabs button")) {
    b.classList.toggle("on", b.dataset.tab === shopTab);
    const n = TAB_CAT[b.dataset.tab] ? newCount(TAB_CAT[b.dataset.tab]) : 0;
    b.querySelector(".nbadge")?.remove();
    if (n) b.insertAdjacentHTML("beforeend", `<i class="nbadge">${n}</i>`);
  }
  // An item's badge: NEW! when cards have just unlocked it (it's now yours to equip).
  const itemBadge = (catKey, id) => { const nb = (career.newCards || {})[`${catKey}:${id}`]; return nb && nb.unlocked ? `<i class="nbadge item-badge" data-new="${catKey}:${id}">NEW!</i>` : ""; };
  const list = $("shopItems"); list.innerHTML = "";
  if (shopTab === "store") {
    list.innerHTML = storeHTML();
    for (const c of list.querySelectorAll("canvas[data-sw]")) {
      const [type, key] = c.dataset.sw.split(":"), ctx = c.getContext("2d");
      if (type === "bag") paintBag(ctx, 80, 80, bagById(key));
      else { const tmp = document.createElement("canvas"); tmp.width = 80; tmp.height = 160; paintBoard(tmp.getContext("2d"), 80, 160, boardById(key)); ctx.drawImage(tmp, 20, 0, 40, 80); }
    }
    for (const b of list.querySelectorAll("[data-buy]")) b.onclick = () => buy(b.dataset.buy);
    $("oddsBtn").onclick = () => showInfo(cansInfoHTML());
    for (const b of document.querySelectorAll("[data-odds]")) b.onclick = () => showInfo(canOddsHTML(b.dataset.odds, true));
    for (const t of list.querySelectorAll("[data-setile]")) t.onclick = e => { if (!e.target.closest("[data-buy]")) openSetInfo(t.dataset.setile); };
    $("tipJarBtn").onclick = () => openTipJar();
    $("restoreBtn").onclick = () => { if (!canBuy()) { shopMsg = "Restore works in the iPhone app."; renderShop(); return; } shopMsg = "Restoring…"; postNative("restore", ""); renderShop(); };
    return;
  }
  if (shopTab === "throw" || shopTab === "hole") {
    const isThrow = shopTab === "throw", all = isThrow ? TRAILS : EFFECTS, mine = isThrow ? career.trails : career.effects;
    list.insertAdjacentHTML("beforeend", `<div class="label">${isThrow ? "Throw effects: a trail behind your bag" : "Cornhole effects: when your bag drops in"}</div>`);
    for (const it of all) {
      const owned = mine.includes(it.id), equipped = (isThrow ? career.trail : career.effect) === it.id;
      const row = document.createElement("div"); row.className = "item" + (equipped ? " eq" : "");
      row.innerHTML = `${itemBadge(isThrow ? "trail" : "fx", it.id)}<div class="fxicon">${it.icon}</div><div><h4>${esc(it.name)}</h4><div class="muted">${esc(it.blurb)}</div>${owned ? "" : cardProgress(catByKey(isThrow ? "trail" : "fx"), it)}</div>`;
      const btns = document.createElement("div"); btns.className = "fxbtns";
      const main = document.createElement("button");
      main.className = "btn " + (equipped ? "" : owned ? "blue" : "green");
      const cost = cardPrice(catByKey(isThrow ? "trail" : "fx"), it), off = cost < it.price;
      main.innerHTML = equipped ? "EQUIPPED" : owned ? "EQUIP" : it.price ? `${off ? `<s class="was">${short(it.price)}</s> ` : ""}<i class="coin"></i> ${short(cost)}` : "FREE";
      main.disabled = equipped || (!owned && career.coins < cost);
      main.onclick = () => {
        if (!owned) { career.coins -= cost; mine.push(it.id); delete career.cards[cardKey(catByKey(isThrow ? "trail" : "fx"), it)]; }
        if (isThrow) career.trail = it.id; else career.effect = it.id;
        save(); renderShop(); renderHub();
      };
      btns.appendChild(main);
      if (it.id !== "none") {
        const prev = document.createElement("button"); prev.className = "btn ghost"; prev.textContent = "▶ Preview";
        prev.onclick = () => previewEffect(isThrow ? "throw" : "hole", it.id);
        btns.appendChild(prev);
      }
      row.appendChild(btns); list.appendChild(row);
    }
    wireNewBadges();
    return;
  }
  const items = shopTab === "bags" ? BAGS : BOARDS;
  // the shop shows painted bags and boards in random colours; this switch shows them in yours
  list.insertAdjacentHTML("beforeend", `<div class="mycols"><button data-mine="0" class="${boardMine ? "" : "on"}">RANDOM COLORS</button><button data-mine="1" class="${boardMine ? "on" : ""}">🎨 MY COLORS</button></div>`);
  for (const b of list.querySelectorAll("[data-mine]")) b.onclick = () => { boardMine = b.dataset.mine === "1"; renderShop(); };
  for (const it of items) {
    const owned = (shopTab === "bags" ? career.bags : career.boards).includes(it.id), equipped = (shopTab === "bags" ? career.bag : career.board) === it.id;
    const row = document.createElement("div"); row.className = "item" + (equipped ? " eq" : "");
    const btn = document.createElement("button");
    row.insertAdjacentHTML("beforeend", itemBadge(shopTab === "bags" ? "bag" : "board", it.id));
    const sw = swatch(it, shopTab); sw.classList.add("tapprev"); sw.onclick = () => openItemPreview(it, shopTab, btn); row.appendChild(sw);
    const stats = shopTab === "bags" ? ["acc", "ctrl", "spin"].map((k, i) => `<div class="stat"><span>${["Accuracy", "Control", "Spin"][i]}</span>${[1, 2, 3, 4, 5].map(n => `<i class="${n <= it[k] ? "on" : ""}"></i>`).join("")}</div>`).join("") + `<span class="tagfeel">${FEEL[it.feel].label} slide</span>` : `<span class="tagfeel">Surface: ${SURF_NAMES[it.surf || 0]}</span> <span class="tagfeel">Bounce: ${BOUNCE_NAMES[it.bounce || 0]}</span>`;
    const info = document.createElement("div"); info.innerHTML = `<h4>${esc(it.name)}${it.premium ? ' <span class="tagfeel" style="background:#ff2e88">EXCLUSIVE</span>' : ""}</h4>${stats}${owned ? "" : cardProgress(catByKey(shopTab === "bags" ? "bag" : "board"), it)}`;
    row.appendChild(info);
    if (it.premium === "bullseye" && !owned) { // can't be bought: won by sinking the hole on Hole-in-One Sunday
      btn.className = "btn"; btn.innerHTML = "WIN IT<br><small>⛳ Sundays</small>";
      btn.onclick = () => { $("shop").hidden = true; renderBBSheet(); };
    } else if (it.premium && !owned) {
      btn.className = "btn"; btn.textContent = "IN STORE";
      btn.onclick = () => showInStore(it.premium);
    } else {
      btn.className = "btn " + (equipped ? "" : owned ? "blue" : "green");
      const cat = catByKey(shopTab === "bags" ? "bag" : "board"), cost = cardPrice(cat, it), off = cost < it.price;
      btn.innerHTML = equipped ? "EQUIPPED" : owned ? "EQUIP" : it.price ? `${off ? `<s class="was">${short(it.price)}</s> ` : ""}<i class="coin"></i> ${short(cost)}` : "FREE";
      btn.disabled = equipped || (!owned && career.coins < cost);
      btn.onclick = () => {
        if (!owned) { career.coins -= cost; (shopTab === "bags" ? career.bags : career.boards).push(it.id); delete career.cards[cardKey(cat, it)]; }
        if (shopTab === "bags") career.bag = it.id; else { career.board = it.id; setBoardDesign(it.id, career.colors); }
        save(); renderShop(); renderHub();
      };
    }
    row.appendChild(btn); list.appendChild(row);
  }
  wireNewBadges();
}
// "IN STORE" on an exclusive bag or board: open the Store page at the pack that has it, and make it glow.
function showInStore(pid) {
  closePages(); shopMode("store"); shopMsg = ""; shopTab = "store"; renderShop(); $("shop").hidden = false; $("shop").classList.add("noback"); syncNavbar();
  const el = document.querySelector(`#shopItems [data-setile="${pid}"]`) || (pid === PID("starterpack") ? document.querySelector("#shopItems .storeitem.hero") : null);
  if (!el) { $("shopItems").scrollTop = 0; return; }
  requestAnimationFrame(() => { el.scrollIntoView({ block: "center" }); el.classList.remove("spot"); void el.offsetWidth; el.classList.add("spot"); });
}
// A NEW! item counts as seen once it's tapped: its badge bursts and goes, and the tab and Bags & Boards counts drop by one.
function wireNewBadges() {
  for (const bd of document.querySelectorAll("#shopItems [data-new]")) {
    const row = bd.parentElement, key = bd.dataset.new;
    row.addEventListener("click", () => {
      if (!career.newCards || !career.newCards[key]) return;
      delete career.newCards[key]; save();
      bd.classList.add("burst"); sfx.tick(); haptic("light"); setTimeout(() => bd.remove(), 520); // it bursts, then it's gone
      const TAB_CAT = { bags: "bag", boards: "board", throw: "trail", hole: "fx" };
      for (const b of document.querySelectorAll("#shop .tabs button")) { const n = TAB_CAT[b.dataset.tab] ? newCount(TAB_CAT[b.dataset.tab]) : 0; b.querySelector(".nbadge")?.remove(); if (n) b.insertAdjacentHTML("beforeend", `<i class="nbadge">${n}</i>`); }
      const nb = newCount(); $("gearBadge").hidden = !nb; $("gearBadge").textContent = nb;
    }, true);
  }
}
// Shop previews: hide the shop, play the effect where you can see it, then come back.
function previewEffect(kind, id) {
  initAudio();
  $("shop").hidden = true; $("hub").hidden = true; clearBagMeshes();
  S.preview = { kind, id, t: 0, mesh: null };
  if (kind === "hole") setTimeout(() => { sfx.hole(); celebrate(0, id); }, 450);
  else {
    const m = new THREE.Mesh(bagGeo, bagMaterial(bagById(career.bag))); m.castShadow = true; scene.add(m);
    S.preview.mesh = m; sfx.whoosh();
  }
}
function updatePreview(dt) {
  const P = S.preview; if (!P) return;
  P.t += dt;
  if (P.mesh) { // a lob from the left box into the hole, trailing the effect
    const k = Math.min(1, Math.max(0, (P.t - 0.35) / 1.3)), o = release(0);
    const x = lerp(o.x, HOLE.x, k), y = lerp(o.y, HOLE.y, k), z = lerp(o.z, plane(HOLE.y), k) + 7 * k * (1 - k);
    P.mesh.position.copy(W(x, y, z + 0.1)); P.mesh.rotation.set(0.2, -k * 6, 0.1);
    P.mesh.visible = k < 1;
    if (k > 0 && k < 1) trailPuff(P.mesh.position, P.id, 0);
    if (k >= 1 && !P.landed) { P.landed = true; sfx.hole(); }
  }
  if (P.t > (P.mesh ? 2.4 : 3)) {
    if (P.mesh) { scene.remove(P.mesh); P.mesh.material.dispose(); }
    S.preview = null;
    if (S.phase === "hub") $("hub").hidden = false;
    $("shop").hidden = false;
  }
}
function openShopNews() { // opens where any newly unlocked cards are
  shopMsg = "";
  const withNews = [["bags", "bag"], ["boards", "board"], ["throw", "trail"], ["hole", "fx"]].find(([, c]) => newCount(c));
  if (withNews) shopTab = withNews[0]; // open where the new cards are
  renderShop(); $("shop").hidden = false;
};
$("shopClose").onclick = () => { $("shop").hidden = true; renderHub(); };
for (const b of document.querySelectorAll("#shop .tabs button")) b.onclick = () => { shopTab = b.dataset.tab; renderShop(); }; // (NEW! items stay new until tapped)
let pausedPhase = null;
// Pausing during your throw: the first pause of a match stops the throw clock for 5 seconds, then it runs again; any
// later pause leaves the clock running, with a warning. (Pausing when no clock is running stops the game as before.)
const PAUSE_GRACE = 5;
$("menuBtn").onclick = () => {
  if (S.phase === "hub") return;
  const clocked = S.clock != null && (S.phase === "aiming" || S.phase === "throw");
  S.pauseGrace = clocked ? (S.pauses ? 0 : PAUSE_GRACE) : 0;
  if (clocked) S.pauses = (S.pauses || 0) + 1;
  S.pauseClocked = clocked;
  pausedPhase = S.phase; S.phase = "paused"; renderPauseClock();
  renderSoundButtons();
  $("forfeitNote").textContent = S.kind === "career" ? `Quitting counts as a loss: −${starsForLoss(S.venue)} ⭐ and your opponent takes the prize.` : "";
  $("pause").hidden = false;
};
$("resumeBtn").onclick = () => { $("pause").hidden = true; S.phase = pausedPhase || "aiming"; S.pauseClocked = false; ui(); };
function renderPauseClock() {
  const el = $("pauseClock"); el.hidden = !S.pauseClocked; if (!S.pauseClocked) return;
  const left = Math.max(0, Math.ceil(S.clock));
  if (S.pauseGrace > 0) { el.className = "pauseclock"; el.textContent = `⏸ Throw clock stopped for ${Math.ceil(S.pauseGrace)}s (${left}s left)`; }
  else { el.className = "pauseclock running"; el.textContent = `⚠️ The throw clock is still running: ${left}s left`; }
}
// While paused on your throw: use up the grace, then keep the clock counting; at zero the bag is lost as usual.
function tickPausedClock(dt) {
  if (S.phase !== "paused" || !S.pauseClocked) return;
  const before = [Math.ceil(S.pauseGrace), Math.ceil(S.clock)];
  if (S.pauseGrace > 0) S.pauseGrace = Math.max(0, S.pauseGrace - dt); else S.clock -= dt + takeAwayTime(S.clock - dt);
  if (before[0] !== Math.ceil(S.pauseGrace) || before[1] !== Math.ceil(S.clock)) { renderPauseClock(); renderClock(); }
  if (S.clock <= 0) { $("pause").hidden = true; S.pauseClocked = false; S.phase = pausedPhase; timeUp(); }
}
// Quitting asks first, and spells out what you'd lose.
$("forfeitBtn").onclick = () => {
  const careerMatch = S.kind === "career", fee = career.activeMatch ? career.activeMatch.fee : 0;
  const lose = careerMatch
    ? [`−${starsForLoss(S.venue)} ⭐ at ${esc(venue().name)}`, fee ? `Your entry fee: <i class="coin"></i> ${short(fee)} (your opponent takes the prize)` : null].filter(Boolean)
    : S.kind === "bullseye" ? [S.lastId == null ? "Nothing: you haven't thrown yet, so you keep this throw." : "This throw (your bag is already in the air)."]
    : ["Nothing: practice games are free. This one just ends."];
  $("pause").hidden = true;
  showChoice(`<h2>Quit this match?</h2><div class="muted">${careerMatch ? "It counts as a loss. You'll lose:" : ""}</div><ul class="quitlist">${lose.map(l => `<li>${l}</li>`).join("")}</ul>`,
    "QUIT", () => {
      if (S.kind === "career") { career.activeMatch = null; addCourtStars(S.venue, -starsForLoss(S.venue)); career.losses++; save(); }
      openHub();
    }, "KEEP PLAYING", () => { $("pause").hidden = false; }, "red");
};
function renderSoundButtons() {
  $("pauseMusic").classList.toggle("on", musicOn); $("pauseSound").classList.toggle("on", sfxOn);
}
const toggleMusic = () => { initAudio(); setMusic(!musicOn); renderSoundButtons(); };
const toggleSfx = () => { initAudio(); setSfx(!sfxOn); renderSoundButtons(); };
$("pauseMusic").onclick = toggleMusic;
$("pauseSound").onclick = toggleSfx;
$("replayTut").onclick = () => { career.tutorialDone = false; save(); $("replayTut").textContent = "Tutorial will show in your next match"; };
renderSoundButtons();
$("helpBtn").onclick = () => { $("helpSheet").hidden = false; };
$("helpClose").onclick = () => { $("helpSheet").hidden = true; };

// Popups close when you tap outside them (on the dimmed background), the same as their DONE button.
// The clubhouse, can opening, prize reveals, matchmaking, board check and between-innings screens keep their own taps.
for (const [id, close] of [
  // a two-choice popup counts it as the "no" choice (never the "yes"); info popups as their DONE
  ["livesSheet", () => { const no = $("choiceNo") || $("infoClose") || $("livesClose"); if (no && $("livesSheet").contains(no)) no.click(); else $("livesSheet").hidden = true; }],
  ["avatarSheet", () => $("avatarClose").click()],
  ["bbSheet", () => { if ($("bbClose")) $("bbClose").click(); else $("bbSheet").hidden = true; }],
  ["wheelSheet", () => $("wheelClose") && $("wheelClose").click()], // (not while it's spinning)
  ["shop", () => $("shopClose").click()],
  ["helpSheet", () => $("helpClose").click()],
  ["practiceSheet", () => { $("practiceSheet").hidden = true; }],
  ["pause", () => $("resumeBtn").click()],
  ["livesSheet", () => { if ($("choiceNo")) $("choiceNo").click(); else $("livesSheet").hidden = true; }],
]) {
  const el = $(id); let downOnBackdrop = false;
  if (id !== "pause") { const b = document.createElement("button"); b.className = "backbtn sheetback"; b.setAttribute("aria-label", "Back"); b.textContent = "‹"; b.onclick = close; el.appendChild(b); }
  el.addEventListener("pointerdown", e => { downOnBackdrop = e.target === el; });
  el.addEventListener("click", e => { if (e.target === el && downOnBackdrop) close(); downOnBackdrop = false; });
}

// Each sheet's back arrow sits on its top-left corner, wherever the sheet is (they're different heights).
function placeSheetBacks() {
  syncNavbar();
  for (const b of document.querySelectorAll(".sheetback")) {
    const ov = b.parentElement; if (ov.hidden) continue;
    const sheet = [...ov.children].find(c => c !== b && c.offsetParent !== null); if (!sheet) continue;
    const r = sheet.getBoundingClientRect(), top = Math.max(r.top, 8) + "px", left = Math.max(r.left, 8) + "px";
    if (b.style.top !== top) b.style.top = top; if (b.style.left !== left) b.style.left = left;
  }
}
// ───────────────────────── Loop
let lastT = 0, lastFrameAt = performance.now(), frameErrors = 0;
function frame(now) {
  placeSheetBacks();
  lastFrameAt = performance.now();
  try { step(now); frameErrors = 0; }
  catch (err) { // one bad frame shouldn't freeze the game; a run of them means it's stuck
    console.error(err);
    if (++frameErrors >= 30 && inMatch()) { frameErrors = 0; glitchOut(); }
  }
  requestAnimationFrame(frame);
}
function step(now) {
  const dt = (lastT ? Math.min((now - lastT) / 1000, 0.05) : 1 / 60); lastT = now;
  S.time += dt; S.relT += dt;
  if (S.banner) { S.bannerT -= dt; if (S.bannerT <= 0) { S.banner = null; renderBanner(); } }
  if (pendingDrag && dragging) { moveMarker(dragging, pendingDrag); pendingDrag = null; }
  if (S.phase === "throw") { const was = S.pull.active; updatePull(dt); updateHUD(); if (was !== S.pull.active || (S.pull.active && !career.tutorialDone)) renderCoach(); }
  else if (S.phase === "cpu") {
    S.cpuT += dt;
    const P = S.cpuPace || (S.cpuPace = cpuPace());
    if (!S.cpuPlan && S.cpuT > P.think) cpuTurn();
    if (S.cpuAim) cpuAimStep();
    // The computer's wind-up runs the very same pull as yours (same ring fill, same steady arrow sweep): it pulls
    // to its power, then lets go as the arrow sweeps past the direction it picked.
    const w = S.cpuT - P.wind;
    let go = w > 6 && S.ideal; // a safety net; it normally lets go well before this
    if (w > 0 && !S.cpuAim && S.ideal && S.cpuErr) {
      const e = S.cpuErr, p = S.pull, k = clamp(w / 0.8, 0, 1);
      p.active = true;
      p.raw = clamp(POWER_TARGET + e.pow * 0.5, 0.1, 1.25) * (1 - (1 - k) ** 3);
      const lim = p.fill > 1 ? 1.3 : 1, aim = clamp(e.dir, -lim * 0.98, lim * 0.98), before = p.swing - aim;
      updatePull(dt);
      if (k >= 1 && w > 1.1 && Math.sign(p.swing - aim) !== Math.sign(before)) { p.swing = aim; go = true; }
    }
    if (go) {
      const e = S.cpuErr || { dir: gauss(S.opponent.skill), pow: gauss(S.opponent.skill) };
      S.overdrive = false; S.pull.active = false; S.cpuErr = null;
      fireAim();
      releaseBag({ dir: e.dir, pow: e.pow, ht: 0 });
    }
  } else if (S.phase === "flight") {
    // slow motion for a big throw: normal speed for the first half of the flight, then easing down to a third,
    // held while it lands and slides, then back up to speed
    let rate = 1;
    if (S.slow) {
      const b = S.world.bags.find(x => x.id === S.lastId);
      if (b && b.state === "flying") { const k = clamp((b.ft / b.c.time - 0.5) / 0.5, 0, 1); rate = 1 - 0.68 * k * k * (3 - 2 * k); }
      else { S.slow.after += dt; rate = S.slow.after < 1.4 ? 0.32 : Math.min(1, 0.32 + (S.slow.after - 1.4) * 1.2); if (rate >= 1) S.slow = null; }
    }
    S.acc += dt * rate;
    while (S.acc >= T.dt) { S.world.step(T.dt); S.acc -= T.dt; }
    const ev = S.world.events; S.world.events = []; handleEvents(ev);
    if (ev.length) renderScore();
    if (S.world.settled) { S.settleT += dt; if (S.settleT > 1.3 && flightSettled()) endTurn(); }
  }
  if (S.planVersion !== shownPlan || S.phase !== shownPhase || camMode() !== shownMode) rebuildGuides();
  if (finishMarker.visible) finishMarker.scale.setScalar(markerScale() * (1 + 0.08 * Math.sin(S.time * 4)));
  landingMarker.scale.setScalar(markerScale());
  bbTick(dt);
  updateBags(dt);
  updateAimRig(dt);
  updateOnline(dt);
  tickPausedClock(dt);
  tickBagPick(dt);
  // The between-innings card moves on by itself after a few seconds (in live play the other player is waiting).
  if (S.phase === "inning" && !$("inningSheet").hidden) {
    const before = Math.ceil(INNING_CARD_SECS - S.innT); S.innT += dt;
    const left = Math.ceil(INNING_CARD_SECS - S.innT);
    if (left !== before && $("innCount")) $("innCount").textContent = Math.max(0, left);
    if (S.innT >= INNING_CARD_SECS) { S.innT = 0; dismissScorecard(0, -1); }
  } else S.innT = 0;
  if (S.phase === "hub" && Math.floor(S.time) !== Math.floor(S.time - dt)) { renderHubExtras(); renderBBBtn(); renderDaily(); }
  updatePreview(dt);
  updateFx(dt);
  updateWindStreaks(dt);
  venueTick(dt, S.time);
  updateCamera(dt);
  updateOcclusion(dt);
  renderScene();
}

// ───────────────────────── Glitch watchdog
// Notices when a match has stopped moving: a bag that never lands, a throw clock that stopped counting, a CPU that
// never throws, or the game loop dying. Then it ends the match and refunds it (refundMatch) rather than leave you stuck.
const inMatch = () => S.kind && !["hub", "over", "paused"].includes(S.phase) && $("hub").hidden;
const STALL = { flight: 15, cpu: 30, clock: 6 }; // (a computer turn takes up to 20 seconds of the clock)
const watch = { phase: null, since: 0, clock: null, clockAt: 0 };
document.addEventListener("visibilitychange", () => { lastFrameAt = performance.now(); watch.phase = null; watch.clock = null; }); // back from the background: start counting afresh
setInterval(() => {
  const now = performance.now();
  if (document.hidden || !inMatch()) { watch.phase = null; watch.clock = null; return; } // paused or in the background: not a glitch
  if (now - lastFrameAt > 6000) { lastFrameAt = now; glitchOut(); requestAnimationFrame(frame); return; } // the loop died
  // Measured in game time (S.time), so a slow phone never looks stuck: only a game that's running but not moving does.
  if (S.phase !== watch.phase) { watch.phase = S.phase; watch.since = S.time; }
  const stuck = S.time - watch.since;
  if ((S.phase === "flight" && stuck > STALL.flight) || (S.phase === "cpu" && stuck > STALL.cpu)) { glitchOut(); return; }
  if (S.clock != null && (S.phase === "aiming" || S.phase === "throw")) {
    if (watch.clock !== S.clock) { watch.clock = S.clock; watch.clockAt = S.time; }
    else if (S.time - watch.clockAt > STALL.clock) { glitchOut(); return; }
  } else watch.clock = null;
}, 1000);
let glitching = false;
function glitchOut() {
  watch.phase = null; watch.clock = null;
  const career_ = S.kind === "career", r = career_ ? refundMatch() : null;
  glitching = true; try { openHub(); } finally { glitching = false; }
  showInfo(`<div class="lifebig">🛠️</div><h2>Sorry about that!</h2><div class="muted">Something went wrong and the ${career_ ? "match" : "game"} got stuck, so we stopped it.${
    r ? ` ${r.fee ? `Your entry fee (<i class="coin"></i> ${short(r.fee)}) is back, and n` : "N"}o stars were lost.` : ""}</div>`);
}
// A match that never finished last time (the app was closed or crashed in the middle of it).
function settleInterruptedMatch() {
  const r = refundMatch(); if (!r) return;
  showInfo(r.refunded
    ? r.warning
      ? `<div class="lifebig">⚠️</div><h2>Warning ${r.warning} of ${QUIT_WARNINGS}</h2><div class="muted">Your last match at ${esc(r.court)} was closed while you were out of the app. This time ${r.fee ? `your entry fee (<i class="coin"></i> ${short(r.fee)}) is back and ` : ""}no stars were lost, but closing the app mid-match counts as a quit${r.warning < QUIT_WARNINGS ? "" : " from now on"}.</div>`
      : `<div class="lifebig">🛟</div><h2>Match refunded</h2><div class="muted">Your last match at ${esc(r.court)} was cut off by a problem on our end. ${r.fee ? `Your entry fee (<i class="coin"></i> ${short(r.fee)}) is back, and n` : "N"}o stars were lost.</div>`
    : `<div class="lifebig">🚪</div><h2>Match counted as a quit</h2><div class="muted">Your last match at ${esc(r.court)} was closed while you were out of the app, so it counts as a loss (−${r.stars} ⭐).</div>`);
}

resize(); openHub(); settleInterruptedMatch();
// the first time the game is opened: the clubhouse tour, once the title has faded out
setTimeout(() => { if ($("livesSheet").hidden && S.phase === "hub") { startTour(false); if (career.tourDone && career.roughOffer != null) offerStarTrade(); else if (career.tourDone) offerWelcome(); } }, 3400); // (an offer left over from last time)
postNative("store", "load"); // ask the iPhone app for real, local prices
postNative("gamecenter", "signin-quiet"); // sign in to Game Center silently (players already signed in on the phone); the sign-in screen waits until the player asks (welcome tour, Settings, Rankings)
// Splash: hold the title for a few seconds, then fade into the clubhouse.
// Before it fades: a bag lands on the board, slides up into the hole, and the hole bursts with stars.
function splashThrow() {
  const bag = document.querySelector(".splashbag"), fx = document.querySelector(".splashfx");
  if (!bag || !fx || !bag.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
  const st = bag.parentElement.getBoundingClientRect(); // (positions as % of the board picture, moved with transform only so it stays smooth while the game loads)
  const P = (x, y, s, r) => ({ transform: `translate(${x * st.width / 100}px, ${y * st.height / 100}px) translate(-50%, -50%) scale(${s}) rotate(${r}deg)` });
  const fly = bag.animate([
    { ...P(-25, 150, 2.4, -260), opacity: 1 },
    { ...P(22, 2, 1.5, -90), opacity: 1, offset: 0.25 },
    { ...P(56, 35, 1, 0), opacity: 1, offset: 0.48, easing: "ease-out" },
    { ...P(56.5, 33.5, 1.08, 0), opacity: 1, offset: 0.53 },
    { ...P(59.5, 26, 0.82, 2), opacity: 1, offset: 0.84, easing: "ease-in" },
    { ...P(60, 24.5, 0.3, 4), opacity: 0 },
  ], { duration: 1500, fill: "forwards" });
  return new Promise(done => {
    setTimeout(() => {
      const flash = document.createElement("div"); flash.className = "flash"; fx.appendChild(flash);
      flash.animate([{ transform: "scale(.2)", opacity: 1 }, { transform: "scale(7)", opacity: 0 }], { duration: 700, easing: "ease-out", fill: "forwards" });
      for (let k = 0; k < 18; k++) {
        const st = document.createElement("i"), a = k / 18 * Math.PI * 2 + Math.random() * 0.3, d = 90 + Math.random() * 90, sz = 14 + Math.random() * 20;
        st.textContent = "★"; if (k % 3 === 0) st.className = "w"; st.style.fontSize = sz + "px"; fx.appendChild(st);
        st.animate([
          { transform: "translate(-50%, -50%) scale(.2) rotate(0deg)", opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d * 0.8}px)) scale(1) rotate(${180 + Math.random() * 180}deg)`, opacity: 1, offset: 0.6 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.2}px), calc(-50% + ${Math.sin(a) * d + 30}px)) scale(.6) rotate(360deg)`, opacity: 0 },
        ], { duration: 1100, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" });
      }
      setTimeout(done, 1100);
    }, 1270);
  });
}
// Splash: hold the title until the game is ready, play the opening throw, then fade into the clubhouse.
setTimeout(() => splashThrow().then(() => { $("splash").classList.add("out"); setTimeout(() => $("splash").remove(), 600); }), Math.max(0, 2800 - performance.now()));

requestAnimationFrame(frame);

// The pot: while you pick your bag, each player's buy-in flies out of their tile into the POT bubble under the tiles
// (the total counts up, then the bubble pops).
function potIntro() {
  const bub = $("potBubble"), amt = matchPot();
  if (!amt) { bub.hidden = true; return; }
  const tiles = $("card0").getBoundingClientRect();
  bub.style.top = (tiles.bottom + 10) + "px"; $("bagPick").style.setProperty("--bptop", (tiles.bottom + 64) + "px");
  bub.hidden = false; $("potAmt").textContent = "0";
  const end = bub.getBoundingClientRect(), tx = end.left + end.width / 2, ty = end.top + end.height / 2, N = 6; let landed = 0;
  for (const p of [0, 1]) {
    const src = $("card" + p).getBoundingClientRect();
    for (let i = 0; i < N; i++) {
      const c = document.createElement("i"); c.className = "coin flycoin";
      const x0 = src.left + src.width / 2 + (Math.random() - 0.5) * 50, y0 = src.top + src.height * 0.55;
      c.style.left = x0 + "px"; c.style.top = y0 + "px"; document.body.appendChild(c);
      const at = 250 + i * 110 + p * 55;
      setTimeout(() => { c.style.transform = `translate(${tx - x0}px, ${ty - y0}px) scale(.8)`; c.style.opacity = "0"; }, at);
      setTimeout(() => { c.remove(); landed++; $("potAmt").textContent = short(Math.round(amt * landed / (2 * N))); if (landed % 3 === 0) sfx.tick(); }, at + 700);
    }
  }
  setTimeout(() => { $("potAmt").textContent = short(amt); bub.classList.remove("pop"); void bub.offsetWidth; bub.classList.add("pop"); sfx.thud(); haptic("light"); }, 250 + N * 110 + 55 + 760);
}

// What's in a set: every item, what it does, and whether you could ever get it another way (and how likely that is).
function openSetInfo(id) {
  const it = STORE.find(x => x.id === id); if (!it) return;
  const lists = { bag: BAGS, board: BOARDS, trail: TRAILS, fx: EFFECTS }, names = { bag: "Bags", board: "Board", trail: "Throw trail", fx: "Cornhole effect" };
  const gold = canById("gold"), tot = CARD_CATS.reduce((t, c) => t + c.weight, 0);
  const rows = it.grants.map(g => {
    const [k, iid] = g.split(":"), x = (lists[k] || []).find(y => y.id === iid); if (!x) return "";
    const pic = k === "bag" || k === "board" ? `<canvas data-sw="${g}" width="80" height="80"></canvas>` : `<div class="seticon">${x.icon || "✨"}</div>`;
    const what = k === "bag" ? `Accuracy ${x.acc} · Control ${x.ctrl} · Spin ${x.spin} · ${FEEL[x.feel].label} slide` : k === "board" ? `Surface ${SURF_NAMES[x.surf || 0]} · Bounce ${BOUNCE_NAMES[x.bounce || 0]}` : esc(x.blurb || "");
    let how;
    if (x.premium) how = `<b class="excl">Only in this set</b>: never in cans or the shop.`;
    else {
      const cat = catByKey(k), items = cardItems(cat), i = items.indexOf(x), n = items.length;
      const w = items.map((_, j) => Math.exp(-gold.bias * j / Math.max(1, n - 1))), p = i < 0 ? 0 : (cat.weight / tot) * w[i] / w.reduce((a, b) => a + b, 0);
      how = `Also in the shop for <i class="coin"></i> ${short(x.price)}, or collect ${cardsNeeded(cat, x)} cards from cans (about ${pct(p)} of the card stacks in a Golden Pop can).`;
    }
    const own = (k === "bag" ? career.bags : k === "board" ? career.boards : k === "trail" ? career.trails : career.effects).includes(iid);
    return `<div class="setrow2">${pic}<div><b>${esc(x.name)}</b> <small>${names[k]}${own ? " · yours already" : ""}</small><div class="muted">${what}</div><div class="sethow">${how}</div></div></div>`;
  }).join("");
  const owned = career.purchases.includes(it.id);
  // what the set's shop items would cost in coins (exclusives on top)
  let worth = 0, excl = 0;
  for (const g of it.grants) { const [k, iid] = g.split(":"), x = (lists[k] || []).find(y => y.id === iid); if (!x) continue; if (x.premium) excl++; else worth += x.price || 0; }
  const worthLine = worth ? `<div class="setworth">Worth <i class="coin"></i> ${short(worth)} in the shop${excl ? ` + ${excl} exclusive${excl > 1 ? "s" : ""}` : ""}</div>` : excl ? `<div class="setworth">${excl} exclusive item${excl > 1 ? "s" : ""}</div>` : "";
  showInfo(`<h2>${esc(it.title)}</h2><div class="muted">${esc(it.blurb || "")}</div>${worthLine}<div class="setlist">${rows}</div>
    ${owned ? `<div class="big center">✅ You own this set</div>` : `<button class="btn green" id="setBuy">BUY · ${storePrices[it.id] || it.price}</button>`}`);
  for (const c of $("livesBody").querySelectorAll("canvas[data-sw]")) {
    const [type, key] = c.dataset.sw.split(":"), ctx = c.getContext("2d");
    if (type === "bag") paintBag(ctx, 80, 80, bagById(key));
    else { const tmp = document.createElement("canvas"); tmp.width = 80; tmp.height = 160; paintBoard(tmp.getContext("2d"), 80, 160, boardById(key)); ctx.drawImage(tmp, 20, 0, 40, 80); }
  }
  if ($("setBuy")) $("setBuy").onclick = () => { $("livesSheet").hidden = true; buy(it.id); };
}
