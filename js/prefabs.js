import * as THREE from 'three';
import { Ease } from './easing.js';

export function createToonMaterial(colorHex) {
  return new THREE.MeshToonMaterial({ color: colorHex });
}

export function addOutline(group, geometry, scale = 1.06) {
  const outMat = new THREE.MeshBasicMaterial({
    color: 0x0b0d12,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(geometry, outMat);
  outline.scale.setScalar(scale);
  group.add(outline);
}

export class CartoonCharacter {
  constructor(colorHex = '#ff6b2b') {
    this.root = new THREE.Group();
    this.mainMat = createToonMaterial(colorHex);
    const skinMat = createToonMaterial('#ffcfa3');
    const pantsMat = createToonMaterial('#1e293b');

    const bodyGeo = new THREE.CapsuleGeometry(0.32, 0.5, 4, 12);
    this.body = new THREE.Mesh(bodyGeo, this.mainMat);
    this.body.position.y = 0.85;
    addOutline(this.body, bodyGeo);
    this.root.add(this.body);

    this.headPivot = new THREE.Group();
    this.headPivot.position.y = 1.35;
    const headGeo = new THREE.SphereGeometry(0.36, 16, 16);
    this.head = new THREE.Mesh(headGeo, skinMat);
    this.head.position.y = 0.25;
    addOutline(this.head, headGeo);
    this.headPivot.add(this.head);

    const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0b0d12 });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.12, 0.28, 0.32);
    eyeR.position.set(0.12, 0.28, 0.32);
    this.headPivot.add(eyeL, eyeR);
    this.root.add(this.headPivot);

    const armGeo = new THREE.CapsuleGeometry(0.09, 0.38, 4, 8);
    this.armL = new THREE.Mesh(armGeo, skinMat);
    this.armR = new THREE.Mesh(armGeo, skinMat);
    addOutline(this.armL, armGeo, 1.08);
    addOutline(this.armR, armGeo, 1.08);
    this.armL.position.set(-0.44, 0.92, 0);
    this.armR.position.set(0.44, 0.92, 0);
    this.root.add(this.armL, this.armR);

    const legGeo = new THREE.CapsuleGeometry(0.11, 0.36, 4, 8);
    this.legL = new THREE.Mesh(legGeo, pantsMat);
    this.legR = new THREE.Mesh(legGeo, pantsMat);
    addOutline(this.legL, legGeo, 1.08);
    addOutline(this.legR, legGeo, 1.08);
    this.legL.position.set(-0.16, 0.3, 0);
    this.legR.position.set(0.16, 0.3, 0);
    this.root.add(this.legL, this.legR);
  }

  setColor(hex) {
    this.mainMat.color.set(hex);
  }

  applyPose(animType, time, progress, baseY) {
    this.headPivot.rotation.set(0, 0, 0);
    this.head.scale.set(1, 1, 1);
    this.armL.rotation.set(0, 0, 0);
    this.armR.rotation.set(0, 0, 0);
    this.legL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0);
    this.root.position.y = baseY;

    if (animType === 'idle') {
      this.body.scale.y = 1 + Math.sin(time * 4) * 0.03;
      this.headPivot.position.y = 1.35 + Math.sin(time * 4) * 0.02;
      this.armL.rotation.z = 0.15 + Math.sin(time * 3) * 0.05;
      this.armR.rotation.z = -0.15 - Math.sin(time * 3) * 0.05;
    } else if (animType === 'talk') {
      this.headPivot.rotation.x = Math.sin(time * 16) * 0.09;
      this.head.scale.set(
        1 + Math.sin(time * 16) * 0.05,
        1 - Math.sin(time * 16) * 0.05,
        1
      );
      this.armL.rotation.z = 0.25 + Math.sin(time * 8) * 0.15;
    } else if (animType === 'walk') {
      const swing = Math.sin(time * 11) * 0.6;
      this.legL.rotation.x = swing;
      this.legR.rotation.x = -swing;
      this.armL.rotation.x = -swing * 0.8;
      this.armR.rotation.x = swing * 0.8;
      this.root.position.y = baseY + Math.abs(Math.cos(time * 11)) * 0.08;
    } else if (animType === 'shock') {
      const pop = Ease.easeOutBack(Math.min(progress * 2.5, 1));
      this.head.scale.setScalar(1 + Math.sin(progress * Math.PI) * 0.22);
      this.armL.rotation.z = 2.4 * pop;
      this.armR.rotation.z = -2.4 * pop;
    } else if (animType === 'wave') {
      this.armR.rotation.z = -2.4 + Math.sin(time * 12) * 0.35;
      this.armL.rotation.z = 0.15;
    }
  }
}

export class CartoonProp {
  constructor(shape = 'box', colorHex = '#facc15') {
    this.root = new THREE.Group();
    this.mat = createToonMaterial(colorHex);
    const geo =
      shape === 'ball'
        ? new THREE.SphereGeometry(0.4, 16, 16)
        : new THREE.BoxGeometry(0.7, 0.7, 0.7);
    const mesh = new THREE.Mesh(geo, this.mat);
    addOutline(mesh, geo);
    this.root.add(mesh);
  }

  setColor(hex) {
    this.mat.color.set(hex);
  }
}
