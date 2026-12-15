/* src/extras.js : composants de la scène (lampadaires, arcs, rochers flottants, particules).
   Optimisé : les cubes, plantes, lianes et fenêtres sont des InstancedMesh (1 draw call par type),
   les particules et halos sont des THREE.Points (1 draw call pour des centaines de points).
   Les noms de composants sont uniques pour ne pas entrer en conflit avec ceux de main.js. */
const A = window.AFRAME;
const THREE = A.THREE;
const DEG = Math.PI / 180;

// ---------- utilitaires ----------
const rng = (a) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const list = (s) => s.split(",").map((x) => x.trim());
const col = (hex) => new THREE.Color(hex);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ID = new THREE.Quaternion();
const mat4 = (p, q, s) => new THREE.Matrix4().compose(p, q, s);
const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const GREENS = ["#2F5A33", "#3A6B3A", "#244A2C", "#4A7A3E"];

// Texture ronde et douce pour les points lumineux
let soft;
const softTexture = () => {
  if (soft) return soft;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.3, "rgba(255,255,255,0.45)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return (soft = new THREE.CanvasTexture(c));
};

// Nuage de points doux (une seule draw call)
const makePoints = (pos, colors, size, opacity = 1) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colors), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({
    size, map: softTexture(), vertexColors: true, transparent: true, opacity,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  p.frustumCulled = false;
  return p;
};
const flatColors = (cols) => cols.flatMap((c) => [c.r, c.g, c.b]);

// Objets instanciés : items = [{ m: Matrix4, c: Color }]
const instanced = (group, geo, mat, items) => {
  if (!items.length) return;
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, it.c); });
  im.frustumCulled = false;
  group.add(im);
};
const matStd = (o) => new THREE.MeshStandardMaterial(o);

// Matériaux de lumière floue (bords qui s'estompent), partagés entre tous les lampadaires
const BEAM_VS = `varying vec3 vN; varying vec3 vV; varying float vH;
  void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz); vH = uv.y; gl_Position = projectionMatrix * mv; }`;
const BEAM_FS = `uniform vec3 color; uniform float intensity; uniform float power; uniform float fade;
  varying vec3 vN; varying vec3 vV; varying float vH;
  void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), power);
  float v = mix(1.0, mix(0.08, 1.0, pow(vH, 1.3)), fade);
  gl_FragColor = vec4(color, f * v * intensity); }`;
const POOL_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const POOL_FS = `uniform vec3 color; uniform float intensity; uniform float power; varying vec2 vUv;
  void main(){ float d = clamp(length(vUv - 0.5) * 2.0, 0.0, 1.0);
  gl_FragColor = vec4(color, pow(1.0 - d, power) * intensity); }`;
const glowMats = {};
const glowMat = (kind, color, intensity, power, fade = 0) => {
  const key = [kind, color, intensity, power, fade].join();
  return (glowMats[key] ||= new THREE.ShaderMaterial({
    uniforms: { color: { value: col(color) }, intensity: { value: intensity }, power: { value: power }, fade: { value: fade } },
    vertexShader: kind === "beam" ? BEAM_VS : POOL_VS,
    fragmentShader: kind === "beam" ? BEAM_FS : POOL_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
};

// ---------- lampadaire à l'échelle réelle : haut, fin, faisceau doux ----------
A.registerComponent("lamp-post", {
  schema: {
    height: { default: 6.5 }, color: { default: "#FFA070" },
    intensity: { default: 18 }, distance: { default: 20 },
  },
  init() {
    const H = this.data.height, Hc = H + 0.1; // Hc = centre du globe
    const g = new THREE.Group();
    const metal = matStd({ color: "#15101A", roughness: 0.6, metalness: 0.3 });
    const part = (geo, y, m = metal) => { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); return o; };
    part(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 12), 0.06);              // socle
    part(new THREE.CylinderGeometry(0.07, 0.17, 0.75, 12), 0.5);              // pied évasé
    part(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), 0.92);               // bague
    part(new THREE.CylinderGeometry(0.028, 0.045, H - 1.2, 8), 0.94 + (H - 1.2) / 2); // fût fin
    part(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), H - 0.26);         // collier
    part(new THREE.CylinderGeometry(0.17, 0.09, 0.14, 12), H - 0.12);         // support du globe
    part(new THREE.SphereGeometry(0.22, 16, 12), Hc, new THREE.MeshBasicMaterial({ color: "#FFE2B0", toneMapped: false })); // globe
    const halo = part(new THREE.SphereGeometry(1, 16, 12), Hc, glowMat("beam", "#FFB080", 0.55, 2.5, 0));
    halo.scale.setScalar(0.9);
    part(new THREE.CylinderGeometry(0.3, 3.8, Hc, 32, 1, true), Hc / 2, glowMat("beam", "#FFA878", 0.16, 1.5, 1));
    part(new THREE.CylinderGeometry(0.18, 1.8, Hc, 24, 1, true), Hc / 2, glowMat("beam", "#FFC9A0", 0.2, 2, 1));
    const pool = part(new THREE.CircleGeometry(4.2, 32), 0.1, glowMat("pool", "#FF9A70", 0.35, 2));
    pool.rotation.x = -Math.PI / 2;
    const light = new THREE.PointLight(this.data.color, this.data.intensity, this.data.distance, 2);
    light.position.y = Hc - 0.1;
    g.add(light);
    this.el.setObject3D("lamp", g);
  },
  remove() { this.el.removeObject3D("lamp"); },
});

// ---------- arc de cubes de pierre flottants (tout en instancing) ----------
A.registerComponent("arch-ring", {
  schema: {
    radius: { default: 4 }, from: { default: 210 }, to: { default: -30 }, count: { default: 14 },
    gaps: { type: "string", default: "" },                // "20 52 | 130 150" : trous (angles min max)
    sizeMin: { default: 0.8 }, sizeMax: { default: 1.2 }, tilt: { type: "vec3", default: { x: 18, y: 25, z: 18 } },
    stones: { type: "string", default: "#6A6F9A,#7C82AE,#585C86" },
    windows: { default: 0.5 }, squares: { default: 0.3 },
    winColors: { type: "string", default: "#FFB04A" }, sqColors: { type: "string", default: "#6FE8FF" },
    plantsMin: { default: 2 }, plantsMax: { default: 4 },
    orbColors: { type: "string", default: "#66E6FF" },
    lights: { default: 4 }, lightIntensity: { default: 2 }, lightDistance: { default: 5 },
    fill: { default: "#66CCFF" }, haloSize: { default: 1 }, seed: { default: 3 },
  },
  init() {
    const d = this.data, rnd = rng(d.seed);
    const r = (a, b) => a + rnd() * (b - a), pick = (a) => a[Math.floor(rnd() * a.length)];
    const stones = list(d.stones), winC = list(d.winColors), sqC = list(d.sqColors), orbC = list(d.orbColors);
    const gaps = d.gaps ? d.gaps.split("|").map((x) => x.trim().split(/\s+/).map(Number)) : [];
    const cubes = [], plants = [], vines = [], glass = [], halos = [], haloCols = [], lights = [];
    let glowN = 0;

    for (let i = 0; i < d.count; i++) {
      const th = d.from - (i * (d.from - d.to)) / (d.count - 1);
      if (gaps.some(([lo, hi]) => th > lo && th < hi)) continue;
      const s = r(d.sizeMin, d.sizeMax), k = s / 2, rad = d.radius + r(-0.4, 0.4) * k;
      const pos = V(rad * Math.cos(th * DEG), rad * Math.sin(th * DEG), r(-0.6, 0.6) * k);
      const q = quat(r(-d.tilt.x, d.tilt.x) * DEG, r(-d.tilt.y, d.tilt.y) * DEG, (th + r(-d.tilt.z, d.tilt.z)) * DEG);
      const Mc = mat4(pos, q, V(1, 1, 1));
      const local = (p, sc, qq = ID) => new THREE.Matrix4().multiplyMatrices(Mc, mat4(p, qq, sc));
      cubes.push({ m: mat4(pos, q, V(s, s, s)), c: col(pick(stones)) });

      // carré lumineux : fenêtre ou pictogramme + halo + (parfois) vraie lumière
      const roll = rnd();
      let gc = null;
      if (roll < d.windows) {
        gc = pick(winC);
        glass.push({ m: local(V(0, 0, s / 2 + 0.015 * k), V(0.22 * k, 0.55 * k, 0.03 * k)), c: col(gc) });
      } else if (roll < d.windows + d.squares) {
        gc = pick(sqC);
        glass.push({ m: local(V(0, 0, s / 2 + 0.015 * k), V(0.38 * k, 0.38 * k, 0.03 * k)), c: col(gc) });
      }
      if (gc) {
        const hp = V(0, 0, s / 2 + 0.05 * k).applyMatrix4(Mc);
        halos.push(hp.x, hp.y, hp.z);
        const c = col(gc); haloCols.push(c.r, c.g, c.b);
        if (glowN++ % 2 === 0 && lights.length < d.lights) lights.push({ p: V(0, 0, s / 2 + 0.5 * k).applyMatrix4(Mc), c: gc });
      }
      // plantes et lianes accrochées au cube
      for (let n = Math.floor(r(d.plantsMin, d.plantsMax + 1)); n > 0; n--) {
        const p = [r(-0.4, 0.4) * s, r(-0.4, 0.4) * s, r(-0.4, 0.4) * s];
        p[Math.floor(rnd() * 3)] = (rnd() < 0.5 ? -1 : 1) * s / 2;
        const rr = r(0.5, 1) * s / 2.2;
        plants.push({ m: local(V(...p), V(rr, rr * 0.7, rr)), c: col(pick(GREENS)) });
      }
      for (let n = rnd() < 0.5 ? 1 : 2; n > 0; n--) {
        const L = r(1.5, 3.5) * k;
        vines.push({
          m: local(V(r(-0.5, 0.5) * s, -s / 2 - L / 2 + 0.2 * k, r(-0.5, 0.5) * s), V(0.05 * k, L, 0.05 * k), quat(r(-10, 10) * DEG, 0, r(-10, 10) * DEG)),
          c: col("#1B2A20"),
        });
      }
    }

    const g = new THREE.Group();
    instanced(g, new THREE.BoxGeometry(1, 1, 1), matStd({ roughness: 0.9, metalness: 0.05 }), cubes);
    instanced(g, new THREE.SphereGeometry(1, 7, 5), matStd({ roughness: 1, flatShading: true }), plants);
    instanced(g, new THREE.CylinderGeometry(1, 1, 1, 4), matStd({ roughness: 1 }), vines);
    instanced(g, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), glass);
    g.add(makePoints(halos, haloCols, d.haloSize, 0.7));

    // petites lumières flottantes autour de l'arc
    const kk = (d.sizeMin + d.sizeMax) / 4, orbs = [], orbCols = [];
    for (let i = 0; i < 22; i++) {
      const th = r(d.to, d.from), rad = d.radius + r(-2.5, 2.5) * kk;
      orbs.push(rad * Math.cos(th * DEG), rad * Math.sin(th * DEG), r(-2, 2) * kk);
      orbCols.push(col(pick(orbC)));
    }
    g.add(makePoints(orbs, flatColors(orbCols), 0.25));

    lights.forEach((l) => { // vraies lumières (peu nombreuses : coûteuses)
      const pl = new THREE.PointLight(l.c, d.lightIntensity, d.lightDistance, 2);
      pl.position.copy(l.p); g.add(pl);
    });
    const fill = new THREE.PointLight(d.fill, 4, d.radius * 3, 2); // lumière froide devant l'arc
    fill.position.set(0, d.radius * 0.25, d.radius * 0.9);
    g.add(fill);
    this.el.setObject3D("arch", g);
  },
  remove() { this.el.removeObject3D("arch"); },
});

// ---------- rochers / îlots flottants ----------
A.registerComponent("rock-isles", {
  schema: { list: { type: "string" }, seed: { default: 5 } }, // "x y z rayon | x y z rayon | ..."
  init() {
    const rnd = rng(this.data.seed), r = (a, b) => a + rnd() * (b - a);
    const tops = [], big = [], small = [], blobs = [], orbs = [], orbCols = [];
    this.data.list.split("|").forEach((row) => {
      const [x, y, z, R] = row.trim().split(/\s+/).map(Number);
      const h = R * 1.9, yaw = r(0, 6.28);
      tops.push({ m: mat4(V(x, y, z), quat(0, yaw, 0), V(R, 0.6, R)), c: col("#2F5A33") });
      big.push({ m: mat4(V(x, y - 0.3 - h / 2, z), quat(Math.PI, yaw, 0), V(R * 0.97, h, R * 0.97)), c: col("#4B4A6A") });
      small.push({ m: mat4(V(x + R * 0.3, y - 0.3 - h * 0.35, z), quat(Math.PI, yaw, 0), V(R * 0.45, h * 0.7, R * 0.45)), c: col("#5A5878") });
      for (let n = Math.floor(r(2, 5)); n > 0; n--) {
        const rr = r(0.4, 0.9) * R / 2;
        blobs.push({ m: mat4(V(x + r(-0.6, 0.6) * R, y + 0.3 + rr * 0.4, z + r(-0.6, 0.6) * R), ID, V(rr, rr * 0.7, rr)), c: col(GREENS[Math.floor(rnd() * 4)]) });
      }
      orbs.push(x + r(-0.5, 0.5) * R, y + R * 0.5, z + r(-0.5, 0.5) * R);
      orbCols.push(col("#66E6FF"));
    });
    const g = new THREE.Group();
    const rock = () => matStd({ roughness: 1, flatShading: true });
    instanced(g, new THREE.CylinderGeometry(1, 1, 1, 8), rock(), tops);
    instanced(g, new THREE.ConeGeometry(1, 1, 7), rock(), big);
    instanced(g, new THREE.ConeGeometry(1, 1, 6), rock(), small);
    instanced(g, new THREE.SphereGeometry(1, 7, 5), rock(), blobs);
    g.add(makePoints(orbs, flatColors(orbCols), 0.4));
    this.el.setObject3D("isles", g);
  },
  remove() { this.el.removeObject3D("isles"); },
});

// ---------- particules lumineuses : un seul objet pour des centaines de grains ----------
A.registerComponent("motes", {
  schema: {
    count: { default: 500 }, size: { default: 0.18 }, seed: { default: 1 },
    min: { type: "vec3", default: { x: -16, y: 0.2, z: -42 } },
    max: { type: "vec3", default: { x: 16, y: 14, z: 5 } },
  },
  init() {
    const d = this.data, rnd = rng(d.seed), n = d.count;
    const pal = ["#FFC0D8", "#E8D0FF", "#FFD9B0", "#FFE8C8", "#9FEFFF"].map(col);
    this.base = new Float32Array(n * 3); this.amp = new Float32Array(n * 3);
    this.sp = new Float32Array(n); this.ph = new Float32Array(n);
    const colors = [];
    for (let i = 0; i < n; i++) {
      this.base.set([
        d.min.x + rnd() * (d.max.x - d.min.x), d.min.y + rnd() * (d.max.y - d.min.y), d.min.z + rnd() * (d.max.z - d.min.z),
      ], i * 3);
      this.amp.set([(rnd() - 0.5) * 2.4, 0.5 + rnd() * 1.5, (rnd() - 0.5) * 2.4], i * 3);
      this.sp[i] = 0.63 + rnd() * 0.94; // périodes de 4 à 10 s
      this.ph[i] = rnd() * 6.28;
      const c = pal[Math.floor(rnd() * pal.length)]; colors.push(c.r, c.g, c.b);
    }
    this.pts = makePoints(this.base, colors, d.size);
    this.pos = this.pts.geometry.attributes.position;
    this.el.setObject3D("motes", this.pts);
  },
  tick(time) {
    const t = time / 1000, p = this.pos.array, b = this.base, a = this.amp;
    for (let i = 0, n = this.sp.length; i < n; i++) {
      const s = Math.sin(t * this.sp[i] + this.ph[i]), j = i * 3;
      p[j] = b[j] + a[j] * s; p[j + 1] = b[j + 1] + a[j + 1] * (s * 0.5 + 0.5); p[j + 2] = b[j + 2] + a[j + 2] * s;
    }
    this.pos.needsUpdate = true;
  },
  remove() { this.el.removeObject3D("motes"); },
});