import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const ATTRIBUTE_TAGS = [
  "None",
  "Face",
  "Hairstyle",
  "Hair color",
  "Eye color",
  "Skin tone",
  "Nose & lips",
  "Expression",
  "Makeup",
  "Custom",
];

const BODY_REGION_OPTIONS = {
  shoulders: ["narrow", "balanced", "broad", "athletic"],
  bust: ["small", "medium", "full", "very full"],
  waist: ["very slim", "slim", "defined", "average", "soft"],
  hips: ["narrow", "balanced", "wide", "curvy"],
  glutes: ["slim", "toned", "sculpted", "full"],
  legs: ["slender", "toned", "athletic", "curvy", "long & lean"],
};

function findWidget(node, name) {
  return node.widgets?.find((w) => w.name === name);
}

app.registerExtension({
  name: "CharacterStudio.UI",

  async beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name === "CharacterStudioFaceBuilder") {
      const onNodeCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const res = onNodeCreated?.apply(this, arguments);

        const panel = document.createElement("div");
        panel.style.cssText =
          "display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:8px;background:#18181b;border-radius:8px;border:1px solid #27272a;font-family:Inter,sans-serif;font-size:11px;color:#e4e4e7;";

        const renderSlots = () => {
          panel.innerHTML = "";
          for (let i = 1; i <= 6; i++) {
            const w = findWidget(this, `ref${i}_tag`);
            const tag = w ? w.value : "None";
            const slot = document.createElement("button");
            slot.type = "button";
            slot.style.cssText = `display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:8px 4px;border-radius:6px;cursor:pointer;border:1px solid ${
              tag === "None" ? "#3f3f46" : "#6366f1"
            };background:${tag === "None" ? "#27272a" : "#312e81"};color:#f4f4f5;font-size:10px;`;
            slot.innerHTML = `<span style="opacity:.65;font-weight:600">REF ${i}</span><span style="font-weight:700">${tag}</span>`;
            slot.title = "Click to cycle attribute tag";
            slot.onclick = () => {
              if (!w) return;
              const idx = ATTRIBUTE_TAGS.indexOf(w.value);
              w.value = ATTRIBUTE_TAGS[(idx + 1) % ATTRIBUTE_TAGS.length];
              renderSlots();
              app.graph.setDirtyCanvas(true, true);
            };
            panel.appendChild(slot);
          }
        };

        renderSlots();
        this.addDOMWidget("face_ref_panel", "div", panel, { serialize: false });
        this.size[0] = Math.max(this.size[0], 340);
        return res;
      };
    }

    if (nodeData.name === "CharacterStudioBodyBuilder") {
      const onNodeCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const res = onNodeCreated?.apply(this, arguments);

        const wrap = document.createElement("div");
        wrap.style.cssText =
          "display:flex;gap:10px;align-items:center;padding:8px;background:#18181b;border-radius:8px;border:1px solid #27272a;font-family:Inter,sans-serif;font-size:11px;color:#e4e4e7;";

        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 120 220");
        svg.style.cssText = "width:104px;height:190px;flex-shrink:0;";

        const legend = document.createElement("div");
        legend.style.cssText = "display:flex;flex-direction:column;gap:4px;flex:1;";

        const shapes = [
          { region: "shoulders", tag: "rect", attrs: { x: 30, y: 38, width: 60, height: 18, rx: 9 } },
          { region: "bust", tag: "ellipse", attrs: { cx: 60, cy: 68, rx: 24, ry: 14 } },
          { region: "waist", tag: "rect", attrs: { x: 42, y: 84, width: 36, height: 22, rx: 8 } },
          { region: "hips", tag: "ellipse", attrs: { cx: 60, cy: 118, rx: 28, ry: 15 } },
          { region: "glutes", tag: "rect", attrs: { x: 38, y: 130, width: 44, height: 18, rx: 9 } },
          { region: "legs", tag: "rect", attrs: { x: 38, y: 152, width: 44, height: 56, rx: 12 } },
        ];

        const head = document.createElementNS(svgNS, "circle");
        head.setAttribute("cx", "60");
        head.setAttribute("cy", "20");
        head.setAttribute("r", "12");
        head.setAttribute("fill", "#3f3f46");
        svg.appendChild(head);

        const renderBody = () => {
          svg.querySelectorAll("[data-region]").forEach((el) => el.remove());
          legend.innerHTML = "";

          shapes.forEach(({ region, tag, attrs }) => {
            const w = findWidget(this, region);
            const val = w ? w.value : "";

            const el = document.createElementNS(svgNS, tag);
            el.setAttribute("data-region", region);
            Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
            el.setAttribute("fill", "#4f46e5");
            el.setAttribute("fill-opacity", "0.55");
            el.setAttribute("stroke", "#a5b4fc");
            el.setAttribute("stroke-width", "1.5");
            el.style.cursor = "pointer";

            const cycle = () => {
              if (!w) return;
              const opts = BODY_REGION_OPTIONS[region] || [];
              const idx = opts.indexOf(w.value);
              w.value = opts[(idx + 1) % opts.length];
              renderBody();
              app.graph.setDirtyCanvas(true, true);
            };
            el.addEventListener("click", cycle);
            svg.appendChild(el);

            const row = document.createElement("button");
            row.type = "button";
            row.style.cssText =
              "display:flex;justify-content:space-between;align-items:center;padding:4px 6px;border-radius:5px;border:1px solid #3f3f46;background:#27272a;color:#f4f4f5;cursor:pointer;font-size:10px;";
            row.innerHTML = `<span style="text-transform:capitalize;opacity:.75">${region}</span><span style="font-weight:700;color:#c7d2fe">${val}</span>`;
            row.onclick = cycle;
            legend.appendChild(row);
          });
        };

        renderBody();
        wrap.appendChild(svg);
        wrap.appendChild(legend);
        this.addDOMWidget("body_silhouette_panel", "div", wrap, { serialize: false });
        this.size[0] = Math.max(this.size[0], 340);
        return res;
      };
    }

    if (nodeData.name === "CharacterStudioGallery") {
      const onExecuted = nodeType.prototype.onExecuted;
      nodeType.prototype.onExecuted = function (message) {
        onExecuted?.apply(this, arguments);
        const imgs = message?.images || [];
        if (!imgs.length) return;

        let strip = this._csGalleryStrip;
        if (!strip) {
          strip = document.createElement("div");
          strip.style.cssText =
            "display:flex;gap:6px;overflow-x:auto;padding:6px;background:#18181b;border-radius:8px;border:1px solid #27272a;";
          this._csGalleryStrip = strip;
          this.addDOMWidget("gallery_strip", "div", strip, { serialize: false });
        }

        imgs.forEach((info) => {
          const url = api.apiURL(
            `/view?filename=${encodeURIComponent(info.filename)}&subfolder=${encodeURIComponent(
              info.subfolder || ""
            )}&type=${encodeURIComponent(info.type || "output")}`
          );
          const a = document.createElement("a");
          a.href = url;
          a.download = info.filename;
          a.title = `Download ${info.filename}`;
          const img = document.createElement("img");
          img.src = url;
          img.style.cssText = "width:64px;height:64px;object-fit:cover;border-radius:4px;border:1px solid #3f3f46;";
          a.appendChild(img);
          strip.prepend(a);
        });
      };
    }
  },
});
