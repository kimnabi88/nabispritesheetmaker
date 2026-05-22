const canvas = document.querySelector("#canvas");
const ctx = canvas.getContext("2d");
const stage = document.querySelector("#stage");
const emptyState = document.querySelector("#emptyState");
const stats = document.querySelector("#stats");
const spriteList = document.querySelector("#spriteList");
const spriteCount = document.querySelector("#spriteCount");
const canvasTitle = document.querySelector("#canvasTitle");
const canvasMeta = document.querySelector("#canvasMeta");

const state = {
  mode: "slice",
  source: null,
  slices: [],
  sprites: [],
  draggingSlice: null,
  dragIndex: null,
  packRects: [],
};

const controls = {
  sourceInput: document.querySelector("#sourceInput"),
  spritesInput: document.querySelector("#spritesInput"),
  sourceDrop: document.querySelector("#sourceDrop"),
  spritesDrop: document.querySelector("#spritesDrop"),
  sliceRows: document.querySelector("#sliceRows"),
  sliceCols: document.querySelector("#sliceCols"),
  packRows: document.querySelector("#packRows"),
  packCols: document.querySelector("#packCols"),
  padding: document.querySelector("#padding"),
  packMode: document.querySelector("#packMode"),
  backgroundColor: document.querySelector("#backgroundColor"),
  zoom: document.querySelector("#zoom"),
};

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function readNumber(input, fallback) {
  const value = Number.parseInt(input.value, 10);
  return Number.isFinite(value) ? value : fallback;
}

function fileToImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ image, url });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`이미지를 읽을 수 없습니다: ${file.name}`));
    };
    image.src = url;
  });
}

function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll(".mode-tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.mode === mode);
  });
  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.classList.toggle("hidden", panel.dataset.panel !== mode);
  });
  canvasTitle.textContent = mode === "slice" ? "Slice Workspace" : "Pack Workspace";
  render();
}

function setCanvasSize(width, height) {
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
}

function getCanvasPointer(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

async function loadSource(files) {
  const file = files?.[0];
  if (!file) return;
  const { image, url } = await fileToImage(file);
  if (state.source?.url) URL.revokeObjectURL(state.source.url);
  state.source = { image, url, name: file.name, width: image.naturalWidth, height: image.naturalHeight };
  state.slices = [];
  setMode("slice");
}

async function loadSprites(files) {
  const imageFiles = [...files].filter((file) => file.type.startsWith("image/"));
  const loaded = await Promise.all(
    imageFiles.map(async (file) => {
      const { image, url } = await fileToImage(file);
      return {
        id: makeId(),
        name: file.name,
        image,
        url,
        width: image.naturalWidth,
        height: image.naturalHeight,
      };
    }),
  );
  state.sprites.push(...loaded);
  setMode("pack");
}

function makeGridSlices() {
  if (!state.source) return;
  const rows = clamp(readNumber(controls.sliceRows, 1), 1, 128);
  const cols = clamp(readNumber(controls.sliceCols, 1), 1, 128);
  const cellWidth = state.source.width / cols;
  const cellHeight = state.source.height / rows;
  state.slices = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      state.slices.push({
        id: makeId(),
        name: `slice-${row + 1}-${col + 1}`,
        x: Math.round(col * cellWidth),
        y: Math.round(row * cellHeight),
        width: Math.round((col + 1) * cellWidth) - Math.round(col * cellWidth),
        height: Math.round((row + 1) * cellHeight) - Math.round(row * cellHeight),
      });
    }
  }
  render();
}

function normalizeRect(start, end) {
  const x = clamp(Math.min(start.x, end.x), 0, canvas.width);
  const y = clamp(Math.min(start.y, end.y), 0, canvas.height);
  const width = clamp(Math.abs(end.x - start.x), 0, canvas.width - x);
  const height = clamp(Math.abs(end.y - start.y), 0, canvas.height - y);
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  };
}

function extractSlices() {
  if (!state.source || state.slices.length === 0) return;
  const extracted = state.slices
    .filter((slice) => slice.width > 0 && slice.height > 0)
    .map((slice, index) => {
      const output = document.createElement("canvas");
      output.width = slice.width;
      output.height = slice.height;
      output
        .getContext("2d")
        .drawImage(
          state.source.image,
          slice.x,
          slice.y,
          slice.width,
          slice.height,
          0,
          0,
          slice.width,
          slice.height,
        );
      return {
        id: makeId(),
        name: `${slice.name || `slice-${index + 1}`}.png`,
        image: output,
        url: output.toDataURL("image/png"),
        width: output.width,
        height: output.height,
      };
    });
  state.sprites.push(...extracted);
  setMode("pack");
}

function calculateLayout() {
  const padding = clamp(readNumber(controls.padding, 0), 0, 256);
  const count = state.sprites.length;
  if (count === 0) return { width: 960, height: 640, rects: [] };

  let cols = clamp(readNumber(controls.packCols, 1), 1, 128);
  let rows = clamp(readNumber(controls.packRows, 1), 1, 128);
  const mode = controls.packMode.value;

  if (mode === "horizontal") {
    cols = count;
    rows = 1;
  } else if (mode === "vertical") {
    cols = 1;
    rows = count;
  } else if (mode === "best") {
    cols = Math.ceil(Math.sqrt(count));
    rows = Math.ceil(count / cols);
  }

  const cellWidth = Math.max(...state.sprites.map((sprite) => sprite.width));
  const cellHeight = Math.max(...state.sprites.map((sprite) => sprite.height));
  const width = cols * cellWidth + Math.max(0, cols - 1) * padding;
  const height = rows * cellHeight + Math.max(0, rows - 1) * padding;
  const rects = state.sprites.map((sprite, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      id: sprite.id,
      name: sprite.name,
      x: col * (cellWidth + padding),
      y: row * (cellHeight + padding),
      width: sprite.width,
      height: sprite.height,
      cellWidth,
      cellHeight,
    };
  });

  return { width, height, rects };
}

function drawSliceMode() {
  if (!state.source) {
    setCanvasSize(960, 640);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }
  setCanvasSize(state.source.width, state.source.height);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(state.source.image, 0, 0);
  drawSliceRects();
  canvasMeta.textContent = `${state.source.name} · ${state.source.width}x${state.source.height} · slices ${state.slices.length}`;
}

function drawSliceRects() {
  const rects = state.draggingSlice ? [...state.slices, state.draggingSlice.rect] : state.slices;
  rects.forEach((slice, index) => {
    if (slice.width < 1 || slice.height < 1) return;
    ctx.save();
    ctx.fillStyle = "rgba(15, 118, 110, 0.16)";
    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = Math.max(1, canvas.width / 900);
    ctx.fillRect(slice.x, slice.y, slice.width, slice.height);
    ctx.strokeRect(slice.x + 0.5, slice.y + 0.5, slice.width, slice.height);
    ctx.fillStyle = "#0f766e";
    ctx.font = `${Math.max(12, canvas.width / 80)}px sans-serif`;
    ctx.fillText(String(index + 1), slice.x + 6, slice.y + 18);
    ctx.restore();
  });
}

function drawPackMode() {
  const layout = calculateLayout();
  state.packRects = layout.rects;
  setCanvasSize(layout.width, layout.height);
  ctx.fillStyle = controls.backgroundColor.value;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  state.sprites.forEach((sprite, index) => {
    const rect = layout.rects[index];
    ctx.drawImage(sprite.image, rect.x, rect.y, sprite.width, sprite.height);
  });
  canvasMeta.textContent =
    state.sprites.length > 0
      ? `${canvas.width}x${canvas.height} · sprites ${state.sprites.length}`
      : "조각 이미지를 업로드하거나 슬라이스를 추가하세요.";
}

function applyZoom() {
  const zoom = controls.zoom.value;
  if (zoom === "fit") {
    const maxWidth = Math.max(240, stage.clientWidth - 48);
    const maxHeight = Math.max(180, stage.clientHeight - 48);
    const scale = Math.min(maxWidth / canvas.width, maxHeight / canvas.height, 1);
    canvas.style.width = `${canvas.width * scale}px`;
    canvas.style.height = `${canvas.height * scale}px`;
    return;
  }
  const scale = Number.parseFloat(zoom);
  canvas.style.width = `${canvas.width * scale}px`;
  canvas.style.height = `${canvas.height * scale}px`;
}

function renderSpriteList() {
  spriteList.innerHTML = "";
  state.sprites.forEach((sprite, index) => {
    const card = document.createElement("article");
    card.className = "sprite-card";
    card.draggable = true;
    card.dataset.index = String(index);
    card.innerHTML = `
      <div class="sprite-thumb"><img src="${sprite.url}" alt=""></div>
      <small title="${sprite.name}">${sprite.name}</small>
      <small>${sprite.width}x${sprite.height}</small>
    `;
    card.addEventListener("dragstart", () => {
      state.dragIndex = index;
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => {
      state.dragIndex = null;
      card.classList.remove("dragging");
    });
    card.addEventListener("dragover", (event) => event.preventDefault());
    card.addEventListener("drop", () => {
      if (state.dragIndex === null || state.dragIndex === index) return;
      const [moved] = state.sprites.splice(state.dragIndex, 1);
      state.sprites.splice(index, 0, moved);
      render();
    });
    spriteList.append(card);
  });
  spriteCount.textContent = `${state.sprites.length}개`;
}

function render() {
  if (state.mode === "slice") {
    drawSliceMode();
  } else {
    drawPackMode();
  }
  applyZoom();
  renderSpriteList();
  emptyState.hidden = Boolean(state.source || state.sprites.length);
  const layout = calculateLayout();
  stats.textContent =
    state.sprites.length > 0
      ? `예상 시트: ${layout.width}x${layout.height}px · ${state.sprites.length} sprites`
      : state.source
        ? `원본: ${state.source.width}x${state.source.height}px · ${state.slices.length} slices`
        : "이미지를 업로드하세요.";
}

function download(filename, href) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = href;
  link.click();
}

function safeFileName(name) {
  return name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, "-").trim() || "sprite";
}

function downloadSpritesIndividually() {
  if (state.sprites.length === 0) {
    extractSlices();
  }
  state.sprites.forEach((sprite, index) => {
    const output = document.createElement("canvas");
    output.width = sprite.width;
    output.height = sprite.height;
    output.getContext("2d").drawImage(sprite.image, 0, 0);
    window.setTimeout(() => {
      download(`${String(index + 1).padStart(2, "0")}-${safeFileName(sprite.name)}.png`, output.toDataURL("image/png"));
    }, index * 120);
  });
}

function downloadSpritePng() {
  if (state.sprites.length === 0) return;
  setMode("pack");
  download("sprite-sheet.png", canvas.toDataURL("image/png"));
}

function downloadCss() {
  if (state.sprites.length === 0) return;
  const { rects } = calculateLayout();
  const css = rects
    .map((rect) => {
      const className = rect.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-").toLowerCase();
      return `.sprite-${className} { background-position: -${rect.x}px -${rect.y}px; width: ${rect.width}px; height: ${rect.height}px; }`;
    })
    .join("\n");
  download("sprite-sheet.css", URL.createObjectURL(new Blob([css], { type: "text/css" })));
}

function downloadJson() {
  if (state.sprites.length === 0) return;
  const layout = calculateLayout();
  const payload = {
    image: "sprite-sheet.png",
    width: layout.width,
    height: layout.height,
    sprites: layout.rects.map((rect) => ({
      name: rect.name,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    })),
  };
  download("sprite-sheet.json", URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })));
}

function resetAll() {
  if (state.source?.url) URL.revokeObjectURL(state.source.url);
  state.sprites.forEach((sprite) => {
    if (sprite.url.startsWith("blob:")) URL.revokeObjectURL(sprite.url);
  });
  state.source = null;
  state.slices = [];
  state.sprites = [];
  state.packRects = [];
  render();
}

function bindDropZone(zone, handler) {
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    zone.classList.add("dragging");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("dragging"));
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    zone.classList.remove("dragging");
    handler(event.dataTransfer.files);
  });
}

document.querySelectorAll(".mode-tab").forEach((tab) => {
  tab.addEventListener("click", () => setMode(tab.dataset.mode));
});

controls.sourceInput.addEventListener("change", (event) => loadSource(event.target.files));
controls.spritesInput.addEventListener("change", (event) => loadSprites(event.target.files));
bindDropZone(controls.sourceDrop, loadSource);
bindDropZone(controls.spritesDrop, loadSprites);

document.querySelector("#makeGridBtn").addEventListener("click", makeGridSlices);
document.querySelector("#clearSlicesBtn").addEventListener("click", () => {
  state.slices = [];
  render();
});
document.querySelector("#extractBtn").addEventListener("click", extractSlices);
document.querySelector("#downloadSlicesBtn").addEventListener("click", downloadSpritesIndividually);
document.querySelector("#downloadPngBtn").addEventListener("click", downloadSpritePng);
document.querySelector("#downloadCssBtn").addEventListener("click", downloadCss);
document.querySelector("#downloadJsonBtn").addEventListener("click", downloadJson);
document.querySelector("#resetBtn").addEventListener("click", resetAll);

[
  controls.sliceRows,
  controls.sliceCols,
  controls.packRows,
  controls.packCols,
  controls.padding,
  controls.packMode,
  controls.backgroundColor,
  controls.zoom,
].forEach((control) => control.addEventListener("input", render));

canvas.addEventListener("pointerdown", (event) => {
  if (state.mode !== "slice" || !state.source) return;
  canvas.setPointerCapture(event.pointerId);
  const start = getCanvasPointer(event);
  state.draggingSlice = { start, rect: { x: start.x, y: start.y, width: 0, height: 0 } };
});

canvas.addEventListener("pointermove", (event) => {
  if (!state.draggingSlice) return;
  state.draggingSlice.rect = normalizeRect(state.draggingSlice.start, getCanvasPointer(event));
  render();
});

canvas.addEventListener("pointerup", (event) => {
  if (!state.draggingSlice) return;
  const rect = normalizeRect(state.draggingSlice.start, getCanvasPointer(event));
  state.draggingSlice = null;
  if (rect.width >= 2 && rect.height >= 2) {
    state.slices.push({ id: makeId(), name: `slice-${state.slices.length + 1}`, ...rect });
  }
  render();
});

window.addEventListener("resize", render);
render();
