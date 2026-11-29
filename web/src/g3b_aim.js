
// ───────────────────────── Throw aim: a glowing arrow and power ring lying on the lane
// Rig layout: rig (on the ground in front of the thrower) > base (turned toward the landing spot)
//   > wedge (perfect zone) and ring (power), and swing (follows the aim needle) > arrow (shaft + head).
const AIM_VIS = 16 * Math.PI / 180;      // on-screen swing for a full-scale direction miss (exaggerated so it reads)
const FILL_MAX = 1.25;
const aimRig = new THREE.Group(), aimBase = new THREE.Group(), aimSwing = new THREE.Group(), aimFlat = new THREE.Group();
aimRig.visible = false;
aimRig.add(aimBase); aimBase.add(aimSwing); aimSwing.add(aimFlat);
aimFlat.rotation.x = -Math.PI / 2; // local +Y points down-range, +Z points up
scene.add(aimRig);
const arrowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color("#3ee07a") }, uB: { value: new THREE.Color("#ffffff") }, uAlpha: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying vec2 vUv; uniform float uTime, uAlpha; uniform vec3 uA;
    void main(){
      vec3 col = uA;
      col *= 0.82 + 0.18 * smoothstep(0.0, 0.35, vUv.x) * (1.0 - 0.35 * smoothstep(0.6, 1.0, vUv.x));   // rounded, slightly darker right edge
      float shine = smoothstep(0.18, 0.3, vUv.x) * (1.0 - smoothstep(0.38, 0.5, vUv.x));               // glossy streak like the score cards
      col = mix(col, vec3(1.0), shine * 0.45);
      float chev = fract(vUv.y * 4.0 - abs(vUv.x - 0.5) * 1.6 - uTime * 1.5);
      col = mix(col, vec3(1.0), (smoothstep(0.0, 0.1, chev) * (1.0 - smoothstep(0.22, 0.32, chev))) * 0.22);
      gl_FragColor = vec4(col, uAlpha);
    }`,
});
arrowMat.toneMapped = false;
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x0a1426, transparent: true, opacity: 0.6, depthWrite: false });
const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
whiteMat.toneMapped = false;
// A rounded, bubbly arrow: base at y = y0, shaft half-width w, head half-width hw and length hl, corner radius r.
function arrowShape(len, w, hw, hl, r, y0 = 0) {
  const sh = new THREE.Shape(), top = len, tipY = len + hl;
  sh.moveTo(-w + r, y0);
  sh.lineTo(w - r, y0); sh.quadraticCurveTo(w, y0, w, y0 + r);
  sh.lineTo(w, top - r * 0.4); sh.quadraticCurveTo(w, top, w + r * 0.6, top);
  sh.lineTo(hw - r, top); sh.quadraticCurveTo(hw + r * 0.5, top, hw - r * 0.3, top + r * 0.75);
  sh.lineTo(r * 0.55, tipY - r * 0.75); sh.quadraticCurveTo(0, tipY + r * 0.1, -r * 0.55, tipY - r * 0.75);
  sh.lineTo(-hw + r * 0.3, top + r * 0.75); sh.quadraticCurveTo(-hw - r * 0.5, top, -hw + r, top);
  sh.lineTo(-w - r * 0.6, top); sh.quadraticCurveTo(-w, top, -w, top - r * 0.4);
  sh.lineTo(-w, y0 + r); sh.quadraticCurveTo(-w, y0, -w + r, y0);
  return sh;
}
const ARROW = { w: 0.36, hw: 0.95, hl: 1.35, r: 0.22 };
const arrowLayers = [ // drawn back to front
  { mat: shadowMat, pad: 0.2, dx: 0.22, dy: -0.12, order: 7 },
  { mat: outlineMat, pad: 0.24, dx: 0, dy: 0, order: 8 },
  { mat: whiteMat, pad: 0.14, dx: 0, dy: 0, order: 8.1 },
  { mat: arrowMat, pad: 0, dx: 0, dy: 0, order: 8.2 },
].map(l => { const m = new THREE.Mesh(new THREE.BufferGeometry(), l.mat); m.position.set(l.dx, l.dy, 0); m.renderOrder = l.order; aimFlat.add(m); return { ...l, mesh: m }; });
let arrowLen = -1;
function setArrowLength(len) {
  if (Math.abs(len - arrowLen) < 0.03) return;
  arrowLen = len;
  for (const l of arrowLayers) {
    const p = l.pad, g = new THREE.ShapeGeometry(arrowShape(len, ARROW.w + p, ARROW.hw + p * 1.6, ARROW.hl + p * 1.3, ARROW.r + p * 0.5, -p), 6);
    if (l.mat === arrowMat) { // UVs across (x) and along (y) the arrow for the gloss and chevrons
      const pos = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + ARROW.hw) / (2 * ARROW.hw), pos.getY(i) / (len + ARROW.hl));
    }
    l.mesh.geometry.dispose(); l.mesh.geometry = g;
  }
}
const tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0x3ee07a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
tipGlow.renderOrder = 9; aimSwing.add(tipGlow); tipGlow.visible = false; // (no glow or speckles at the arrow's tip)
// Perfect-direction wedge (doesn't swing).
const wedgeMat = new THREE.MeshBasicMaterial({ color: 0x3ee07a, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
let wedge = null;
// Power ring, read like a clock seen from behind the thrower: 12 o'clock is toward the board (where the arrow leaves the
// ring), and it fills clockwise. White up to the sweet spot (the prime zone, bright green between two lines), which is
// centred on 6 o'clock; past it the ring goes yellow, orange, then red (overdrive) back at 12.
const ringFlat = new THREE.Group(); ringFlat.rotation.x = -Math.PI / 2; aimBase.add(ringFlat);
const ringMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uFill: { value: 0 }, uB0: { value: 0.47 }, uB1: { value: 0.5 }, uOD: { value: 0.75 }, uAlpha: { value: 1 }, uTime: { value: 0 } },
  vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying vec2 vP; uniform float uFill, uB0, uB1, uOD, uAlpha, uTime;
    vec3 ramp(float a){
      vec3 white = vec3(1.0), bright = vec3(0.1, 1.0, 0.35);
      vec3 yellow = vec3(1.0, 0.92, 0.2), orange = vec3(1.0, 0.58, 0.12), red = vec3(1.0, 0.13, 0.1);
      if (a < uB0) return white;
      if (a <= uB1) return bright;
      float k = (a - uB1) / max(1e-4, 1.0 - uB1);
      return k < 0.5 ? mix(yellow, orange, k / 0.5) : mix(orange, red, (k - 0.5) / 0.5);
    }
    void main(){
      float r = length(vP);
      float a = fract(atan(vP.x, vP.y) / 6.2831853);          // 0 at 12 o'clock, clockwise
      vec3 col = ramp(a);
      bool lit = a <= uFill;
      float alpha = lit ? 0.97 : 0.3;
      if (!lit) col = mix(col, vec3(0.04, 0.08, 0.15), 0.35);
      if (lit && a > uOD) col *= 0.85 + 0.15 * sin(uTime * 20.0);    // overdrive throbs
      float px = 0.035 / (6.2831853 * max(r, 0.5));           // ~0.035 ft, as a fraction of the circle
      float line = max(1.0 - smoothstep(px * 0.6, px * 1.6, abs(a - uB0)), 1.0 - smoothstep(px * 0.6, px * 1.6, abs(a - uB1)));
      col = mix(col, vec3(1.0), line); alpha = max(alpha, line);
      float tick = 1.0 - smoothstep(px * 1.2, px * 2.6, abs(a - uFill));    // where the pull is right now
      col = mix(col, vec3(1.0), tick * step(0.001, uFill)); alpha = max(alpha, tick * step(0.001, uFill));
      float t = clamp((r - 1.08) / 0.34, 0.0, 1.0);
      col = mix(col, vec3(1.0), 0.15 * smoothstep(0.55, 0.95, t) * (lit ? 1.0 : 0.4));  // glossy outer half, like the cards
      col *= 0.88 + 0.12 * t;
      gl_FragColor = vec4(pow(col, vec3(2.2)), alpha * uAlpha);   // screen colours -> light values, or the tone mapping fades them
      if ((r > 1.0 && r < 1.08) || (r > 1.42 && r < 1.5)) gl_FragColor = vec4(1.0, 1.0, 1.0, uAlpha);   // white rims
      if (r <= 1.0 || r >= 1.5) gl_FragColor = vec4(0.04, 0.08, 0.15, 0.6 * uAlpha);              // dark edge
    }`,
});
ringMat.toneMapped = false;
const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.57, 128, 2), ringMat);
ringMesh.renderOrder = 7; ringFlat.add(ringMesh);
const ringShadow = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.6, 96, 1), shadowMat);
ringShadow.position.set(0.18, -0.12, -0.005); ringShadow.renderOrder = 6; ringFlat.add(ringShadow);
// Fill -> fraction of the circle. The sweet spot (target ± band) is centred exactly on 6 o'clock (0.5), the same size
// on the ring as it always was (band / (target + band) of the circle); white before it, yellow to red after.
function ringFrac(f, band) {
  const w = 0.5 * band / (POWER_TARGET + band), lo = POWER_TARGET - band, hi = POWER_TARGET + band;
  if (f <= lo) return (0.5 - w) * f / lo;
  if (f <= hi) return 0.5 - w + 2 * w * (f - lo) / (hi - lo);
  return 0.5 + w + (0.5 - w) * (f - hi) / (FILL_MAX - hi);
}
// Same colours as the ring, for the arrow: white, green in the prime zone (b0 to b1), then yellow, orange, red.
const tmpC1 = new THREE.Color(), tmpC2 = new THREE.Color();
function rampColor(a, out, b0, b1) {
  if (a < b0) return out.set("#ffffff");
  if (a <= b1) return out.set("#1aff59");
  const k = (a - b1) / Math.max(1e-4, 1 - b1);
  return k < 0.5 ? out.copy(tmpC1.set("#ffeb33")).lerp(tmpC2.set("#ff941f"), k / 0.5) : out.copy(tmpC1.set("#ff941f")).lerp(tmpC2.set("#ff211a"), (k - 0.5) / 0.5);
}
let aimFireT = 0, aimWedgeZone = -1;
const wedgeTilt = new THREE.Group(); aimBase.add(wedgeTilt);
function updateAimRig(dt) {
  ownBoard.visible = S.phase === "hub"; // (no board between the throwers during a match)
  const throwing = (S.phase === "throw" || ((S.phase === "cpu" || S.phase === "remote") && S.pull.active)) && S.ideal; // yours, or the opponent's wind-up
  if (!throwing && aimFireT <= 0) { aimRig.visible = false; return; }
  aimRig.visible = true;
  const L = lv(), p = S.pull, fill = throwing ? p.fill : Math.max(p.fill, 0.2), band = L.powZone * 0.5;
  // Place the rig a few feet in front of the hand, on the line toward the landing spot.
  const rel = release(S.player), to = S.landing || HOLE, d = Math.hypot(to.x - rel.x, to.y - rel.y);
  // along the real launch line (it aims into the wind), so the green zone shows where to point
  const dir = S.ideal ? { x: Math.sin(S.ideal.az), y: Math.cos(S.ideal.az) } : { x: (to.x - rel.x) / d, y: (to.y - rel.y) / d };
  const ahead = handFloor() > 0 ? 1.2 : 0.6; // at your hand, beside your own board (the arrow angles from there to the target) // up high (Bullseye Bags) it sits at the edge, at the bottom of the view below the board
  aimRig.position.copy(W(rel.x + dir.x * ahead, rel.y + dir.y * ahead, handFloor() + 0.06));
  aimRig.scale.setScalar(1);
  // up high, the arrow tips down toward the board below instead of lying flat and pointing at the horizon
  aimRig.rotation.x = handFloor() > 0 ? -Math.atan2(handFloor() - surf(to), Math.max(1, d - ahead)) : 0;
  aimBase.rotation.y = -Math.atan2(dir.x, dir.y);
  // (the throw camera now sits on the line from the circle to the target, so the circle stays dead centre)
  // Perfect-direction wedge.
  if (aimWedgeZone !== L.zone) {
    aimWedgeZone = L.zone;
    if (wedge) { wedgeTilt.remove(wedge); wedge.geometry.dispose(); }
    const za = Math.max(0.006, L.zone * AIM_VIS);
    wedge = new THREE.Mesh(new THREE.CircleGeometry(19, 24, Math.PI / 2 - za, 2 * za), wedgeMat);
    wedge.rotation.x = -Math.PI / 2; wedge.position.y = -0.01; wedge.renderOrder = 7; wedgeTilt.add(wedge);
  }
  // Arrow: longer with more pull, swinging with the aim needle.
  arrowMat.uniforms.uTime.value = S.time;
  const frac = ringFrac(Math.min(fill, FILL_MAX), band);
  rampColor(frac, arrowMat.uniforms.uA.value, ringFrac(POWER_TARGET - band, band), ringFrac(POWER_TARGET + band, band));
  tipGlow.material.color.copy(arrowMat.uniforms.uA.value);
  let len = 2 + Math.min(fill, FILL_MAX) * 9, alpha = p.active || !throwing ? 1 : 0.7;
  if (!throwing) { // launch: the arrow shoots out and fades
    const k = 1 - aimFireT / 0.4;
    len *= 1 + k * 1.6; alpha = 1 - k;
    aimFireT -= dt;
  }
  arrowMat.uniforms.uAlpha.value = alpha; outlineMat.opacity = 0.6 * alpha; whiteMat.opacity = alpha; shadowMat.opacity = 0.28 * alpha;
  aimSwing.rotation.y = -clamp(p.swing, -1.3, 1.3) * AIM_VIS;
  // the arrow tilts up off the ground with the throw's arc: a high lob points up, a low fast throw stays flatter
  // (the green wedge tilts the same, so it shows where to point)
  const tilt = S.ideal ? clamp((S.ideal.el - rad(12)) * 0.4, 0.01, 0.3) : 0.1;
  aimSwing.rotation.order = "YXZ"; aimSwing.rotation.x += (tilt - aimSwing.rotation.x) * Math.min(1, dt * 8);
  wedgeTilt.rotation.x = aimSwing.rotation.x;
  setArrowLength(len);
  const tip = len + ARROW.hl;
  tipGlow.position.set(0, 0.25, -tip);
  const perfect = p.active && Math.abs(fill - POWER_TARGET) <= band && Math.abs(p.swing) <= L.zone;
  tipGlow.scale.setScalar((perfect ? 3.6 : 2.4) + Math.sin(S.time * 14) * (perfect ? 0.8 : 0.2));
  tipGlow.material.opacity = alpha * (perfect ? 1 : 0.7);
  // Power ring.
  const u = ringMat.uniforms;
  u.uFill.value = fill > 0.005 ? frac : 0;
  u.uB0.value = ringFrac(POWER_TARGET - band, band); u.uB1.value = ringFrac(POWER_TARGET + band, band);
  u.uOD.value = ringFrac(1, band);
  u.uAlpha.value = alpha; u.uTime.value = S.time;
}
function fireAim() {
  aimFireT = 0.4;
  const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  g.position.copy(aimRig.position).add(new THREE.Vector3(0, 0.3, 0)); g.scale.setScalar(3); scene.add(g);
  fx.push({ o: g, life: 0.35, max: 0.35, kind: "flash" });
}
// The arrow and power ring always draw on top: on a court with raised ground (Island Hop's islands, say) they'd
// otherwise sink into the terrain and vanish.
for (const m of [arrowMat, outlineMat, whiteMat, shadowMat, wedgeMat, ringMat]) m.depthTest = false;
aimRig.traverse(o => { if (o.material) o.material.depthTest = false; });
