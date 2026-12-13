import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CartoonCharacter, CartoonProp } from './prefabs.js';
import { Ease } from './easing.js';

export class CartoonStudio {
  constructor(stageContainer) {
    this.container = stageContainer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1b2436');

    const w = Math.max(stageContainer.clientWidth, 200);
    const h = Math.max(stageContainer.clientHeight, 300);
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 60);
    this.camera.position.set(0, 2.2, 5.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(w, h);
    stageContainer.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 1.0, 0);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.15);
    const dir = new THREE.DirectionalLight(0xfff5e4, 1.4);
    dir.position.set(4, 7, 5);
    this.scene.add(hemi, dir);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(12, 32),
      new THREE.MeshToonMaterial({ color: '#263247' })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    this.projectId = null;
    this.projectName = 'Proyek Baru';
    this.entities = [];
    this.shots = [];
    this.activeShotIndex = 0;
    this.selectedEntityId = null;

    this.isPlaying = false;
    this.shotTime = 0;
    this.elapsed = 0;
    this.clock = new THREE.Clock();

    window.addEventListener('resize', () => this.onResize());
  }

  clearStage() {
    this.entities.forEach((e) => this.scene.remove(e.instance.root));
    this.entities = [];
    this.shots = [];
    this.activeShotIndex = 0;
    this.selectedEntityId = null;
    this.isPlaying = false;
    this.shotTime = 0;
  }

  addEntity(type, name, color, pos = [0, 0, 0], forcedId = null) {
    const id = forcedId || 'ent_' + Math.random().toString(36).slice(2, 8);
    const instance =
      type === 'actor'
        ? new CartoonCharacter(color)
        : new CartoonProp(type, color);

    instance.root.position.set(...pos);
    this.scene.add(instance.root);

    const entity = {
      id,
      type,
      name,
      color,
      instance,
      pos: [...pos],
      ry: 0,
      scale: 1,
    };
    this.entities.push(entity);

    this.shots.forEach((shot) => {
      if (!shot.states[id]) {
        shot.states[id] = {
          pos: [...pos],
          ry: 0,
          scale: 1,
          anim: 'idle',
        };
      }
    });

    this.selectedEntityId = id;
    return entity;
  }

  removeEntity(id) {
    const idx = this.entities.findIndex((e) => e.id === id);
    if (idx === -1) return;
    this.scene.remove(this.entities[idx].instance.root);
    this.entities.splice(idx, 1);
    this.shots.forEach((shot) => delete shot.states[id]);
    this.selectedEntityId = this.entities[0]?.id || null;
  }

  createDefaultShot(caption = '') {
    const states = {};
    this.entities.forEach((e) => {
      states[e.id] = {
        pos: [...e.pos],
        ry: e.ry,
        scale: e.scale,
        anim: 'idle',
      };
    });
    return {
      caption,
      duration: 3.0,
      bg: '#1b2436',
      camStart: [0, 2.2, 5.5],
      camEnd: [0, 2.2, 5.5],
      camTarget: [0, 1.0, 0],
      ease: 'easeInOutCubic',
      shake: 0,
      states,
    };
  }

  selectShot(index, applyCam = true) {
    if (!this.shots.length) return;
    this.activeShotIndex = Math.max(0, Math.min(index, this.shots.length - 1));
    this.shotTime = 0;
    const shot = this.shots[this.activeShotIndex];
    this.scene.background.set(shot.bg || '#1b2436');

    this.entities.forEach((ent) => {
      const st = shot.states[ent.id];
      if (!st) return;
      ent.pos = [...st.pos];
      ent.ry = st.ry;
      ent.scale = st.scale;
      ent.instance.root.position.set(...st.pos);
      ent.instance.root.rotation.y = st.ry;
      ent.instance.root.scale.setScalar(st.scale);
    });

    if (applyCam) {
      this.camera.position.set(...shot.camStart);
      this.controls.target.set(...shot.camTarget);
      this.controls.update();
    }
  }

  loadProjectData(data) {
    this.clearStage();
    this.projectId = data.id;
    this.projectName = data.name;

    (data.entities || []).forEach((e) => {
      this.addEntity(e.type, e.name, e.color, [0, 0, 0], e.id);
    });

    this.shots =
      data.shots && data.shots.length
        ? JSON.parse(JSON.stringify(data.shots))
        : [this.createDefaultShot('')];

    this.onResize();
    this.selectShot(0, true);
  }

  serializeProjectData() {
    return {
      id: this.projectId || 'proj_' + Date.now().toString(36),
      name: this.projectName,
      updatedAt: Date.now(),
      entities: this.entities.map((e) => ({
        id: e.id,
        type: e.type,
        name: e.name,
        color: e.color,
      })),
      shots: this.shots,
    };
  }

  update(dt) {
    this.elapsed += dt;
    const shot = this.shots[this.activeShotIndex];
    if (!shot) return;

    if (this.isPlaying) {
      this.shotTime += dt;
      const progress = Math.min(this.shotTime / shot.duration, 1);
      const easeFn = Ease[shot.ease || 'easeInOutCubic'];
      const t = easeFn(progress);

      this.camera.position.lerpVectors(
        new THREE.Vector3(...shot.camStart),
        new THREE.Vector3(...shot.camEnd),
        t
      );
      this.controls.target.set(...shot.camTarget);

      if (shot.shake > 0) {
        this.camera.position.x += (Math.random() - 0.5) * shot.shake;
        this.camera.position.y += (Math.random() - 0.5) * shot.shake;
      }

      if (this.shotTime >= shot.duration) {
        if (this.activeShotIndex < this.shots.length - 1) {
          this.selectShot(this.activeShotIndex + 1, true);
        } else {
          this.isPlaying = false;
          this.shotTime = shot.duration;
        }
      }
    } else {
      this.controls.update();
    }

    const progress = Math.min(this.shotTime / shot.duration, 1);
    this.entities.forEach((ent) => {
      const st = shot.states[ent.id];
      if (!st) return;
      if (ent.type === 'actor') {
        ent.instance.applyPose(st.anim, this.elapsed, progress, st.pos[1]);
      }
    });
  }

  start(onTick) {
    const loop = () => {
      requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.update(dt);
      if (onTick) onTick();
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }
}
