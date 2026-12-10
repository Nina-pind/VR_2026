// src/main.js
import AFRAME from "aframe";
import "./style.css";

const THREE = AFRAME.THREE; // à utiliser dans vos composants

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
      const x = rand(-8, 8).toFixed(2);
      const y = rand(0.3, 5).toFixed(2);
      const z = rand(-20, 2).toFixed(2);
      grain.setAttribute(
        "position",
        `${x} ${y} ${z}`
      );
      grain.setAttribute("radius", rand(0.008, 0.025).toFixed(3));
      grain.setAttribute(
        "material",
        "shader: flat; color: #FFC9A0; transparent: true; opacity: 0.55; depthWrite: false"
      );

      const yDebut = (Number(y) - 0.12).toFixed(2);
      const yFin = (Number(y) + 0.12).toFixed(2);
      grain.setAttribute(
        "animation",
        `property: position; from: ${x} ${yDebut} ${z}; to: ${x} ${yFin} ${z}; ` +
          `dir: alternate; loop: true; dur: ${Math.round(rand(2500, 6500))}; ` +
          `easing: easeInOutSine; delay: ${Math.round(rand(0, 2000))}`
      );
      this.el.appendChild(grain);
    }
  },
});