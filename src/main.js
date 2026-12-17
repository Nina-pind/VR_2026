// src/main.js
import AFRAME from "aframe";
import "./style.css";

const THREE = AFRAME.THREE; // à utiliser dans vos composants
const sceneWorld = document.getElementById("scene-world");

function getSceneScale() {
  return sceneWorld && sceneWorld.object3D ? sceneWorld.object3D.scale.x : 1;
}

const music = document.getElementById("music");
const musicToggle = document.getElementById("music-toggle");
const crystalAudio = document.getElementById("crystal-audio");
const stoneSlideAudio = document.getElementById("stone-slide-audio");
let spatialAudioContext;
let spatialSoundsStarted = false;
let effectsAudioEnabled = false;

function createSpatialBuzz(context, { position, frequency, filterFrequency, volume, waveform, refDistance, maxDistance }) {
  const oscillator = context.createOscillator();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const panner = context.createPanner();

  oscillator.type = waveform;
  oscillator.frequency.value = frequency;
  filter.type = "lowpass";
  filter.frequency.value = filterFrequency;
  gain.gain.value = volume;
  panner.panningModel = "HRTF";
  panner.distanceModel = "inverse";
  panner.refDistance = refDistance;
  panner.maxDistance = maxDistance;
  panner.rolloffFactor = 0.8;

  if (panner.positionX) {
    panner.positionX.value = position[0];
    panner.positionY.value = position[1];
    panner.positionZ.value = position[2];
  } else {
    panner.setPosition(...position);
  }

  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(panner);
  panner.connect(context.destination);
  oscillator.start();
}

async function startSpatialSounds() {
  if (!spatialAudioContext) {
    spatialAudioContext = new AudioContext();
  }

  if (!spatialSoundsStarted) {
    const scale = getSceneScale();
    createSpatialBuzz(spatialAudioContext, {
      position: [-2.1 * scale, 3.4 * scale, -1.5 * scale],
      frequency: 60,
      filterFrequency: 220,
      volume: 0.01,
      waveform: "sawtooth",
      refDistance: 4 * scale,
      maxDistance: 60 * scale,
    });
    createSpatialBuzz(spatialAudioContext, {
      position: [-3.2 * scale, 2.8 * scale, -33 * scale],
      frequency: 120,
      filterFrequency: 700,
      volume: 0.008,
      waveform: "square",
      refDistance: 4 * scale,
      maxDistance: 60 * scale,
    });
    spatialSoundsStarted = true;
  }

  await spatialAudioContext.resume();
}

musicToggle.addEventListener("click", async () => {
  if (music.paused) {
    try {
      await music.play();
      await startSpatialSounds();
      effectsAudioEnabled = true;
      musicToggle.textContent = "Couper le son";
      musicToggle.setAttribute("aria-pressed", "true");
    } catch (error) {
      console.error("Le son n'a pas pu démarrer.", error);
      music.pause();
      effectsAudioEnabled = false;
      musicToggle.textContent = "Lecture impossible - réessayer";
    }
    return;
  }

  music.pause();
  effectsAudioEnabled = false;
  crystalAudio.pause();
  crystalAudio.currentTime = 0;
  crystalAudio.volume = 0;
  stoneSlideAudio.pause();
  stoneSlideAudio.currentTime = 0;
  if (spatialAudioContext) {
    await spatialAudioContext.suspend();
  }
  musicToggle.textContent = "Lancer le son";
  musicToggle.setAttribute("aria-pressed", "false");
});

AFRAME.registerComponent("spatial-audio-listener", {
  tick() {
    if (!spatialAudioContext || spatialAudioContext.state !== "running") return;

    const listener = spatialAudioContext.listener;
    const position = new THREE.Vector3();
    const forward = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const quaternion = new THREE.Quaternion();
    const time = spatialAudioContext.currentTime;

    this.el.object3D.getWorldPosition(position);
    this.el.object3D.getWorldDirection(forward);
    this.el.object3D.getWorldQuaternion(quaternion);
    up.applyQuaternion(quaternion);

    if (listener.positionX) {
      listener.positionX.setTargetAtTime(position.x, time, 0.05);
      listener.positionY.setTargetAtTime(position.y, time, 0.05);
      listener.positionZ.setTargetAtTime(position.z, time, 0.05);
      listener.forwardX.setTargetAtTime(forward.x, time, 0.05);
      listener.forwardY.setTargetAtTime(forward.y, time, 0.05);
      listener.forwardZ.setTargetAtTime(forward.z, time, 0.05);
      listener.upX.setTargetAtTime(up.x, time, 0.05);
      listener.upY.setTargetAtTime(up.y, time, 0.05);
      listener.upZ.setTargetAtTime(up.z, time, 0.05);
    } else {
      listener.setPosition(position.x, position.y, position.z);
      listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  },
});

const axeChemin = (z) =>
  0.45 * Math.sin(z * 0.45) + 0.2 * Math.sin(z * 0.95 + 1);

AFRAME.registerComponent("herbe", {
  schema: {
    count: { type: "int", default: 110 }, // nombre de touffes
    zDebut: { type: "number", default: 1.5 }, // début du chemin
    zFin: { type: "number", default: -14 }, // fin du chemin
    demiLargeur: { type: "number", default: 1.35 }, // l'herbe commence après ce bord
    marge: { type: "number", default: 1.1 }, // épaisseur de la bande d'herbe
  },

  init() {
    const { count, zDebut, zFin, demiLargeur, marge } = this.data;
    const rand = (a, b) => a + Math.random() * (b - a);
    const couleurs = ["", "vert2", "vert3"]; // variantes de vert (mixins)

    for (let i = 0; i < count; i++) {
      const z = rand(zFin, zDebut);
      const cote = Math.random() < 0.5 ? -1 : 1;
      const x = axeChemin(z) + cote * (demiLargeur + rand(0.05, marge));

      // Touffe = entité parente posée au sol
      const touffe = document.createElement("a-entity");
      touffe.setAttribute("position", `${x.toFixed(2)} 0 ${z.toFixed(2)}`);

      // Balancement dû au vent : chaque touffe a sa vitesse et son décalage
      const angle = rand(2, 5);
      touffe.setAttribute(
        "animation",
        `property: rotation; from: 0 0 ${-angle.toFixed(1)}; to: 0 0 ${angle.toFixed(1)}; ` +
          `dir: alternate; loop: true; dur: ${Math.round(rand(1800, 3500))}; ` +
          `delay: ${Math.round(rand(0, 2000))}; easing: easeInOutSine`
      );

      // 3 brins par touffe, de hauteurs et d'inclinaisons différentes
      for (let b = 0; b < 3; b++) {
        const hauteur = rand(0.5, 1.3); // facteur appliqué à la hauteur du mixin (0.3 m)
        const brin = document.createElement("a-entity");
        brin.setAttribute(
          "mixin",
          `brin ${couleurs[Math.floor(Math.random() * couleurs.length)]}`.trim()
        );
        brin.setAttribute(
          "position",
          `${rand(-0.06, 0.06).toFixed(2)} ${(0.15 * hauteur).toFixed(2)} ${rand(-0.06, 0.06).toFixed(2)}`
        );
        brin.setAttribute(
          "rotation",
          `${rand(-15, 15).toFixed(1)} 0 ${rand(-15, 15).toFixed(1)}`
        );
        brin.setAttribute("scale", `1 ${hauteur.toFixed(2)} 1`);
        touffe.appendChild(brin);
      }

      this.el.appendChild(touffe);
    }
  },
});

AFRAME.registerComponent("forest-path", {
  init() {
    const positions = [
      [0.41, 1.5, 9, 1.2, 1.1],
      [0.17, 0, 14, 1.3, 1.1],
      [-0.36, -1.5, 15, 1.15, 1.1],
      [-0.63, -3, 0, 1.25, 1.1],
      [-0.38, -4.5, -12, 1.15, 1.1],
      [0.01, -6, -10, 1.3, 1.1],
      [0.14, -7.5, -3, 1.2, 1.1],
      [0.16, -9, -4, 1.25, 1.1],
      [0.36, -10.5, -7, 1.15, 1.1],
      [0.51, -12, 2, 1.3, 1.1],
      [0.23, -13.5, 10, 1.2, 1.1],
    ];

    for (const [x, z, rotationY, scaleX, scaleZ] of positions) {
      const galette = document.createElement("a-entity");
      galette.setAttribute("mixin", "terre");
      galette.setAttribute("position", `${x} 0.02 ${z}`);
      galette.setAttribute("rotation", `0 ${rotationY} 0`);
      galette.setAttribute("scale", `${scaleX} 1 ${scaleZ}`);
      this.el.appendChild(galette);
    }
  },
});

AFRAME.registerComponent("dalles-chemin", {
  schema: {
    zDebut: { type: "number", default: -13.5 },
    zFin: { type: "number", default: -49.5 },
    largeur: { type: "number", default: 3.2 },
  },

  init() {
    const rand = (a, b) => a + Math.random() * (b - a);
    const mixins = ["pierre-a", "pierre-b", "pierre-c", "pierre-d"];
    let z = this.data.zDebut;

    while (z > this.data.zFin) {
      const avancee = rand(0.7, 0.95);
      const progression = Math.min(1, Math.max(0, (Math.abs(z) - 13.5) / 18));
      const centreX = axeChemin(z) * (1 - progression);
      const largeurRangee = rand(this.data.largeur * 0.8, this.data.largeur);
      const colonnes = Math.floor(rand(3, 5));
      const espace = rand(0.03, 0.08);
      const largeurDisponible = largeurRangee - espace * (colonnes - 1);
      const poids = Array.from({ length: colonnes }, () => rand(0.65, 1.4));
      const totalPoids = poids.reduce((total, valeur) => total + valeur, 0);
      let x = centreX - largeurRangee / 2;

      for (const poidsDalle of poids) {
        const largeur = (largeurDisponible * poidsDalle) / totalPoids;
        const profondeur = rand(avancee, avancee + 0.22);
        const hauteur = rand(0.035, 0.075);
        const dalle = document.createElement("a-entity");

        dalle.setAttribute("mixin", mixins[Math.floor(Math.random() * mixins.length)]);
        dalle.setAttribute(
          "geometry",
          `primitive: box; width: ${largeur.toFixed(2)}; height: ${hauteur.toFixed(2)}; depth: ${profondeur.toFixed(2)}`
        );
        dalle.setAttribute(
          "position",
          `${(x + largeur / 2 + rand(-0.04, 0.04)).toFixed(2)} ${(hauteur / 2 + 0.004).toFixed(2)} ${(z + rand(-0.04, 0.04)).toFixed(2)}`
        );
        dalle.setAttribute("rotation", `0 ${rand(-3, 3).toFixed(1)} 0`);
        this.el.appendChild(dalle);
        x += largeur + espace;
      }

      z -= avancee;
    }
  },
});

AFRAME.registerComponent("dust", {
  schema: {
    count: { type: "int", default: 180 },
  },

  init() {
    const rand = (a, b) => a + Math.random() * (b - a);

    for (let i = 0; i < this.data.count; i++) {
      const grain = document.createElement("a-sphere");
      grain.setAttribute(
        "position",
        `${rand(-8, 8).toFixed(2)} ${rand(0.3, 5).toFixed(2)} ${rand(-20, 2).toFixed(2)}`
      );
      grain.setAttribute("radius", rand(0.008, 0.025).toFixed(3));
      grain.setAttribute(
        "material",
        "shader: flat; color: #A998EC; transparent: true; opacity: 0.55; depthWrite: false"
      );

      const phase = rand(0, 360).toFixed(1);
      grain.setAttribute(
        "animation",
        `property: position; dir: alternate; loop: true; dur: ${Math.round(rand(2500, 6500))}; ` +
          `easing: easeInOutSine; delay: ${Math.round(phase)}`
      );
      this.el.appendChild(grain);
    }
  },
});

// ---------- PARTICULES : petites lueurs qui flottent dans toute la scène ----------
// Remplace les 360 sphères écrites à la main dans index.html : même principe
// (sphères flat + animation aller-retour), mais générées au hasard par le composant.
AFRAME.registerComponent("particules", {
  schema: {
    count: { type: "int", default: 360 },
    xMin: { type: "number", default: -24 },
    xMax: { type: "number", default: 24 },
    yMin: { type: "number", default: 0.2 },
    yMax: { type: "number", default: 20 },
    zMin: { type: "number", default: -47 },
    zMax: { type: "number", default: 5 },
  },

  init() {
    const d = this.data;
    const rand = (a, b) => a + Math.random() * (b - a);
    const couleurs = ["#E4DEFF", "#A998EC", "#F0EAFF", "#A998EC", "#E4DEFF"];

    for (let i = 0; i < d.count; i++) {
      const x = rand(d.xMin, d.xMax);
      const y = rand(d.yMin, d.yMax);
      const z = rand(d.zMin, d.zMax);
      const depart = `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`;
      const arrivee = `${(x + rand(-1.2, 1.2)).toFixed(2)} ${(y + rand(0.5, 2)).toFixed(2)} ${(z + rand(-1.2, 1.2)).toFixed(2)}`;
      const couleur = couleurs[Math.floor(Math.random() * couleurs.length)];

      const lueur = document.createElement("a-sphere");
      lueur.setAttribute("position", depart);
      lueur.setAttribute("radius", rand(0.02, 0.05).toFixed(2));
      lueur.setAttribute("segments-width", 4);
      lueur.setAttribute("segments-height", 3);
      lueur.setAttribute(
        "material",
        `shader: standard; color: ${couleur}; emissive: ${couleur}; emissiveIntensity: 0.25; roughness: 1`
      );
      lueur.setAttribute(
        "animation",
        `property: position; from: ${depart}; to: ${arrivee}; dir: alternate; loop: true; ` +
          `dur: ${Math.round(rand(4000, 10000))}; delay: ${Math.round(rand(0, 4000))}; easing: easeInOutSine`
      );
      this.el.appendChild(lueur);
    }
  },
});

AFRAME.registerComponent("proximity-lights", {
  init() {
    this.cameraPosition = new THREE.Vector3();
    this.lightPosition = new THREE.Vector3();
    this.closestPosition = new THREE.Vector3();
    this.worldScale = new THREE.Vector3();
    this.proximityLight = new THREE.PointLight(0xe4deff, 0, 14, 2);
    this.el.sceneEl.object3D.add(this.proximityLight);

    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Impossible de créer le halo des sphères lumineuses.");

    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255, 255, 255, 0.9)");
    gradient.addColorStop(0.25, "rgba(255, 255, 255, 0.55)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);

    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(canvas),
        color: 0xe4deff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.glow.scale.set(3.5, 3.5, 1);
    this.el.sceneEl.object3D.add(this.glow);
  },

  tick() {
    const camera = this.el.sceneEl.camera;
    if (!camera) return;

    this.el.object3D.getWorldScale(this.worldScale);
    const scale = this.worldScale.x || 1;
    const detectionRange = 8 * scale;
    const fadeRange = 5.5 * scale;
    this.proximityLight.distance = 14 * scale;
    this.glow.scale.set(3.5 * scale, 3.5 * scale, 1);

    camera.getWorldPosition(this.cameraPosition);
    let closestLight = null;
    let closestMaterial = null;
    let closestDistance = Infinity;

    for (const lueur of this.el.children) {
      const mesh = lueur.getObject3D("mesh");
      if (!mesh || !mesh.material.emissive) continue;

      lueur.object3D.getWorldPosition(this.lightPosition);
      const distance = this.cameraPosition.distanceTo(this.lightPosition);
      const proximite = THREE.MathUtils.clamp((detectionRange - distance) / fadeRange, 0, 1);
      const fondu = proximite * proximite * (3 - 2 * proximite);
      const intensite = 0.25 + fondu * 8;

      if (Math.abs(mesh.material.emissiveIntensity - intensite) > 0.02) {
        mesh.material.emissiveIntensity = intensite;
      }
      lueur.object3D.scale.setScalar(1 + fondu * 3);

      if (distance < closestDistance) {
        closestLight = lueur;
        closestMaterial = mesh.material;
        closestDistance = distance;
        this.closestPosition.copy(this.lightPosition);
      }
    }

    if (closestLight && closestDistance < detectionRange) {
      const proximite = THREE.MathUtils.clamp((detectionRange - closestDistance) / fadeRange, 0, 1);
      const fondu = proximite * proximite * (3 - 2 * proximite);
      this.proximityLight.position.copy(this.closestPosition);
      this.proximityLight.color.copy(closestMaterial.emissive);
      this.proximityLight.intensity = fondu * 35;
      this.proximityLight.visible = fondu > 0;
      this.glow.position.copy(this.closestPosition);
      this.glow.material.color.copy(closestMaterial.emissive);
      this.glow.material.opacity = fondu * 0.5;
      this.glow.visible = fondu > 0;
    } else {
      this.proximityLight.intensity = 0;
      this.proximityLight.visible = false;
      this.glow.material.opacity = 0;
      this.glow.visible = false;
    }
  },

  remove() {
    this.el.sceneEl.object3D.remove(this.proximityLight);
    this.el.sceneEl.object3D.remove(this.glow);
    this.glow.material.map.dispose();
    this.glow.material.dispose();
  },
});

AFRAME.registerComponent("temple-awakening", {
  init() {
    this.activated = false;
    this.progress = 0;
    this.duration = 10000;
    this.darkColor = new THREE.Color("#0B1533");
    this.cores = Array.from(this.el.querySelectorAll(".temple-core")).map((el) => ({
      el,
      maxEmission: Number(el.getAttribute("data-max-emission")),
      targetColor: new THREE.Color(el.getAttribute("data-target-color")),
    }));
    this.halos = Array.from(this.el.querySelectorAll(".temple-halo")).map((el) => ({
      el,
      maxOpacity: Number(el.getAttribute("data-max-opacity")),
    }));
    this.beams = Array.from(this.el.querySelectorAll(".temple-beam")).map((el, index) => ({
      el,
      index,
      baseY: Number(el.getAttribute("data-base-y")),
      halfHeight: Number(el.getAttribute("data-half-height")),
      maxOpacity: Number(el.getAttribute("data-max-opacity")),
      maxScaleY: Number(el.getAttribute("data-max-scale-y")),
    }));
    this.pointLights = Array.from(this.el.querySelectorAll(".temple-point-light")).map((el) => ({
      el,
      maxIntensity: Number(el.getAttribute("data-max-intensity")),
    }));
    this.onTempleActivate = () => {
      this.activated = true;
    };
    this.el.addEventListener("temple-activate", this.onTempleActivate);
  },

  tick(time, delta) {
    if (!this.activated || this.progress >= 1) return;

    this.progress = Math.min(1, this.progress + delta / this.duration);
    const progression = this.progress * this.progress * (3 - 2 * this.progress);

    for (const core of this.cores) {
      const mesh = core.el.getObject3D("mesh");
      if (!mesh) continue;

      mesh.material.color.copy(this.darkColor).lerp(core.targetColor, progression);
      if (mesh.material.emissive) {
        mesh.material.emissiveIntensity = core.maxEmission * progression;
      }
    }

    for (const halo of this.halos) {
      const mesh = halo.el.getObject3D("mesh");
      if (mesh) mesh.material.opacity = halo.maxOpacity * progression;
    }

    for (const beam of this.beams) {
      const delay = beam.index * 0.1;
      const beamProgress = THREE.MathUtils.clamp((this.progress - delay) / (1 - delay), 0, 1);
      const fondu = beamProgress * beamProgress * (3 - 2 * beamProgress);
      const mesh = beam.el.getObject3D("mesh");
      if (mesh) mesh.material.opacity = beam.maxOpacity * fondu;

      const scaleY = 0.08 + (beam.maxScaleY - 0.08) * fondu;
      beam.el.object3D.scale.y = scaleY;
      beam.el.object3D.position.y = beam.baseY + beam.halfHeight * scaleY;
    }

    for (const source of this.pointLights) {
      const light = source.el.getObject3D("light");
      if (light) light.intensity = source.maxIntensity * progression;
    }
  },

  remove() {
    this.el.removeEventListener("temple-activate", this.onTempleActivate);
  },
});

// ---------- PORTAIL : porte en pierres avec néons violets ----------
// Pierres de tailles et couleurs aléatoires ; l'apparence vient des mixins "pierre-*", "neon", etc. (<a-assets>).
AFRAME.registerComponent("portail", {
  schema: {
    largeur: { type: "number", default: 2.4 }, // largeur de l'ouverture
    hauteur: { type: "number", default: 3.5 }, // hauteur de l'ouverture
  },

  init() {
    this.cameraPosition = new THREE.Vector3();
    this.crystalPosition = new THREE.Vector3();
    this.portalPosition = new THREE.Vector3();
    this.parentScale = new THREE.Vector3();
    this.portalWorldScale = new THREE.Vector3();
    this.audioTriggerPosition = new THREE.Vector3();
    this.neonGroups = [];
    this.doorOpening = false;
    this.doorOpenProgress = 0;
    this.crystalAudioRequested = false;
    this.crystalAudioTriggered = false;
    this.crystalAudioStartDistance = 0;
    this.audioTrigger = null;
    this.templeActivated = false;

    const { largeur, hauteur } = this.data;
    const rand = (a, b) => a + Math.random() * (b - a);
    const pick = (t) => t[Math.floor(Math.random() * t.length)];
    const f = (n) => n.toFixed(2);
    const pierres = ["pierre-a", "pierre-b", "pierre-c", "pierre-d"];
    const verts = ["feuillage", "feuillage-b", "feuillage-c"];

    // Crée une entité à partir d'un objet d'attributs et l'ajoute à son parent
    const ajouter = (attrs, parent = this.el) => {
      const e = document.createElement("a-entity");
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      parent.appendChild(e);
      return e;
    };

    // Une pierre : boîte de taille donnée, couleur de pierre au hasard
    const pierre = (x, y, z, w, h, d, rotY = 0) =>
      ajouter({
        mixin: pick(pierres),
        geometry: `primitive: box; width: ${f(w)}; height: ${f(h)}; depth: ${f(d)}`,
        position: `${f(x)} ${f(y)} ${f(z)}`,
        rotation: `0 ${f(rotY)} 0`,
      });

    // Un buisson de feuillage : sphère aplatie
    const feuille = (x, y, z, r) =>
      ajouter({
        mixin: pick(verts),
        position: `${f(x)} ${f(y)} ${f(z)}`,
        scale: `${f(r)} ${f(r * 0.7)} ${f(r)}`,
      });

    // Une liane qui pend
    const liane = (x, yHaut, z, longueur) =>
      ajouter({
        mixin: "liane",
        position: `${f(x)} ${f(yHaut - longueur / 2)} ${f(z)}`,
        rotation: `${f(rand(-8, 8))} 0 ${f(rand(-8, 8))}`,
        scale: `1 ${f(longueur)} 1`,
      });

    // ---------- 1. Les deux piliers : des pierres empilées de tailles différentes ----------
    for (const cote of [-1, 1]) {
      let y = 0;
      while (y < hauteur) {
        const w = rand(0.9, 1.3), h = rand(0.5, 0.9), d = rand(0.9, 1.2);
        const x = cote * (largeur / 2 + w / 2 + rand(0, 0.15)); // le bord intérieur reste hors de l'ouverture
        pierre(x, y + h / 2, rand(-0.1, 0.1), w, h, d, rand(-3, 3));
        if (Math.random() < 0.5) {
          feuille(x + cote * w * 0.3, y + h / 2 + rand(-0.1, 0.2), d / 2 + 0.05, rand(0.3, 0.55));
        }
        y += h - 0.03;
      }
    }

    // ---------- 2. Le linteau : une rangée de pierres au-dessus de l'ouverture ----------
    const xMax = largeur / 2 + 1.4;
    let x = -xMax;
    while (x < xMax) {
      const w = rand(1.1, 1.8), h = rand(0.6, 0.9), d = rand(0.9, 1.2);
      pierre(x + w / 2, hauteur + h / 2, rand(-0.08, 0.08), w, h, d, rand(-2, 2));
      x += w - 0.05;
    }

    // ---------- 3. Rangée du dessus : des pierres en désordre, avec des manques et du feuillage ----------
    const base = hauteur + 0.6;
    x = -(largeur / 2 + 0.9);
    while (x < largeur / 2 + 0.9) {
      const w = rand(0.9, 1.5), h = rand(0.5, 0.9), d = rand(0.8, 1.1);
      if (Math.random() < 0.8) {
        pierre(x + w / 2, base + h / 2, rand(-0.1, 0.1), w, h, d, rand(-4, 4));
        if (Math.random() < 0.8) {
          feuille(x + w / 2, base + h + 0.05, rand(-0.2, 0.2), rand(0.4, 0.8));
        }
      }
      x += w - 0.05;
    }

    // ---------- 4. Lianes qui pendent du linteau ----------
    for (let i = 0; i < 6; i++) {
      liane(rand(-largeur / 2, largeur / 2), hauteur + 0.05, rand(0.35, 0.55), rand(0.5, 1.3));
    }

    // ---------- 5. Ouverture creuse + néons violets ----------
    for (let i = 0; i < 5; i++) {
      const px = (i - 2) * (largeur / 5);
      const L = rand(hauteur - 0.5, hauteur - 0.2); // les néons suivent la hauteur de la porte
      const py = 0.1 + L / 2;
      const groupeNeon = ajouter({ position: `${f(px)} ${f(py)} -0.05` });
      const barre = (mixin, largeurBarre) =>
        ajouter({
          mixin,
          geometry: `primitive: box; width: ${largeurBarre}; height: ${f(L)}; depth: ${largeurBarre}`,
          position: "0 0 0",
        }, groupeNeon);
      barre("neon", 0.06); // le tube lumineux
      barre("halo-neon", 0.2); // lueur proche
      barre("halo-neon2", 0.42); // lueur large
      this.neonGroups.push({ element: groupeNeon, y: py, drop: L + 0.35 });
    }

    // Vraie lumière violette qui éclaire les pierres et les dalles
    ajouter({
      light: "type: point; color: #A998EC; intensity: 1; distance: 5; decay: 2",
      position: `0 ${f(hauteur * 0.55)} 1.6`,
    });

    // ---------- 6. Le piédestal : un socle de pierre sous le cristal important ----------
    // À droite du pilier. Le cristal est plus grand que les petits losanges, il tourne sur lui-même
    // (animation rotation, linear) et monte/descend doucement (dir: alternate).
    const socle = ajouter({ position: `${f(largeur / 2 - 0.3)} 0 0.9` });
    const piece = (mixin, geo, y) => ajouter({ mixin, geometry: geo, position: `0 ${f(y)} 0` }, socle);
    piece("pierre-b", "primitive: box; width: 0.9; height: 0.25; depth: 0.9", 0.125); // base large
    piece("pierre-a", "primitive: box; width: 0.62; height: 0.9; depth: 0.62", 0.7); // fût
    piece("pierre-c", "primitive: box; width: 0.85; height: 0.12; depth: 0.85", 1.21); // plateau
    for (const y of [0.5, 0.95]) {
      piece("neon", "primitive: box; width: 0.66; height: 0.05; depth: 0.66", y); // bandes néon autour du fût
      piece("halo-neon", "primitive: box; width: 0.74; height: 0.14; depth: 0.74", y);
    }
    ajouter(
      {
        mixin: "neon",
        geometry: "primitive: torus; radius: 0.36; radiusTubular: 0.02; segmentsRadial: 6; segmentsTubular: 24",
        position: "0 1.4 0",
        rotation: "90 0 0",
      },
      socle
    ); // anneau néon au-dessus du plateau
    ajouter(
      {
        mixin: "halo-neon2",
        material: "side: double",
        geometry: "primitive: cone; radiusBottom: 0.22; radiusTop: 0.05; height: 0.45; openEnded: true",
        position: "0 1.7 0",
      },
      socle
    ); // faisceau de lumière qui monte vers le cristal

    const cristal = ajouter(
      {
        mixin: "losange",
        material:
          "shader: standard; color: #877DC3; emissive: #A998EC; emissiveIntensity: 0.6; roughness: 0.3; metalness: 0.15; fog: false",
        geometry: "primitive: octahedron; radius: 0.3",
        scale: "0.8 1.35 0.8",
        position: "0 2.1 0",
        animation__tour: "property: rotation; from: 0 0 0; to: 0 360 0; loop: true; dur: 9000; easing: linear",
        animation__vol:
          "property: position; from: 0 2.0 0; to: 0 2.25 0; dir: alternate; loop: true; dur: 2600; easing: easeInOutSine",
      },
      socle
    );
    this.crystal = cristal;
    this.crystalHalo = ajouter(
      { mixin: "halo-neon", geometry: "primitive: octahedron; radius: 0.4" },
      cristal
    );
    this.crystalLightEntity = ajouter(
      { light: "type: point; color: #E4DEFF; intensity: 1; distance: 3.5; decay: 2", position: "0 2.1 0" },
      socle
    );

    // Petite étincelle cyan près de la porte
    const etincelle = ajouter({
      geometry: "primitive: sphere; radius: 0.06; segmentsWidth: 8; segmentsHeight: 6",
      material: "shader: flat; color: #E4DEFF",
      position: `${f(largeur / 2 + 0.5)} 0.9 1.0`,
    });
    ajouter(
      {
        mixin: "halo-neon",
        geometry: "primitive: sphere; radius: 0.2; segmentsWidth: 8; segmentsHeight: 6",
        material: "shader: flat; color: #E4DEFF; transparent: true; opacity: 0.25; blending: additive; depthWrite: false; fog: false",
      },
      etincelle
    );
  },

  tick(time, delta) {
    const camera = this.el.sceneEl.camera;
    if (!camera || !this.crystal) return;

    camera.getWorldPosition(this.cameraPosition);
    this.crystal.object3D.getWorldPosition(this.crystalPosition);
    const distance = this.cameraPosition.distanceTo(this.crystalPosition);
    const sceneScale = this.el.object3D.parent
      ? this.el.object3D.parent.getWorldScale(this.parentScale).x
      : 1;
    if (!this.audioTrigger) {
      this.audioTrigger = this.el.sceneEl.querySelector("#crystal-audio-trigger");
    }

    if (!this.crystalAudioTriggered && this.audioTrigger) {
      this.audioTrigger.object3D.getWorldPosition(this.audioTriggerPosition);
      const distanceAuSolDuDeclencheur = Math.hypot(
        this.cameraPosition.x - this.audioTriggerPosition.x,
        this.cameraPosition.z - this.audioTriggerPosition.z
      );
      if (distanceAuSolDuDeclencheur <= 2.4 * sceneScale) {
        this.crystalAudioTriggered = true;
        this.crystalAudioStartDistance = distance;
      }
    }

    const approche = THREE.MathUtils.clamp((8 * sceneScale - distance) / (6.5 * sceneScale), 0, 1);
    const intensiteCristal = approche * approche * (3 - 2 * approche);
    const crystalMesh = this.crystal.getObject3D("mesh");

    if (crystalMesh && crystalMesh.material.emissive) {
      crystalMesh.material.emissiveIntensity = 0.6 + intensiteCristal * 1.8;
    }

    if (effectsAudioEnabled && this.crystalAudioTriggered) {
      const progressionSon = THREE.MathUtils.clamp(
        (this.crystalAudioStartDistance - distance) /
          Math.max(this.crystalAudioStartDistance - 1.5 * sceneScale, sceneScale),
        0,
        1
      );
      const progressionSonLisse = progressionSon * progressionSon * (3 - 2 * progressionSon);
      crystalAudio.volume = 0.12 + progressionSonLisse * 0.78;
      if (crystalAudio.paused && !this.crystalAudioRequested) {
        this.crystalAudioRequested = true;
        crystalAudio.play().catch((error) => {
          console.error("La musique du cristal n'a pas pu démarrer.", error);
        });
      }
    } else {
      crystalAudio.volume = 0;
      if (!crystalAudio.paused) {
        crystalAudio.pause();
        crystalAudio.currentTime = 0;
      }
      this.crystalAudioRequested = false;
    }

    const haloMesh = this.crystalHalo.getObject3D("mesh");
    if (haloMesh) {
      haloMesh.material.opacity = 0.08 + intensiteCristal * 0.22;
    }

    const light = this.crystalLightEntity.getObject3D("light");
    if (light) {
      light.intensity = 1 + intensiteCristal * 12;
    }

    const scale = 1 + intensiteCristal * 0.15;
    this.crystal.object3D.scale.set(0.8 * scale, 1.35 * scale, 0.8 * scale);

    const distanceAuSol = Math.hypot(
      this.cameraPosition.x - this.crystalPosition.x,
      this.cameraPosition.z - this.crystalPosition.z
    );
    if (!this.doorOpening && distanceAuSol <= 1.6 * sceneScale) {
      this.doorOpening = true;
      if (effectsAudioEnabled) {
        stoneSlideAudio.currentTime = 0;
        stoneSlideAudio.volume = 0.9;
        stoneSlideAudio.play().catch((error) => {
          console.error("Le son du portail n'a pas pu démarrer.", error);
        });
      }
    }
    if (this.doorOpening) {
      this.doorOpenProgress = Math.min(1, this.doorOpenProgress + delta / 4000);
    }

    const ouverture = this.doorOpenProgress * this.doorOpenProgress * (3 - 2 * this.doorOpenProgress);
    for (const neon of this.neonGroups) {
      neon.element.object3D.position.y = neon.y - neon.drop * ouverture;
    }

    if (!this.templeActivated && this.doorOpenProgress >= 1) {
      this.el.object3D.getWorldPosition(this.portalPosition);
      this.el.object3D.getWorldScale(this.portalWorldScale);
      const demiOuverture = (this.data.largeur * this.portalWorldScale.x) / 2;
      const dansOuverture = Math.abs(this.cameraPosition.x - this.portalPosition.x) < demiOuverture;
      const aTraverse = this.cameraPosition.z < this.portalPosition.z - 0.75 * sceneScale;

      if (dansOuverture && aTraverse) {
        this.templeActivated = true;
        this.el.sceneEl.emit("temple-activate");
      }
    }
  },
});