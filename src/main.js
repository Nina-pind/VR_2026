// src/main.js
import AFRAME from "aframe";
import "./style.css";

const THREE = AFRAME.THREE; // à utiliser dans vos composants

const music = document.getElementById("music");
const musicToggle = document.getElementById("music-toggle");

musicToggle.addEventListener("click", async () => {
  if (music.paused) {
    try {
      await music.play();
      musicToggle.textContent = "Couper la musique";
      musicToggle.setAttribute("aria-pressed", "true");
    } catch (error) {
      console.error("La musique n'a pas pu démarrer.", error);
      musicToggle.textContent = "Lecture impossible - réessayer";
    }
    return;
  }

  music.pause();
  musicToggle.textContent = "Lancer la musique";
  musicToggle.setAttribute("aria-pressed", "false");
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
        "shader: flat; color: #FFC9A0; transparent: true; opacity: 0.55; depthWrite: false"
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
    const couleurs = ["#FFD9B0", "#9FEFFF", "#FFE8C8", "#E8D0FF", "#FFC0D8"];

    for (let i = 0; i < d.count; i++) {
      const x = rand(d.xMin, d.xMax);
      const y = rand(d.yMin, d.yMax);
      const z = rand(d.zMin, d.zMax);
      const depart = `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`;
      const arrivee = `${(x + rand(-1.2, 1.2)).toFixed(2)} ${(y + rand(0.5, 2)).toFixed(2)} ${(z + rand(-1.2, 1.2)).toFixed(2)}`;

      const lueur = document.createElement("a-sphere");
      lueur.setAttribute("position", depart);
      lueur.setAttribute("radius", rand(0.02, 0.05).toFixed(2));
      lueur.setAttribute("segments-width", 4);
      lueur.setAttribute("segments-height", 3);
      lueur.setAttribute(
        "material",
        `shader: flat; color: ${couleurs[Math.floor(Math.random() * couleurs.length)]}`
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

// ---------- PORTAIL : porte en pierres avec néons violets ----------
// Pierres de tailles et couleurs aléatoires ; l'apparence vient des mixins "pierre-*", "neon", etc. (<a-assets>).
AFRAME.registerComponent("portail", {
  schema: {
    largeur: { type: "number", default: 2.4 }, // largeur de l'ouverture
    hauteur: { type: "number", default: 3.5 }, // hauteur de l'ouverture
    escalier: { type: "number", default: 3.5 }, // demi-largeur de l'escalier
  },

  init() {
    const { largeur, hauteur, escalier } = this.data;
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

    // ---------- 5. Fond de l'ouverture + néons violets ----------
    ajouter({
      mixin: "fond-portail",
      geometry: `primitive: box; width: ${f(largeur + 0.2)}; height: ${f(hauteur)}; depth: 0.1`,
      position: `0 ${f(hauteur / 2)} -0.3`,
    });

    for (let i = 0; i < 5; i++) {
      const px = (i - 2) * (largeur / 5);
      const L = rand(hauteur - 0.5, hauteur - 0.2); // les néons suivent la hauteur de la porte
      const py = 0.1 + L / 2;
      const barre = (mixin, largeurBarre) =>
        ajouter({
          mixin,
          geometry: `primitive: box; width: ${largeurBarre}; height: ${f(L)}; depth: ${largeurBarre}`,
          position: `${f(px)} ${f(py)} -0.05`,
        });
      barre("neon", 0.06); // le tube lumineux
      barre("halo-neon", 0.2); // lueur proche
      barre("halo-neon2", 0.42); // lueur large
    }

    // Vraie lumière violette qui éclaire les pierres et l'escalier
    ajouter({
      light: "type: point; color: #B58CFF; intensity: 6; distance: 16; decay: 2",
      position: `0 ${f(hauteur * 0.55)} 1.6`,
    });

    // ---------- 6. L'escalier : des rangées de dalles de largeurs différentes ----------
    [0.56, 0.38, 0.22, 0.1].forEach((haut, k) => {
      const z = 1.2 + k * 0.8;
      let sx = -escalier - rand(0, 0.5);
      const fin = escalier + rand(0, 0.5);
      while (sx < fin) {
        const w = rand(1.1, 1.9), d = rand(0.75, 0.95), h = haut + rand(-0.04, 0.04);
        pierre(sx + w / 2, h / 2, z + rand(-0.05, 0.05), w, h, d, rand(-2, 2));
        sx += w + rand(0.02, 0.1);
      }
    });

    // ---------- 7. Deux petits losanges néon flottants, à gauche (animation du cours : dir alternate) ----------
    for (let i = 0; i < 2; i++) {
      const lx = -rand(2.8, 3.8);
      const ly = rand(1.8, 3.2);
      const lz = rand(0.2, 1);
      const losange = ajouter({
        mixin: "losange",
        geometry: "primitive: box; width: 0.3; height: 0.3; depth: 0.03",
        position: `${f(lx)} ${f(ly)} ${f(lz)}`,
        rotation: `0 ${f(rand(-20, 20))} 45`,
        animation:
          `property: position; from: ${f(lx)} ${f(ly)} ${f(lz)}; to: ${f(lx)} ${f(ly + 0.35)} ${f(lz)}; ` +
          `dir: alternate; loop: true; dur: ${Math.round(rand(2500, 4500))}; easing: easeInOutSine`,
      });
      ajouter(
        { mixin: "halo-neon", geometry: "primitive: box; width: 0.5; height: 0.5; depth: 0.05" },
        losange
      );
    }

    // ---------- 8. Le piédestal : un socle de pierre sous le cristal important ----------
    // À droite du pilier. Le cristal est plus grand que les petits losanges, il tourne sur lui-même
    // (animation rotation, linear) et monte/descend doucement (dir: alternate).
    const socle = ajouter({ position: `${f(largeur / 2 + 1.75)} 0 0.3` });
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
        geometry: "primitive: cone; radiusBottom: 0.35; radiusTop: 0.05; height: 1.1; openEnded: true",
        position: "0 1.9 0",
      },
      socle
    ); // faisceau de lumière qui monte vers le cristal

    const cristal = ajouter(
      {
        mixin: "losange",
        geometry: "primitive: octahedron; radius: 0.38",
        scale: "0.8 1.5 0.8",
        position: "0 2.4 0",
        animation__tour: "property: rotation; from: 0 0 0; to: 0 360 0; loop: true; dur: 9000; easing: linear",
        animation__vol:
          "property: position; from: 0 2.3 0; to: 0 2.55 0; dir: alternate; loop: true; dur: 2600; easing: easeInOutSine",
      },
      socle
    );
    ajouter({ mixin: "halo-neon", geometry: "primitive: octahedron; radius: 0.6" }, cristal);
    ajouter({ light: "type: point; color: #C79BFF; intensity: 3; distance: 8; decay: 2", position: "0 2.4 0" }, socle);

    // Petite étincelle cyan près de la porte
    const etincelle = ajouter({
      geometry: "primitive: sphere; radius: 0.06; segmentsWidth: 8; segmentsHeight: 6",
      material: "shader: flat; color: #6FE8FF",
      position: `${f(largeur / 2 + 0.5)} 0.9 1.0`,
    });
    ajouter(
      {
        mixin: "halo-neon",
        geometry: "primitive: sphere; radius: 0.2; segmentsWidth: 8; segmentsHeight: 6",
        material: "shader: flat; color: #6FE8FF; transparent: true; opacity: 0.25; blending: additive; depthWrite: false; fog: false",
      },
      etincelle
    );
  },
});