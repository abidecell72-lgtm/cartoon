import { ProjectStorage } from './storage.js';
import { CartoonStudio } from './studio.js';

const storage = new ProjectStorage();
const studio = new CartoonStudio(document.getElementById('stage-frame'));

const viewHub = document.getElementById('view-hub');
const viewEditor = document.getElementById('view-editor');
const elProjectList = document.getElementById('project-list');
const elSaveStatus = document.getElementById('save-status');
const elEmptyStageHint = document.getElementById('empty-stage-hint');

let autoSaveTimer = null;

function updateAuthUI() {
  document.getElementById('storage-mode-badge').textContent = storage.mode === 'firebase'
    ? 'Firebase Cloud • Personal'
    : 'Local Storage';
}

function markDirty() {
  elSaveStatus.textContent = 'Menyimpan...';
  elSaveStatus.classList.add('unsaved');
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(async () => {
    await storage.saveProject(studio.serializeProjectData());
    elSaveStatus.textContent = 'Tersimpan';
    elSaveStatus.classList.remove('unsaved');
  }, 600);
}

// ==========================================
// 1. PROJECT HUB NAVIGATION
// ==========================================
async function refreshProjectHub() {
  if (storage.mode === 'firebase' && !storage.user) {
    elProjectList.innerHTML = '<div class="empty-hub">Menyiapkan sesi penyimpanan cloud...</div>'; 
    return;
  }
  const projects = await storage.listProjects();
  elProjectList.innerHTML = '';

  if (!projects.length) {
    elProjectList.innerHTML =
      '<div class="empty-hub">Belum ada proyek. Ketik nama proyek di atas lalu klik <b>+ Buat Kosong</b>.</div>';
    return;
  }

  projects.forEach((proj) => {
    const card = document.createElement('div');
    card.className = 'project-card';

    const dateStr = new Date(proj.updatedAt).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

    const info = document.createElement('div');
    info.className = 'project-info';
    info.innerHTML = `
      <span class="project-name">${proj.name}</span>
      <span class="project-meta">${proj.shots?.length || 1} Shot • ${proj.entities?.length || 0} Objek • ${dateStr}</span>
    `;
    info.onclick = () => openProjectInEditor(proj.id);

    const btnDel = document.createElement('button');
    btnDel.className = 'btn-danger';
    btnDel.textContent = 'Hapus';
    btnDel.onclick = async (e) => {
      e.stopPropagation();
      await storage.deleteProject(proj.id);
      refreshProjectHub();
    };

    card.append(info, btnDel);
    elProjectList.appendChild(card);
  });
}

async function openProjectInEditor(projectId) {
  const data = await storage.getProject(projectId);
  if (!data) return;

  viewHub.classList.remove('active');
  viewEditor.classList.add('active');

  document.getElementById('active-project-title').textContent = data.name;
  elSaveStatus.textContent = 'Tersimpan';
  elSaveStatus.classList.remove('unsaved');

  studio.loadProjectData(data);
  syncInspectorUI();
}

document.getElementById('btn-create-project').onclick = async () => {
  const inp = document.getElementById('inp-new-project');
  const name = inp.value.trim() || `Proyek ${Date.now().toString().slice(-4)}`;
  inp.value = '';
  const emptyProj = storage.createEmptyProjectData(name);
  await storage.saveProject(emptyProj);
  openProjectInEditor(emptyProj.id);
};

document.getElementById('btn-back-hub').onclick = async () => {
  studio.isPlaying = false;
  await storage.saveProject(studio.serializeProjectData());
  viewEditor.classList.remove('active');
  viewHub.classList.add('active');
  refreshProjectHub();
};

document.getElementById('btn-save-now').onclick = async () => {
  await storage.saveProject(studio.serializeProjectData());
  elSaveStatus.textContent = 'Tersimpan';
  elSaveStatus.classList.remove('unsaved');
};

// Import JSON di Hub
const fileImportHub = document.getElementById('file-import-hub');
document.getElementById('btn-import-hub').onclick = () => fileImportHub.click();
fileImportHub.onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    const parsed = JSON.parse(reader.result);
    parsed.id = 'proj_' + Date.now().toString(36);
    parsed.name = (parsed.name || 'Imported') + ' (Import)';
    await storage.saveProject(parsed);
    refreshProjectHub();
  };
  reader.readAsText(file);
};

// ==========================================
// 2. EDITOR UI & INSPECTOR SYNC
// ==========================================
const elShotsStrip = document.getElementById('shots-strip');
const elCaptionText = document.getElementById('caption-text');
const elTimeReadout = document.getElementById('time-readout');
const elScrubber = document.getElementById('scrubber');
const btnPlay = document.getElementById('btn-play');

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

function renderTimelineChips() {
  elShotsStrip.innerHTML = '';
  studio.shots.forEach((shot, i) => {
    const chip = document.createElement('button');
    chip.className = 'shot-chip' + (i === studio.activeShotIndex ? ' active' : '');
    chip.textContent = `Shot ${i + 1} (${shot.duration}s)`;
    chip.onclick = () => {
      studio.isPlaying = false;
      btnPlay.textContent = 'Play';
      studio.selectShot(i, true);
      syncInspectorUI();
    };
    elShotsStrip.appendChild(chip);
  });
}

function syncInspectorUI() {
  const shot = studio.shots[studio.activeShotIndex];
  if (!shot) return;

  elEmptyStageHint.style.display = studio.entities.length ? 'none' : 'block';
  renderTimelineChips();
  elCaptionText.textContent = shot.caption || '';

  document.getElementById('inp-caption').value = shot.caption || '';
  document.getElementById('inp-duration').value = shot.duration;
  document.getElementById('inp-bg').value = shot.bg || '#1b2436';

  document.getElementById('cam-ease').value = shot.ease || 'easeInOutCubic';
  document.getElementById('cam-shake').value = String(shot.shake || 0);

  const selObj = document.getElementById('sel-object');
  selObj.innerHTML = '';
  studio.entities.forEach((ent) => {
    const opt = document.createElement('option');
    opt.value = ent.id;
    opt.textContent = ent.name;
    selObj.appendChild(opt);
  });

  const inspectorBox = document.getElementById('object-inspector');
  if (!studio.entities.length) {
    inspectorBox.style.display = 'none';
    return;
  }
  inspectorBox.style.display = 'flex';
  inspectorBox.style.flexDirection = 'column';
  inspectorBox.style.gap = '8px';

  if (!studio.entities.some((e) => e.id === studio.selectedEntityId)) {
    studio.selectedEntityId = studio.entities[0].id;
  }
  selObj.value = studio.selectedEntityId;

  const activeEnt = studio.entities.find((e) => e.id === studio.selectedEntityId);
  const st = shot.states[activeEnt.id];

  document.getElementById('obj-x').value = st.pos[0];
  document.getElementById('obj-y').value = st.pos[1];
  document.getElementById('obj-z').value = st.pos[2];
  document.getElementById('obj-ry').value = st.ry;
  document.getElementById('obj-scale').value = st.scale;
  document.getElementById('obj-color').value = activeEnt.color;

  const animRow = document.getElementById('anim-pose-row');
  animRow.style.display = activeEnt.type === 'actor' ? 'flex' : 'none';
  document.getElementById('obj-anim').value = st.anim || 'idle';
}

// Tab 1 Events
document.getElementById('inp-caption').oninput = (e) => {
  const shot = studio.shots[studio.activeShotIndex];
  shot.caption = e.target.value;
  elCaptionText.textContent = shot.caption;
  markDirty();
};
document.getElementById('inp-duration').onchange = (e) => {
  const shot = studio.shots[studio.activeShotIndex];
  shot.duration = Math.max(0.5, parseFloat(e.target.value) || 2);
  renderTimelineChips();
  markDirty();
};
document.getElementById('inp-bg').oninput = (e) => {
  const shot = studio.shots[studio.activeShotIndex];
  shot.bg = e.target.value;
  studio.scene.background.set(shot.bg);
  markDirty();
};

// Timeline Events
btnPlay.onclick = () => {
  if (!studio.isPlaying && studio.shotTime >= studio.shots[studio.activeShotIndex].duration) {
    studio.selectShot(0, true);
  }
  studio.isPlaying = !studio.isPlaying;
  btnPlay.textContent = studio.isPlaying ? 'Pause' : 'Play';
};

document.getElementById('btn-stop').onclick = () => {
  studio.isPlaying = false;
  btnPlay.textContent = 'Play';
  studio.selectShot(studio.activeShotIndex, true);
};

elScrubber.oninput = (e) => {
  studio.isPlaying = false;
  btnPlay.textContent = 'Play';
  const shot = studio.shots[studio.activeShotIndex];
  studio.shotTime = parseFloat(e.target.value) * shot.duration;
};

document.getElementById('btn-add-shot').onclick = () => {
  const newShot = studio.createDefaultShot('');
  studio.shots.push(newShot);
  studio.selectShot(studio.shots.length - 1, true);
  syncInspectorUI();
  markDirty();
};

document.getElementById('btn-del-shot').onclick = () => {
  if (studio.shots.length <= 1) return;
  studio.shots.splice(studio.activeShotIndex, 1);
  studio.selectShot(Math.max(0, studio.activeShotIndex - 1), true);
  syncInspectorUI();
  markDirty();
};

// Tab 2 Events
function addNewObject(type, label, color, defaultY = 0) {
  const count = studio.entities.filter((e) => e.type === type).length + 1;
  studio.addEntity(type, `${label} ${count}`, color, [0, defaultY, 0]);
  studio.selectShot(studio.activeShotIndex, false);
  syncInspectorUI();
  markDirty();
}
document.getElementById('btn-add-actor').onclick = () => addNewObject('actor', 'Karakter', '#ff6b2b', 0);
document.getElementById('btn-add-box').onclick = () => addNewObject('box', 'Kotak', '#facc15', 0.35);
document.getElementById('btn-add-ball').onclick = () => addNewObject('ball', 'Bola', '#ec4899', 0.4);

document.getElementById('sel-object').onchange = (e) => {
  studio.selectedEntityId = e.target.value;
  syncInspectorUI();
};

function updateSelectedObjectTransform() {
  const shot = studio.shots[studio.activeShotIndex];
  const ent = studio.entities.find((e) => e.id === studio.selectedEntityId);
  if (!shot || !ent) return;
  const st = shot.states[ent.id];

  st.pos = [
    parseFloat(document.getElementById('obj-x').value) || 0,
    parseFloat(document.getElementById('obj-y').value) || 0,
    parseFloat(document.getElementById('obj-z').value) || 0,
  ];
  st.ry = parseFloat(document.getElementById('obj-ry').value) || 0;
  st.scale = Math.max(0.1, parseFloat(document.getElementById('obj-scale').value) || 1);
  st.anim = document.getElementById('obj-anim').value;

  ent.pos = [...st.pos];
  ent.ry = st.ry;
  ent.scale = st.scale;
  ent.instance.root.position.set(...st.pos);
  ent.instance.root.rotation.y = st.ry;
  ent.instance.root.scale.setScalar(st.scale);
  markDirty();
}

['obj-x', 'obj-y', 'obj-z', 'obj-ry', 'obj-scale', 'obj-anim'].forEach((id) => {
  document.getElementById(id).oninput = updateSelectedObjectTransform;
});

document.getElementById('obj-color').oninput = (e) => {
  const ent = studio.entities.find((e) => e.id === studio.selectedEntityId);
  if (!ent) return;
  ent.color = e.target.value;
  ent.instance.setColor(ent.color);
  markDirty();
};

document.getElementById('btn-del-obj').onclick = () => {
  if (!studio.selectedEntityId) return;
  studio.removeEntity(studio.selectedEntityId);
  syncInspectorUI();
  markDirty();
};

// Tab 3 Events
document.getElementById('btn-set-cam-start').onclick = () => {
  const shot = studio.shots[studio.activeShotIndex];
  const p = studio.camera.position;
  const t = studio.controls.target;
  shot.camStart = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)];
  shot.camTarget = [+t.x.toFixed(2), +t.y.toFixed(2), +t.z.toFixed(2)];
  markDirty();
};

document.getElementById('btn-set-cam-end').onclick = () => {
  const shot = studio.shots[studio.activeShotIndex];
  const p = studio.camera.position;
  const t = studio.controls.target;
  shot.camEnd = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)];
  shot.camTarget = [+t.x.toFixed(2), +t.y.toFixed(2), +t.z.toFixed(2)];
  markDirty();
};

document.getElementById('cam-ease').onchange = (e) => {
  studio.shots[studio.activeShotIndex].ease = e.target.value;
  markDirty();
};

document.getElementById('cam-shake').onchange = (e) => {
  studio.shots[studio.activeShotIndex].shake = parseFloat(e.target.value) || 0;
  markDirty();
};

document.getElementById('btn-export').onclick = () => {
  const data = studio.serializeProjectData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${data.name.toLowerCase().replace(/\s+/g, '-')}.json`;
  a.click();
};

// ==========================================
// 3. BOOTSTRAP APP
// ==========================================
(async () => {
  const mode = await storage.init();
  updateAuthUI();
  await refreshProjectHub();

  let lastRenderedShot = 0;
  studio.start(() => {
    if (!viewEditor.classList.contains('active')) return;
    const shot = studio.shots[studio.activeShotIndex];
    if (!shot) return;
    if (lastRenderedShot !== studio.activeShotIndex) {
      lastRenderedShot = studio.activeShotIndex;
      syncInspectorUI();
    }
    btnPlay.textContent = studio.isPlaying ? 'Pause' : 'Play';
    elTimeReadout.textContent = `${studio.shotTime.toFixed(1)}s / ${shot.duration.toFixed(1)}s`;
    elScrubber.value = Math.min(studio.shotTime / shot.duration, 1);
  });
})();
