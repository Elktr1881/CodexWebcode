const GRID_SIZE = 20;
const canvas = document.querySelector('#schematicCanvas');
const componentLayer = document.querySelector('#componentLayer');
const wireLayer = document.querySelector('#wireLayer');
const componentList = document.querySelector('#componentList');
const propertiesForm = document.querySelector('#propertiesForm');
const propertiesHint = document.querySelector('#propertiesHint');
const warningBox = document.querySelector('#warningBox');
const statusText = document.querySelector('#statusText');
const cursorText = document.querySelector('#cursorText');
const wireTool = document.querySelector('#wireTool');
const modePill = document.querySelector('#modePill');

const componentCatalog = [
  { type: 'resistor', name: 'Resistor', value: '1 kΩ', hint: 'Pembatas arus paling umum' },
  { type: 'capacitor', name: 'Capacitor', value: '100 nF', hint: 'Menyimpan muatan sementara' },
  { type: 'led', name: 'LED', value: 'Red', hint: 'Dioda pemancar cahaya' },
  { type: 'diode', name: 'Diode', value: '1N4148', hint: 'Arus satu arah' },
  { type: 'switch', name: 'Switch', value: 'SPST', hint: 'Saklar on/off' },
  { type: 'push-button', name: 'Push Button', value: 'NO', hint: 'Tombol tekan sementara' },
  { type: 'battery', name: 'Battery', value: '9 V', hint: 'Sumber tegangan' },
  { type: 'vcc', name: 'VCC', value: '+5 V', hint: 'Rail positif' },
  { type: 'gnd', name: 'GND', value: '0 V', hint: 'Ground referensi' },
  { type: 'npn', name: 'NPN Transistor', value: '2N2222', hint: 'Transistor BJT NPN' },
  { type: 'dc-motor', name: 'DC Motor', value: '6 V', hint: 'Motor arus DC' },
];

let components = [];
let wires = [];
let selected = null;
let draggedType = null;
let isWireMode = false;
let wireStart = null;
let history = [];
let idCounter = 1;

function snap(value) {
  return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

function canvasPoint(event) {
  const point = canvas.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  return point.matrixTransform(canvas.getScreenCTM().inverse());
}

function el(name, attrs = {}, children = []) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  children.forEach((child) => node.appendChild(child));
  return node;
}

function saveHistory() {
  history.push(JSON.stringify({ components, wires }));
  if (history.length > 30) history.shift();
}

function restore(snapshot) {
  const state = JSON.parse(snapshot);
  components = state.components;
  wires = state.wires;
  selected = null;
  render();
  setStatus('Aksi terakhir dibatalkan.');
}

function drawCatalogIcon(type) {
  const base = symbolFor({ type, label: '', value: '' }, true);
  return `<svg width="42" height="32" viewBox="0 0 120 72" aria-hidden="true">${base}</svg>`;
}

function renderLibrary(filter = '') {
  componentList.innerHTML = '';
  componentCatalog
    .filter((item) => item.name.toLowerCase().includes(filter.toLowerCase()))
    .forEach((item) => {
      const card = document.createElement('div');
      card.className = 'component-card';
      card.draggable = true;
      card.title = `${item.name}: ${item.hint}`;
      card.innerHTML = `
        <div class="component-icon">${drawCatalogIcon(item.type)}</div>
        <div><strong>${item.name}</strong><small>${item.hint}</small></div>
      `;
      card.addEventListener('dragstart', () => {
        draggedType = item.type;
        setStatus(`Letakkan ${item.name} di canvas. Komponen otomatis snap ke grid.`);
      });
      componentList.appendChild(card);
    });
}

function symbolFor(component, compact = false) {
  const type = component.type;
  const stroke = 'class="symbol-line"';
  const fill = 'class="symbol-fill"';
  const label = compact ? '' : `<text class="symbol-label" x="60" y="14">${component.label}</text><text class="symbol-value" x="60" y="68">${component.value}</text>`;
  const pins = compact ? '' : pinMarkup(component);

  const symbols = {
    resistor: `<path ${stroke} d="M10 40 H24 l6 -12 l10 24 l10 -24 l10 24 l10 -24 l10 24 l8 -12 h22"/>`,
    capacitor: `<path ${stroke} d="M10 40 H48 M48 22 V58 M72 22 V58 M72 40 H110"/>`,
    led: `<path ${stroke} d="M10 40 H42 M78 40 H110 M42 22 L78 40 L42 58 Z M82 18 l12 -12 M94 6 h-8 v8 M92 26 l12 -12 M104 14 h-8 v8"/>`,
    diode: `<path ${stroke} d="M10 40 H42 M78 40 H110 M42 22 L78 40 L42 58 Z M80 22 V58"/>`,
    switch: `<path ${stroke} d="M10 40 H42 M78 40 H110 M42 40 L76 24"/><circle ${fill} cx="42" cy="40" r="4"/><circle ${fill} cx="78" cy="40" r="4"/>`,
    'push-button': `<path ${stroke} d="M10 48 H42 M78 48 H110 M44 34 H76 M60 18 V34"/><circle ${fill} cx="42" cy="48" r="4"/><circle ${fill} cx="78" cy="48" r="4"/>`,
    battery: `<path ${stroke} d="M18 40 H42 M42 20 V60 M58 30 V50 M58 40 H86 M88 40 H110"/><text x="34" y="18" font-size="14" fill="#172033">+</text><text x="88" y="30" font-size="18" fill="#172033">−</text>`,
    vcc: `<path ${stroke} d="M60 16 V52 M36 16 H84 M44 28 H76"/><text class="symbol-label" x="60" y="68">${component.value || 'VCC'}</text>`,
    gnd: `<path ${stroke} d="M60 18 V38 M36 38 H84 M44 50 H76 M52 62 H68"/>`,
    npn: `<circle cx="60" cy="40" r="26" fill="none" stroke="#172033" stroke-width="3"/><path ${stroke} d="M36 40 H52 M52 20 V60 M52 30 L86 16 M52 50 L86 64 M78 58 l8 6 l-2 -10"/>`,
    'dc-motor': `<circle cx="60" cy="40" r="25" fill="none" stroke="#172033" stroke-width="3"/><path ${stroke} d="M10 40 H35 M85 40 H110"/><text x="60" y="47" text-anchor="middle" font-size="24" font-weight="800" fill="#172033">M</text>`,
  };
  return `${symbols[type] || symbols.resistor}${label}${pins}`;
}

function pinMarkup(component) {
  return pinsFor(component).map((pin) => `<circle class="pin" data-pin="${pin.name}" cx="${pin.x}" cy="${pin.y}" r="5"><title>${pin.title}</title></circle>`).join('');
}

function pinsFor(component) {
  if (component.type === 'vcc') return [{ name: 'out', title: 'Pin VCC', x: 60, y: 52 }];
  if (component.type === 'gnd') return [{ name: 'in', title: 'Pin GND', x: 60, y: 18 }];
  if (component.type === 'npn') return [
    { name: 'B', title: 'Base', x: 36, y: 40 },
    { name: 'C', title: 'Collector', x: 86, y: 16 },
    { name: 'E', title: 'Emitter', x: 86, y: 64 },
  ];
  return [
    { name: 'A', title: 'Pin A', x: 10, y: 40 },
    { name: 'B', title: 'Pin B', x: 110, y: 40 },
  ];
}

function absolutePin(ref) {
  const component = components.find((item) => item.id === ref.componentId);
  const pin = pinsFor(component).find((item) => item.name === ref.pinName);
  return { x: component.x + pin.x, y: component.y + pin.y };
}

function createComponent(type, x, y) {
  const template = componentCatalog.find((item) => item.type === type);
  saveHistory();
  const nextId = `C${idCounter++}`;
  components.push({
    id: nextId,
    type,
    label: template.name.split(' ').map((word) => word[0]).join('').slice(0, 3).toUpperCase() + nextId.replace('C', ''),
    value: template.value,
    x: snap(x - 60),
    y: snap(y - 36),
    rotation: 0,
  });
  render();
  setStatus(`${template.name} ditambahkan. Klik untuk mengubah properties.`);
}

function render() {
  componentLayer.innerHTML = '';
  wireLayer.innerHTML = '';

  wires.forEach((wire) => renderWire(wire));
  components.forEach((component) => renderComponent(component));
  renderProperties();
  updateWarnings();
}

function renderWire(wire) {
  const a = absolutePin(wire.from);
  const b = absolutePin(wire.to);
  const midX = snap((a.x + b.x) / 2);
  const path = `M${a.x} ${a.y} H${midX} V${b.y} H${b.x}`;
  const group = el('g', { 'data-id': wire.id });
  const visible = el('path', { d: path, class: `wire ${selected?.id === wire.id ? 'selected' : ''}` });
  const hit = el('path', { d: path, class: 'wire-hit' });
  hit.addEventListener('click', (event) => {
    event.stopPropagation();
    selected = { kind: 'wire', id: wire.id };
    render();
  });
  group.append(visible, hit);
  wireLayer.appendChild(group);
}

function renderComponent(component) {
  const group = el('g', {
    class: `component-node ${selected?.id === component.id ? 'selected' : ''}`,
    transform: `translate(${component.x} ${component.y}) rotate(${component.rotation} 60 40)`,
    'data-id': component.id,
  });
  group.innerHTML = `<rect class="component-shell" x="0" y="0" width="120" height="80" rx="14"/>${symbolFor(component)}`;
  group.addEventListener('click', (event) => {
    event.stopPropagation();
    selected = { kind: 'component', id: component.id };
    render();
    setStatus(`${component.label} dipilih. Ubah nilai di panel kanan.`);
  });
  group.addEventListener('pointerdown', startDragComponent);
  group.querySelectorAll('.pin').forEach((pin) => {
    pin.addEventListener('pointerdown', (event) => event.stopPropagation());
    pin.addEventListener('click', (event) => {
      event.stopPropagation();
      handlePinClick(component.id, pin.dataset.pin, pin);
    });
  });
  componentLayer.appendChild(group);
}

function startDragComponent(event) {
  if (event.target.classList.contains('pin')) return;
  const id = event.currentTarget.dataset.id;
  const component = components.find((item) => item.id === id);
  const start = canvasPoint(event);
  const origin = { x: component.x, y: component.y };
  saveHistory();
  event.currentTarget.setPointerCapture(event.pointerId);

  const move = (moveEvent) => {
    const point = canvasPoint(moveEvent);
    component.x = snap(origin.x + point.x - start.x);
    component.y = snap(origin.y + point.y - start.y);
    render();
  };
  const up = () => {
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    setStatus(`${component.label} digeser ke grid (${component.x}, ${component.y}).`);
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
}

function handlePinClick(componentId, pinName, pinElement) {
  if (!isWireMode) {
    isWireMode = true;
    wireTool.classList.add('active');
    updateMode();
  }
  const current = { componentId, pinName };
  if (!wireStart) {
    wireStart = current;
    pinElement.classList.add('start');
    setStatus(`Pin ${pinName} dipilih. Klik pin tujuan untuk membuat wire.`);
    return;
  }
  if (wireStart.componentId === componentId && wireStart.pinName === pinName) {
    wireStart = null;
    setStatus('Pemilihan pin dibatalkan.');
    render();
    return;
  }
  saveHistory();
  wires.push({ id: `W${Date.now()}`, from: wireStart, to: current, label: 'wire' });
  wireStart = null;
  render();
  setStatus('Wire dibuat dengan jalur ortogonal otomatis.');
}

function renderProperties() {
  if (!selected) {
    propertiesHint.textContent = 'Pilih komponen atau wire';
    propertiesForm.innerHTML = `<div class="empty-state"><div class="empty-icon">👆</div><h3>Belum ada pilihan</h3><p>Klik komponen di canvas untuk mengubah label, nilai, dan rotasi.</p></div>`;
    return;
  }
  if (selected.kind === 'wire') {
    propertiesHint.textContent = 'Wire terpilih';
    propertiesForm.innerHTML = `<div class="field"><label>Nama wire</label><input id="wireLabel" value="wire" /><small>Gunakan nama sederhana seperti VCC, GND, atau SIGNAL.</small></div><button type="button" class="tool-button danger-button" id="deleteSelected">Hapus wire</button>`;
    document.querySelector('#deleteSelected').addEventListener('click', deleteSelected);
    return;
  }
  const component = components.find((item) => item.id === selected.id);
  propertiesHint.textContent = `${component.label} · ${componentCatalog.find((item) => item.type === component.type).name}`;
  propertiesForm.innerHTML = `
    <div class="field"><label for="propLabel">Label</label><input id="propLabel" value="${component.label}" /><small>Contoh: R1, C1, LED1.</small></div>
    <div class="field"><label for="propValue">Nilai</label><input id="propValue" value="${component.value}" /><small>Contoh: 220 Ω, 10 µF, 5 V.</small></div>
    <div class="field"><label for="propRotation">Rotasi</label><select id="propRotation"><option>0</option><option>90</option><option>180</option><option>270</option></select><small>Rotasi dibuat sederhana agar simbol tetap rapi.</small></div>
    <div class="quick-actions"><button type="button" class="tool-button" id="duplicateSelected">Duplikat</button><button type="button" class="tool-button danger-button" id="deleteSelected">Hapus</button></div>
  `;
  document.querySelector('#propRotation').value = String(component.rotation);
  document.querySelector('#propLabel').addEventListener('change', (event) => updateSelected('label', event.target.value));
  document.querySelector('#propValue').addEventListener('change', (event) => updateSelected('value', event.target.value));
  document.querySelector('#propRotation').addEventListener('change', (event) => updateSelected('rotation', Number(event.target.value)));
  document.querySelector('#duplicateSelected').addEventListener('click', duplicateSelected);
  document.querySelector('#deleteSelected').addEventListener('click', deleteSelected);
}

function updateSelected(key, value) {
  const component = components.find((item) => item.id === selected.id);
  component[key] = value;
  render();
}

function duplicateSelected() {
  const component = components.find((item) => item.id === selected.id);
  saveHistory();
  const copy = { ...component, id: `C${idCounter++}`, label: `${component.label}_COPY`, x: component.x + 40, y: component.y + 40 };
  components.push(copy);
  selected = { kind: 'component', id: copy.id };
  render();
}

function deleteSelected() {
  saveHistory();
  if (selected.kind === 'wire') wires = wires.filter((wire) => wire.id !== selected.id);
  if (selected.kind === 'component') {
    components = components.filter((item) => item.id !== selected.id);
    wires = wires.filter((wire) => wire.from.componentId !== selected.id && wire.to.componentId !== selected.id);
  }
  selected = null;
  render();
  setStatus('Item terpilih dihapus.');
}

function updateWarnings() {
  const floatingPins = components.length * 2 - wires.length * 2;
  let message = 'Tidak ada warning. Skema terlihat rapi untuk gambar awal.';
  if (!components.length) message = 'Belum ada komponen. Tambahkan minimal satu komponen dari library.';
  else if (!wires.length) message = 'Belum ada wire. Klik Wire lalu hubungkan pin antar komponen.';
  else if (floatingPins > 2) message = 'Beberapa pin belum terhubung. Ini boleh untuk gambar konsep, tetapi cek kembali koneksi penting.';
  warningBox.querySelector('p').textContent = message;
}

function updateMode() {
  modePill.textContent = isWireMode ? 'Mode: Wire — klik dua pin' : 'Mode: Pilih & Geser';
}

function setStatus(message) {
  statusText.textContent = message;
}

function exportSVG() {
  const clone = canvas.cloneNode(true);
  clone.querySelectorAll('.wire-hit').forEach((node) => node.remove());
  const data = new XMLSerializer().serializeToString(clone);
  download('skematik.svg', `<?xml version="1.0" encoding="UTF-8"?>\n${data}`, 'image/svg+xml');
}

function exportJSON() {
  download('skematik.json', JSON.stringify({ version: 1, components, wires }, null, 2), 'application/json');
}

function exportPNG() {
  const svg = new XMLSerializer().serializeToString(canvas);
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  image.onload = () => {
    const bitmap = document.createElement('canvas');
    bitmap.width = 1200;
    bitmap.height = 760;
    const context = bitmap.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, bitmap.width, bitmap.height);
    context.drawImage(image, 0, 0);
    URL.revokeObjectURL(url);
    bitmap.toBlob((blob) => downloadBlob('skematik.png', blob));
  };
  image.src = url;
}

function download(filename, content, type) {
  downloadBlob(filename, new Blob([content], { type }));
}

function downloadBlob(filename, blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

canvas.addEventListener('dragover', (event) => event.preventDefault());
canvas.addEventListener('drop', (event) => {
  event.preventDefault();
  if (!draggedType) return;
  const point = canvasPoint(event);
  createComponent(draggedType, point.x, point.y);
  draggedType = null;
});
canvas.addEventListener('click', () => {
  selected = null;
  render();
});
canvas.addEventListener('mousemove', (event) => {
  const point = canvasPoint(event);
  cursorText.textContent = `x:${snap(point.x)} y:${snap(point.y)} · Grid: 20px`;
});

wireTool.addEventListener('click', () => {
  isWireMode = !isWireMode;
  wireStart = null;
  wireTool.classList.toggle('active', isWireMode);
  updateMode();
  setStatus(isWireMode ? 'Mode wire aktif. Klik pin pertama lalu pin tujuan.' : 'Mode pilih aktif. Geser komponen di canvas.');
});

document.querySelector('#componentSearch').addEventListener('input', (event) => renderLibrary(event.target.value));
document.querySelector('#undoBtn').addEventListener('click', () => history.length ? restore(history.pop()) : setStatus('Belum ada aksi untuk di-undo.'));
document.querySelector('#newProject').addEventListener('click', () => {
  saveHistory();
  components = [];
  wires = [];
  selected = null;
  render();
  setStatus('Project baru dibuat.');
});
document.querySelector('#fitView').addEventListener('click', () => document.querySelector('#canvasWrap').scrollTo({ left: 0, top: 0, behavior: 'smooth' }));
document.querySelectorAll('[data-export]').forEach((button) => {
  button.addEventListener('click', () => {
    const type = button.dataset.export;
    if (type === 'svg') exportSVG();
    if (type === 'json') exportJSON();
    if (type === 'png') exportPNG();
    if (type === 'pdf') window.print();
    setStatus(`Export ${type.toUpperCase()} diproses.`);
  });
});

renderLibrary();
render();
