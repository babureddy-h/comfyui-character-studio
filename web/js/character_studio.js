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

const BUILD_PRESET_MAP = {
  Slim: { shoulders: "narrow", bust: "small", waist: "very slim", hips: "narrow", glutes: "slim", legs: "slender" },
  "Athletic / Fit": { shoulders: "athletic", bust: "medium", waist: "defined", hips: "balanced", glutes: "toned", legs: "athletic" },
  "Fit Curvy": { shoulders: "balanced", bust: "medium", waist: "slim", hips: "curvy", glutes: "sculpted", legs: "toned" },
  "Curvy / Hourglass": { shoulders: "balanced", bust: "full", waist: "very slim", hips: "curvy", glutes: "full", legs: "curvy" },
  "Soft / Average": { shoulders: "balanced", bust: "medium", waist: "average", hips: "balanced", glutes: "toned", legs: "curvy" },
  Muscular: { shoulders: "broad", bust: "medium", waist: "defined", hips: "balanced", glutes: "sculpted", legs: "athletic" },
  Petite: { shoulders: "narrow", bust: "small", waist: "slim", hips: "balanced", glutes: "toned", legs: "slender" },
  "Tall & Slender": { shoulders: "balanced", bust: "small", waist: "very slim", hips: "narrow", glutes: "slim", legs: "long & lean" },
};

const PROPORTION_SCALES = {
  shoulders: { narrow: 22, balanced: 27, broad: 33, athletic: 31 },
  bust: { small: 17, medium: 22, full: 27, "very full": 31 },
  waist: { "very slim": 13, slim: 16, defined: 18, average: 22, soft: 26 },
  hips: { narrow: 21, balanced: 27, wide: 33, curvy: 35 },
  glutes: { slim: 0, toned: 3, sculpted: 6, full: 9 },
  legs: { slender: 8.5, toned: 10.5, athletic: 12, curvy: 13.5, "long & lean": 9.5 },
};

const HEIGHT_SCALES = {
  '5\'0" (152 cm)': 0.9,
  '5\'2" (157 cm)': 0.93,
  '5\'4" (163 cm)': 0.96,
  '5\'6" (168 cm)': 1.0,
  '5\'8" (173 cm)': 1.04,
  '5\'10" (178 cm)': 1.08,
  '6\'0" (183 cm)': 1.12,
};

function findWidget(node, name) {
  return node.widgets?.find((w) => w.name === name);
}

function buildMannequinPath(p) {
  const cx = 64;
  const sh = PROPORTION_SCALES.shoulders[p.shoulders] ?? 27;
  const bu = PROPORTION_SCALES.bust[p.bust] ?? 22;
  const wa = PROPORTION_SCALES.waist[p.waist] ?? 16;
  const hi = PROPORTION_SCALES.hips[p.hips] ?? 27;
  const gl = PROPORTION_SCALES.glutes[p.glutes] ?? 3;
  const lg = PROPORTION_SCALES.legs[p.legs] ?? 10.5;
  const hipHalf = hi + gl * 0.45;
  const ankle = Math.max(4.5, lg * 0.46);
  const thighGap = Math.max(2, 6 - (lg - 9) * 0.6);

  return [
    `M ${cx - 6} 40`,
    `L ${cx - sh} 47`,
    `C ${cx - sh - 3} 52, ${cx - bu - 2} 66, ${cx - bu} 74`,
    `C ${cx - bu + 2} 84, ${cx - wa} 94, ${cx - wa} 104`,
    `C ${cx - wa} 116, ${cx - hipHalf} 124, ${cx - hipHalf} 138`,
    `C ${cx - hipHalf} 152, ${cx - thighGap - lg * 1.45} 162, ${cx - thighGap - lg} 178`,
    `L ${cx - thighGap - ankle * 1.25} 214`,
    `C ${cx - thighGap - ankle * 1.2} 222, ${cx - thighGap - ankle * 0.15} 222, ${cx - thighGap} 214`,
    `L ${cx - thighGap * 0.65} 164`,
    `Q ${cx} 156, ${cx + thighGap * 0.65} 164`,
    `L ${cx + thighGap} 214`,
    `C ${cx + thighGap + ankle * 0.15} 222, ${cx + thighGap + ankle * 1.2} 222, ${cx + thighGap + ankle * 1.25} 214`,
    `L ${cx + thighGap + lg} 178`,
    `C ${cx + thighGap + lg * 1.45} 162, ${cx + hipHalf} 152, ${cx + hipHalf} 138`,
    `C ${cx + hipHalf} 124, ${cx + wa} 116, ${cx + wa} 104`,
    `C ${cx + wa} 94, ${cx + bu - 2} 84, ${cx + bu} 74`,
    `C ${cx + bu + 2} 66, ${cx + sh + 3} 52, ${cx + sh} 47`,
    `L ${cx + 6} 40`,
    "Z",
  ].join(" ");
}

function buildSideProfilePath(p) {
  const cx = 64;
  const bu = (PROPORTION_SCALES.bust[p.bust] ?? 22) * 0.52;
  const wa = (PROPORTION_SCALES.waist[p.waist] ?? 16) * 0.52;
  const gl = (PROPORTION_SCALES.glutes[p.glutes] ?? 3) * 1.35;
  const lg = (PROPORTION_SCALES.legs[p.legs] ?? 10.5) * 0.8;

  return [
    `M ${cx - 4} 40`,
    `C ${cx + 5} 44, ${cx + bu + 6} 62, ${cx + bu + 4} 75`,
    `C ${cx + bu} 86, ${cx + wa + 2} 96, ${cx + wa} 106`,
    `C ${cx + wa + 2} 120, ${cx + 12} 136, ${cx + lg + 2} 168`,
    `L ${cx + 7} 214`,
    `L ${cx - 6} 214`,
    `L ${cx - lg * 0.85} 168`,
    `C ${cx - 10 - gl} 146, ${cx - 12 - gl * 1.25} 124, ${cx - 8} 106`,
    `C ${cx - 6} 92, ${cx - 9} 72, ${cx - 10} 50`,
    `L ${cx - 4} 40`,
    "Z",
  ].join(" ");
}

function ensureStyles() {
  if (document.getElementById("cs-mannequin-styles")) return;
  const style = document.createElement("style");
  style.id = "cs-mannequin-styles";
  style.textContent = `
    .cs-morph {
      transition: d 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                  transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                  fill 0.25s ease,
                  fill-opacity 0.25s ease,
                  stroke 0.25s ease;
    }
    .cs-region-hit {
      cursor: pointer;
      transition: fill-opacity 0.2s ease, stroke 0.2s ease;
    }
    .cs-region-hit:hover {
      fill-opacity: 0.35 !important;
      stroke: #e0e7ff !important;
    }
    .cs-legend-btn {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 5px 8px;
      border-radius: 6px;
      border: 1px solid #3f3f46;
      background: #27272a;
      color: #f4f4f5;
      cursor: pointer;
      font-size: 10.5px;
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }
    .cs-legend-btn:hover {
      background: #312e81;
      border-color: #6366f1;
    }
    .cs-legend-btn.active {
      background: #312e81;
      border-color: #818cf8;
      box-shadow: 0 0 0 1px rgba(129, 140, 248, 0.35);
      transform: translateX(2px);
    }
    .cs-view-tab {
      flex: 1;
      padding: 4px 6px;
      border-radius: 5px;
      border: 1px solid #3f3f46;
      background: #18181b;
      color: #a1a1aa;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .cs-view-tab.active {
      background: #4f46e5;
      border-color: #818cf8;
      color: #fff;
    }
  `;
  document.head.appendChild(style);
}

app.registerExtension({
  name: "CharacterStudio.UI",

  async beforeRegisterNodeDef(nodeType, nodeData) {
    ensureStyles();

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
            };background:${tag === "None" ? "#27272a" : "#312e81"};color:#f4f4f5;font-size:10px;transition:all 0.2s ease;`;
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
        this.size[0] = Math.max(this.size[0], 350);
        return res;
      };
    }

    if (nodeData.name === "CharacterStudioBodyBuilder") {
      const onNodeCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const res = onNodeCreated?.apply(this, arguments);

        let activeRegion = "hips";
        let viewMode = "front"; // "front" | "side"
        let liveRender = false;
        let renderTimer = null;

        const scheduleLiveRender = () => {
          if (!liveRender) return;
          if (renderTimer) clearTimeout(renderTimer);
          renderTimer = setTimeout(() => {
            if (typeof app.queuePrompt === "function") {
              app.queuePrompt(0, 1);
            }
          }, 350);
        };

        const container = document.createElement("div");
        container.style.cssText =
          "display:flex;flex-direction:column;gap:8px;padding:10px;background:#121216;border-radius:10px;border:1px solid #27272a;font-family:Inter,sans-serif;font-size:11px;color:#e4e4e7;";

        const topBar = document.createElement("div");
        topBar.style.cssText = "display:flex;gap:6px;align-items:center;";
        const frontTab = document.createElement("button");
        frontTab.type = "button";
        frontTab.className = "cs-view-tab active";
        frontTab.textContent = "Front View";
        const sideTab = document.createElement("button");
        sideTab.type = "button";
        sideTab.className = "cs-view-tab";
        sideTab.textContent = "Side Profile";
        const liveBtn = document.createElement("button");
        liveBtn.type = "button";
        liveBtn.className = "cs-view-tab";
        liveBtn.textContent = "Live Render: OFF";
        liveBtn.title = "When ON, changing any body proportion queues a render automatically";
        const heightBadge = document.createElement("span");
        heightBadge.style.cssText = "font-size:10px;color:#a5b4fc;font-weight:700;padding:0 2px;";
        topBar.append(frontTab, sideTab, liveBtn, heightBadge);

        const bodyRow = document.createElement("div");
        bodyRow.style.cssText = "display:flex;gap:10px;align-items:center;";

        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 128 232");
        svg.style.cssText =
          "width:122px;height:220px;flex-shrink:0;background:radial-gradient(circle at 50% 45%, rgba(99,102,241,0.16), rgba(9,9,11,0.92));border-radius:8px;border:1px solid #27272a;";

        // Subtle grid guide lines
        const guideLine = document.createElementNS(svgNS, "line");
        guideLine.setAttribute("x1", "64");
        guideLine.setAttribute("y1", "8");
        guideLine.setAttribute("x2", "64");
        guideLine.setAttribute("y2", "224");
        guideLine.setAttribute("stroke", "#27272a");
        guideLine.setAttribute("stroke-dasharray", "3 3");
        svg.appendChild(guideLine);

        const figureGroup = document.createElementNS(svgNS, "g");
        figureGroup.classList.add("cs-morph");
        figureGroup.style.transformOrigin = "64px 220px";

        const head = document.createElementNS(svgNS, "circle");
        head.setAttribute("cx", "64");
        head.setAttribute("cy", "22");
        head.setAttribute("r", "12.5");
        head.setAttribute("fill", "#312e81");
        head.setAttribute("stroke", "#a5b4fc");
        head.setAttribute("stroke-width", "1.5");
        figureGroup.appendChild(head);

        const neck = document.createElementNS(svgNS, "rect");
        neck.setAttribute("x", "59");
        neck.setAttribute("y", "33");
        neck.setAttribute("width", "10");
        neck.setAttribute("height", "9");
        neck.setAttribute("rx", "3");
        neck.setAttribute("fill", "#312e81");
        figureGroup.appendChild(neck);

        const bodyPath = document.createElementNS(svgNS, "path");
        bodyPath.classList.add("cs-morph");
        bodyPath.setAttribute("fill", "url(#csMannequinGrad)");
        bodyPath.setAttribute("stroke", "#a5b4fc");
        bodyPath.setAttribute("stroke-width", "1.7");

        const defs = document.createElementNS(svgNS, "defs");
        const grad = document.createElementNS(svgNS, "linearGradient");
        grad.setAttribute("id", "csMannequinGrad");
        grad.setAttribute("x1", "0");
        grad.setAttribute("y1", "0");
        grad.setAttribute("x2", "0");
        grad.setAttribute("y2", "1");
        const s1 = document.createElementNS(svgNS, "stop");
        s1.setAttribute("offset", "0%");
        s1.setAttribute("stop-color", "#6366f1");
        s1.setAttribute("stop-opacity", "0.78");
        const s2 = document.createElementNS(svgNS, "stop");
        s2.setAttribute("offset", "100%");
        s2.setAttribute("stop-color", "#312e81");
        s2.setAttribute("stop-opacity", "0.88");
        grad.append(s1, s2);
        defs.appendChild(grad);
        svg.appendChild(defs);
        figureGroup.appendChild(bodyPath);

        const hitZones = [
          { region: "shoulders", y: 42, h: 18 },
          { region: "bust", y: 60, h: 26 },
          { region: "waist", y: 86, h: 28 },
          { region: "hips", y: 114, h: 24 },
          { region: "glutes", y: 138, h: 20 },
          { region: "legs", y: 158, h: 64 },
        ];

        const hitElements = {};
        hitZones.forEach(({ region, y, h }) => {
          const rect = document.createElementNS(svgNS, "rect");
          rect.setAttribute("x", "18");
          rect.setAttribute("y", String(y));
          rect.setAttribute("width", "92");
          rect.setAttribute("height", String(h));
          rect.setAttribute("rx", "6");
          rect.setAttribute("fill", "#818cf8");
          rect.setAttribute("fill-opacity", "0");
          rect.setAttribute("stroke", "transparent");
          rect.setAttribute("stroke-width", "1");
          rect.classList.add("cs-region-hit");
          rect.innerHTML = `<title>Click to cycle ${region}</title>`;
          rect.addEventListener("click", () => cycleRegion(region));
          hitElements[region] = rect;
          figureGroup.appendChild(rect);
        });

        svg.appendChild(figureGroup);

        const legend = document.createElement("div");
        legend.style.cssText = "display:flex;flex-direction:column;gap:5px;flex:1;";

        const statusLine = document.createElement("div");
        statusLine.style.cssText =
          "font-size:10px;color:#a1a1aa;text-align:center;background:#18181b;padding:4px 6px;border-radius:5px;border:1px solid #27272a;";

        const getProps = () => ({
          shoulders: findWidget(this, "shoulders")?.value || "balanced",
          bust: findWidget(this, "bust")?.value || "medium",
          waist: findWidget(this, "waist")?.value || "slim",
          hips: findWidget(this, "hips")?.value || "curvy",
          glutes: findWidget(this, "glutes")?.value || "sculpted",
          legs: findWidget(this, "legs")?.value || "toned",
        });

        const cycleRegion = (region) => {
          const w = findWidget(this, region);
          if (!w) return;
          activeRegion = region;
          const opts = BODY_REGION_OPTIONS[region] || [];
          const idx = opts.indexOf(w.value);
          w.value = opts[(idx + 1) % opts.length];
          const presetW = findWidget(this, "build_preset");
          if (presetW) presetW.value = "Custom";
          updateUI();
          app.graph.setDirtyCanvas(true, true);
          scheduleLiveRender();
        };

        const updateUI = () => {
          const props = getProps();
          const hVal = findWidget(this, "height")?.value || '5\'6" (168 cm)';
          const presetVal = findWidget(this, "build_preset")?.value || "Fit Curvy";
          const hScale = HEIGHT_SCALES[hVal] ?? 1.0;

          heightBadge.textContent = hVal.split(" ")[0];
          figureGroup.style.transform = `scaleY(${hScale})`;
          bodyPath.setAttribute(
            "d",
            viewMode === "side" ? buildSideProfilePath(props) : buildMannequinPath(props)
          );

          frontTab.classList.toggle("active", viewMode === "front");
          sideTab.classList.toggle("active", viewMode === "side");
          liveBtn.classList.toggle("active", liveRender);
          liveBtn.textContent = liveRender ? "Live Render: ON" : "Live Render: OFF";

          Object.entries(hitElements).forEach(([reg, el]) => {
            const isAct = reg === activeRegion;
            el.setAttribute("fill-opacity", isAct ? "0.22" : "0");
            el.setAttribute("stroke", isAct ? "#a5b4fc" : "transparent");
          });

          legend.innerHTML = "";
          Object.keys(BODY_REGION_OPTIONS).forEach((region) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `cs-legend-btn${region === activeRegion ? " active" : ""}`;
            btn.innerHTML = `<span style="text-transform:capitalize;opacity:.85">${region}</span><span style="font-weight:700;color:#c7d2fe">${props[region]}</span>`;
            btn.onclick = () => cycleRegion(region);
            legend.appendChild(btn);
          });

          statusLine.innerHTML = `Preset: <strong style="color:#c7d2fe">${presetVal}</strong> • Active: <strong style="color:#f4f4f5;text-transform:capitalize">${activeRegion}</strong>`;
        };

        frontTab.onclick = () => {
          viewMode = "front";
          updateUI();
        };
        sideTab.onclick = () => {
          viewMode = "side";
          updateUI();
        };
        liveBtn.onclick = () => {
          liveRender = !liveRender;
          updateUI();
          if (liveRender) scheduleLiveRender();
        };

        // Two-way sync when ComfyUI dropdown widgets change
        const syncWidgetCallback = (w, extraFn) => {
          if (!w) return;
          const prev = w.callback;
          w.callback = function (...args) {
            const r = prev?.apply(this, args);
            extraFn?.(args[0]);
            updateUI();
            scheduleLiveRender();
            return r;
          };
        };

        Object.keys(BODY_REGION_OPTIONS).forEach((region) => {
          syncWidgetCallback(findWidget(this, region), () => {
            activeRegion = region;
          });
        });
        syncWidgetCallback(findWidget(this, "height"));
        syncWidgetCallback(findWidget(this, "build_preset"), (val) => {
          const preset = BUILD_PRESET_MAP[val];
          if (!preset) return;
          Object.entries(preset).forEach(([k, v]) => {
            const rw = findWidget(this, k);
            if (rw) rw.value = v;
          });
        });

        bodyRow.append(svg, legend);
        container.append(topBar, bodyRow, statusLine);
        updateUI();

        this.addDOMWidget("body_silhouette_panel", "div", container, { serialize: false });
        this.size[0] = Math.max(this.size[0], 370);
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
