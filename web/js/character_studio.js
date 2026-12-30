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

const TAG_COLORS = {
  None: "#52525b",
  Face: "#6366f1",
  Hairstyle: "#ec4899",
  "Hair color": "#f59e0b",
  "Eye color": "#10b981",
  "Skin tone": "#f97316",
  "Nose & lips": "#ef4444",
  Expression: "#06b6d4",
  Makeup: "#a855f7",
  Custom: "#8b5cf6",
};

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
  if (document.getElementById("cs-studio-styles")) return;
  const style = document.createElement("style");
  style.id = "cs-studio-styles";
  style.textContent = `
    .cs-panel {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 12px;
      background: linear-gradient(180deg, #141419 0%, #0d0d11 100%);
      border-radius: 10px;
      border: 1px solid #27272a;
      font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 11px;
      color: #e4e4e7;
    }
    .cs-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #27272a;
      padding-bottom: 6px;
    }
    .cs-title {
      font-weight: 800;
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #e0e7ff;
    }
    .cs-badge {
      font-size: 9.5px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(99, 102, 241, 0.2);
      border: 1px solid rgba(129, 140, 248, 0.4);
      color: #c7d2fe;
    }
    .cs-face-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .cs-face-card {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 6px;
      border-radius: 8px;
      background: #18181f;
      border: 1px solid #2f2f39;
      transition: border-color 0.2s ease, transform 0.15s ease;
    }
    .cs-face-card:hover {
      border-color: #6366f1;
    }
    .cs-face-thumb {
      width: 100%;
      aspect-ratio: 1 / 1;
      border-radius: 6px;
      background: radial-gradient(circle at 50% 40%, #262633, #111116);
      border: 1px dashed #3f3f46;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      cursor: pointer;
      color: #71717a;
      font-size: 9px;
      text-align: center;
      padding: 3px;
      box-sizing: border-box;
    }
    .cs-face-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 5px;
    }
    .cs-card-actions {
      position: absolute;
      top: 9px;
      right: 9px;
      display: flex;
      gap: 3px;
      z-index: 2;
    }
    .cs-card-act {
      width: 18px;
      height: 18px;
      border-radius: 4px;
      border: 1px solid rgba(255,255,255,0.2);
      background: rgba(9,9,11,0.82);
      color: #e4e4e7;
      font-size: 10px;
      line-height: 1;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }
    .cs-card-act:hover {
      background: #4f46e5;
      color: #fff;
    }
    .cs-tag-select {
      width: 100%;
      padding: 4px 3px;
      border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.18);
      color: #fff;
      font-size: 9.5px;
      font-weight: 700;
      cursor: pointer;
      text-align: center;
      outline: none;
    }
    .cs-custom-tag-input {
      width: 100%;
      padding: 3px 5px;
      border-radius: 4px;
      border: 1px solid #6366f1;
      background: #09090b;
      color: #f4f4f5;
      font-size: 9.5px;
      box-sizing: border-box;
      outline: none;
    }
    .cs-tag-pill {
      width: 100%;
      padding: 4px 4px;
      border-radius: 5px;
      border: 1px solid transparent;
      color: #fff;
      font-size: 9.5px;
      font-weight: 700;
      cursor: pointer;
      text-align: center;
      transition: filter 0.15s ease;
    }
    .cs-tag-pill:hover {
      filter: brightness(1.15);
    }
    .cs-slider-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 7px 9px;
      border-radius: 7px;
      background: #18181f;
      border: 1px solid #27272a;
    }
    .cs-slider-row input[type="range"] {
      width: 100%;
      accent-color: #6366f1;
      cursor: pointer;
    }
    .cs-morph {
      transition: d 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                  transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                  fill 0.25s ease,
                  stroke 0.25s ease;
    }
    .cs-region-hit {
      cursor: pointer;
      transition: fill-opacity 0.2s ease, stroke 0.2s ease;
    }
    .cs-region-hit:hover {
      fill-opacity: 0.32 !important;
      stroke: #e0e7ff !important;
    }
    .cs-legend-btn {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 5px 8px;
      border-radius: 6px;
      border: 1px solid #3f3f46;
      background: #1f1f27;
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

    // ==================== 01. FACE BUILDER ====================
    if (nodeData.name === "CharacterStudioFaceBuilder") {
      const onNodeCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const res = onNodeCreated?.apply(this, arguments);
        const previews = {};

        const panel = document.createElement("div");
        panel.className = "cs-panel";

        const header = document.createElement("div");
        header.className = "cs-header";
        header.innerHTML = `<span class="cs-title">01. Face Builder</span>`;
        const simBadge = document.createElement("span");
        simBadge.className = "cs-badge";
        header.appendChild(simBadge);

        const grid = document.createElement("div");
        grid.className = "cs-face-grid";

        const sliderRow = document.createElement("div");
        sliderRow.className = "cs-slider-row";
        const sliderLabel = document.createElement("div");
        sliderLabel.style.cssText = "display:flex;justify-content:space-between;font-size:10px;color:#a1a1aa;";
        const simInput = document.createElement("input");
        simInput.type = "range";
        simInput.min = "10";
        simInput.max = "100";
        simInput.step = "5";
        sliderRow.append(sliderLabel, simInput);

        const controlsRow = document.createElement("div");
        controlsRow.style.cssText = "display:flex;gap:8px;align-items:stretch;";

        const arBox = document.createElement("div");
        arBox.className = "cs-slider-row";
        arBox.style.flex = "1.4";
        const arLabel = document.createElement("div");
        arLabel.style.cssText = "font-size:10px;color:#a1a1aa;";
        arLabel.textContent = "Aspect Ratio";
        const arPills = document.createElement("div");
        arPills.style.cssText = "display:flex;gap:3px;flex-wrap:wrap;";
        arBox.append(arLabel, arPills);

        const genBox = document.createElement("div");
        genBox.className = "cs-slider-row";
        genBox.style.flex = "1";
        const genLabel = document.createElement("div");
        genLabel.style.cssText = "display:flex;justify-content:space-between;font-size:10px;color:#a1a1aa;";
        const genSelect = document.createElement("div");
        genSelect.style.cssText = "display:flex;gap:3px;align-items:center;";
        genBox.append(genLabel, genSelect);

        controlsRow.append(arBox, genBox);

        const ASPECT_KEYS = [
          { short: "3:4", value: "3:4 Portrait (896x1152)" },
          { short: "1:1", value: "1:1 Square (1024x1024)" },
          { short: "4:5", value: "4:5 Social (896x1120)" },
          { short: "9:16", value: "9:16 Vertical (768x1344)" },
          { short: "16:9", value: "16:9 Landscape (1344x768)" },
        ];

        const hint = document.createElement("div");
        hint.style.cssText = "font-size:9.5px;color:#71717a;text-align:center;";
        hint.textContent = "Click slot to upload/replace • Dropdown to tag trait • Custom supports free text";

        const readCustomTags = () => {
          const cw = findWidget(this, "ref_custom_tags_json");
          try {
            return cw && cw.value ? JSON.parse(cw.value) : {};
          } catch {
            return {};
          }
        };

        const writeCustomTag = (slot, text) => {
          const cw = findWidget(this, "ref_custom_tags_json");
          if (!cw) return;
          const map = readCustomTags();
          if (text.trim()) map[String(slot)] = text.trim();
          else delete map[String(slot)];
          cw.value = JSON.stringify(map);
          app.graph.setDirtyCanvas(true, true);
        };

        const uploadToSlot = async (file, i) => {
          if (!file) return;
          previews[i] = URL.createObjectURL(file);
          renderFaceUI();

          try {
            const fd = new FormData();
            fd.append("image", file, file.name);
            const resp = await api.fetchApi("/upload/image", { method: "POST", body: fd });
            if (resp.ok) {
              const data = await resp.json();
              const inp = this.inputs?.find((x) => x.name === `ref_image_${i}`);
              if (inp && inp.link != null) {
                const link = app.graph.links[inp.link];
                const srcNode = link ? app.graph.getNodeById(link.origin_id) : null;
                const imgW = srcNode ? findWidget(srcNode, "image") : null;
                if (imgW && data.name) {
                  imgW.value = data.name;
                  srcNode.setDirtyCanvas?.(true, true);
                }
              }
            }
          } catch (e) {
            console.warn("CharacterStudio upload preview failed:", e);
          }
        };

        const clearSlot = (i) => {
          delete previews[i];
          const w = findWidget(this, `ref${i}_tag`);
          if (w) w.value = "None";
          writeCustomTag(i, "");
          const inp = this.inputs?.find((x) => x.name === `ref_image_${i}`);
          if (inp && inp.link != null) {
            const link = app.graph.links[inp.link];
            const srcNode = link ? app.graph.getNodeById(link.origin_id) : null;
            const imgW = srcNode ? findWidget(srcNode, "image") : null;
            if (imgW) {
              imgW.value = "";
              srcNode.setDirtyCanvas?.(true, true);
            }
          }
          renderFaceUI();
        };

        const renderFaceUI = () => {
          const simW = findWidget(this, "similarity");
          const simVal = simW ? simW.value : 85;
          simBadge.textContent = `${simVal}% Match`;
          sliderInputSync(simVal);

          const arW = findWidget(this, "aspect_ratio");
          const arVal = arW ? arW.value : ASPECT_KEYS[0].value;
          arPills.innerHTML = "";
          ASPECT_KEYS.forEach(({ short, value }) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = `cs-view-tab${arVal === value ? " active" : ""}`;
            b.style.padding = "3px 4px";
            b.style.fontSize = "9px";
            b.textContent = short;
            b.onclick = () => {
              if (arW) arW.value = value;
              renderFaceUI();
              app.graph.setDirtyCanvas(true, true);
            };
            arPills.appendChild(b);
          });

          const genW = findWidget(this, "num_generations");
          const genVal = genW ? Number(genW.value) : 1;
          genLabel.innerHTML = `<span>Generations</span><strong style="color:#c7d2fe">${genVal}</strong>`;
          genSelect.innerHTML = "";
          [1, 2, 4, 8].forEach((n) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = `cs-view-tab${genVal === n ? " active" : ""}`;
            b.style.padding = "3px 4px";
            b.style.fontSize = "9px";
            b.textContent = String(n);
            b.onclick = () => {
              if (genW) genW.value = n;
              renderFaceUI();
              app.graph.setDirtyCanvas(true, true);
            };
            genSelect.appendChild(b);
          });

          const customMap = readCustomTags();

          grid.innerHTML = "";
          for (let i = 1; i <= 6; i++) {
            const w = findWidget(this, `ref${i}_tag`);
            const tag = w ? w.value : "None";
            const color = TAG_COLORS[tag] || "#6366f1";

            const card = document.createElement("div");
            card.className = "cs-face-card";

            const fileInput = document.createElement("input");
            fileInput.type = "file";
            fileInput.accept = "image/*";
            fileInput.style.display = "none";
            fileInput.onchange = () => uploadToSlot(fileInput.files?.[0], i);

            const thumb = document.createElement("div");
            thumb.className = "cs-face-thumb";
            if (previews[i]) {
              const img = document.createElement("img");
              img.src = previews[i];
              thumb.appendChild(img);
            } else {
              thumb.innerHTML = `<span style="font-size:16px;opacity:.5">+</span><span>REF ${i}</span>`;
            }
            thumb.onclick = () => fileInput.click();
            thumb.title = previews[i] ? "Click to replace image" : "Click to upload reference image";

            if (previews[i]) {
              const actions = document.createElement("div");
              actions.className = "cs-card-actions";
              const replaceBtn = document.createElement("button");
              replaceBtn.type = "button";
              replaceBtn.className = "cs-card-act";
              replaceBtn.title = "Replace image";
              replaceBtn.textContent = "↻";
              replaceBtn.onclick = (e) => {
                e.stopPropagation();
                fileInput.click();
              };
              const clearBtn = document.createElement("button");
              clearBtn.type = "button";
              clearBtn.className = "cs-card-act";
              clearBtn.title = "Remove image & tag";
              clearBtn.textContent = "×";
              clearBtn.onclick = (e) => {
                e.stopPropagation();
                clearSlot(i);
              };
              actions.append(replaceBtn, clearBtn);
              card.appendChild(actions);
            }

            const select = document.createElement("select");
            select.className = "cs-tag-select";
            select.style.background = tag === "None" ? "#27272a" : color;
            ATTRIBUTE_TAGS.forEach((t) => {
              const opt = document.createElement("option");
              opt.value = t;
              opt.textContent = t;
              opt.style.background = "#18181b";
              opt.style.color = "#f4f4f5";
              if (t === tag) opt.selected = true;
              select.appendChild(opt);
            });
            select.onchange = () => {
              if (!w) return;
              w.value = select.value;
              renderFaceUI();
              app.graph.setDirtyCanvas(true, true);
            };

            card.append(thumb, fileInput, select);

            if (tag === "Custom") {
              const customIn = document.createElement("input");
              customIn.type = "text";
              customIn.className = "cs-custom-tag-input";
              customIn.placeholder = "e.g. nose shape";
              customIn.value = customMap[String(i)] || "";
              customIn.oninput = () => writeCustomTag(i, customIn.value);
              card.appendChild(customIn);
            }

            grid.appendChild(card);
          }
        };

        const sliderInputSync = (val) => {
          simInput.value = String(val);
          sliderLabel.innerHTML = `<span>Reference Similarity</span><strong style="color:#c7d2fe">${val}%</strong>`;
        };

        simInput.oninput = () => {
          const val = Number(simInput.value);
          const simW = findWidget(this, "similarity");
          if (simW) simW.value = val;
          simBadge.textContent = `${val}% Match`;
          sliderLabel.innerHTML = `<span>Reference Similarity</span><strong style="color:#c7d2fe">${val}%</strong>`;
          app.graph.setDirtyCanvas(true, true);
        };

        panel.append(header, grid, sliderRow, controlsRow, hint);
        renderFaceUI();
        this.addDOMWidget("face_ref_panel", "div", panel, { serialize: false });
        this.size[0] = Math.max(this.size[0], 370);
        return res;
      };
    }

    // ==================== 02. BODY BUILDER (Pure Animated Mannequin) ====================
    if (nodeData.name === "CharacterStudioBodyBuilder") {
      const onNodeCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const res = onNodeCreated?.apply(this, arguments);

        let activeRegion = "hips";
        let viewMode = "front";

        const container = document.createElement("div");
        container.className = "cs-panel";

        const header = document.createElement("div");
        header.className = "cs-header";
        header.innerHTML = `<span class="cs-title">02. Body Builder</span>`;
        const heightBadge = document.createElement("span");
        heightBadge.className = "cs-badge";
        header.appendChild(heightBadge);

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
        topBar.append(frontTab, sideTab);

        const bodyRow = document.createElement("div");
        bodyRow.style.cssText = "display:flex;gap:10px;align-items:center;";

        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 128 232");
        svg.style.cssText =
          "width:124px;height:224px;flex-shrink:0;background:radial-gradient(circle at 50% 45%, rgba(99,102,241,0.18), rgba(9,9,11,0.95));border-radius:8px;border:1px solid #27272a;";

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
        s1.setAttribute("stop-opacity", "0.82");
        const s2 = document.createElementNS(svgNS, "stop");
        s2.setAttribute("offset", "100%");
        s2.setAttribute("stop-color", "#312e81");
        s2.setAttribute("stop-opacity", "0.9");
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
          rect.innerHTML = `<title>Click to adjust ${region}</title>`;
          rect.addEventListener("click", () => cycleRegion(region));
          hitElements[region] = rect;
          figureGroup.appendChild(rect);
        });

        svg.appendChild(figureGroup);

        const legend = document.createElement("div");
        legend.style.cssText = "display:flex;flex-direction:column;gap:5px;flex:1;";

        const statusLine = document.createElement("div");
        statusLine.style.cssText =
          "font-size:10px;color:#a1a1aa;text-align:center;background:#18181f;padding:5px 6px;border-radius:6px;border:1px solid #27272a;";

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

        const syncWidgetCallback = (w, extraFn) => {
          if (!w) return;
          const prev = w.callback;
          w.callback = function (...args) {
            const r = prev?.apply(this, args);
            extraFn?.(args[0]);
            updateUI();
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
        container.append(header, topBar, bodyRow, statusLine);
        updateUI();

        this.addDOMWidget("body_silhouette_panel", "div", container, { serialize: false });
        this.size[0] = Math.max(this.size[0], 370);
        return res;
      };
    }

    // ==================== 03. GALLERY ====================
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
