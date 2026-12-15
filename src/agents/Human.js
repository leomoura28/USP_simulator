import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Human — modelo procedural detalhado (sem animacao).
// Rig canonico: em pe, de frente para +Z, Y para cima, pes em y=0.
// Pose:
//   poseStanding() -> pessoa em pe (decoys)
//   poseSwimming() -> corpo horizontal ao longo de X, barriga para baixo
// ---------------------------------------------------------------------------

const SKIN_COLORS = [0xf3cfae, 0xe6b98f, 0xd29a6d, 0xb37a4f, 0x8a5636, 0x5f3a22];
const HAIR_COLORS = [0x14100c, 0x2a1d13, 0x402a18, 0x5c3f26, 0x7d5b34, 0x9a8464, 0x0b0a09];
const CAP_COLORS = [0xd94b3f, 0x1f5fa8, 0xf2c744, 0x2e2e2e, 0xe8e8e8, 0x2f8f5b, 0x8a3fb0];
const SUIT_COLORS = [0x16222e, 0x1f5fa8, 0xa83030, 0x2f8f5b, 0x2b2b2b, 0x8a3fb0];
const SHIRT_COLORS = [0xd94b3f, 0x1f5fa8, 0xf2c744, 0x2f8f5b, 0x8a3fb0, 0xe4e4e4, 0x353535];
const SHORTS_COLORS = [0x1b2a3a, 0x2d2d2d, 0x1f5fa8, 0x8a3f2f, 0x3a3a3a];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.0, ...options });
}

function tag(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function capsule(radius, length, mat, cap = 6, radial = 14) {
  return tag(new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, cap, radial), mat));
}

function ball(radius, mat, w = 18, h = 14) {
  return tag(new THREE.Mesh(new THREE.SphereGeometry(radius, w, h), mat));
}

// esfera unitaria escalada (garante normais corretas via scale uniforme por eixo)
function ellipsoid(rx, ry, rz, mat, w = 18, h = 14) {
  const mesh = ball(1, mat, w, h);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

function box(w, h, d, mat) {
  return tag(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat));
}

function cyl(rTop, rBottom, h, mat, seg = 16) {
  return tag(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat));
}

export class Human {
  constructor(options = {}) {
    this.opts = {
      gender: options.gender ?? (Math.random() < 0.5 ? 'male' : 'female'),
      outfit: options.outfit ?? 'jammer', // 'jammer' | 'onepiece' | 'shirt'
      cap: options.cap ?? false,
      goggles: options.goggles ?? false,
      skin: options.skin,
      hair: options.hair,
      suit: options.suit,
      shirt: options.shirt,
      shorts: options.shorts,
      capColor: options.capColor,
      scale: options.scale ?? 1
    };

    const o = this.opts;
    this.skinMat = material(o.skin ?? pick(SKIN_COLORS), { roughness: 0.58 });
    this.hairMat = material(o.hair ?? pick(HAIR_COLORS), { roughness: 0.92 });
    this.suitMat = material(o.suit ?? pick(SUIT_COLORS), { roughness: 0.4 });
    this.shirtMat = material(o.shirt ?? pick(SHIRT_COLORS), { roughness: 0.86 });
    this.shortsMat = material(o.shorts ?? pick(SHORTS_COLORS), { roughness: 0.86 });
    this.capMat = material(o.capColor ?? pick(CAP_COLORS), { roughness: 0.45 });
    this.eyeWhiteMat = material(0xf4f2ec, { roughness: 0.3 });
    this.irisMat = material(pick([0x3a6b8a, 0x6b4a2f, 0x2f5232, 0x161616]), { roughness: 0.35 });
    this.pupilMat = material(0x07070a, { roughness: 0.3 });
    this.darkMat = material(0x0e0e10, { roughness: 0.5 });
    this.mouthMat = material(0x9a5a52, { roughness: 0.55 });
    this.liplineMat = material(0x6f3d38, { roughness: 0.6 });
    this.glassMat = material(0x1b3b52, { roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.9 });

    this.group = new THREE.Group();
    this.rig = new THREE.Group();
    this.group.add(this.rig);
    this.joints = {};

    this._buildBody();
    this.poseStanding();

    if (o.scale !== 1) this.group.scale.setScalar(o.scale);

    this.group.userData.human = this;
    this.height = 1.76 * o.scale;
  }

  _torsoMaterial() {
    const o = this.opts;
    if (o.outfit === 'shirt') return this.shirtMat;
    if (o.outfit === 'onepiece') return this.suitMat;
    return this.skinMat;
  }

  _hipMaterial() {
    return this.opts.outfit === 'shirt' ? this.shortsMat : this.suitMat;
  }

  // -------------------------------------------------------------------------
  // Corpo
  // -------------------------------------------------------------------------
  _buildBody() {
    const o = this.opts;
    const skin = this.skinMat;
    const torsoMat = this._torsoMaterial();
    const hipMat = this._hipMaterial();
    const isSuitTop = o.outfit === 'onepiece';

    // --- Pelve ---
    const pelvis = ellipsoid(0.148, 0.135, 0.108, hipMat);
    pelvis.position.set(0, 0.94, 0);
    this.rig.add(pelvis);

    // --- Tronco (capsulas sobrepostas = silhueta suave) ---
    const abdomen = capsule(0.122, 0.15, torsoMat, 6, 16);
    abdomen.position.set(0, 1.09, 0.004);
    abdomen.scale.set(1.14, 1.0, 0.78);
    this.rig.add(abdomen);

    const chest = capsule(0.15, 0.15, torsoMat, 8, 18);
    chest.position.set(0, 1.3, 0.012);
    chest.scale.set(1.16, 1.0, 0.74);
    this.rig.add(chest);

    // Claviculas
    for (const side of [-1, 1]) {
      const clav = capsule(0.014, 0.1, skin, 3, 8);
      clav.rotation.z = Math.PI / 2;
      clav.rotation.y = side * 0.25;
      clav.position.set(side * 0.07, 1.4, 0.085);
      this.rig.add(clav);
    }

    // Peitoral / busto (sutil, integrado)
    if (isSuitTop || o.gender === 'female') {
      for (const side of [-1, 1]) {
        const bust = ellipsoid(0.055, 0.05, 0.048, torsoMat, 14, 12);
        bust.position.set(side * 0.058, 1.31, 0.11);
        this.rig.add(bust);
      }
    } else {
      for (const side of [-1, 1]) {
        const pec = ellipsoid(0.068, 0.042, 0.028, torsoMat, 14, 12);
        pec.position.set(side * 0.06, 1.335, 0.112);
        this.rig.add(pec);
      }
    }

    // Abdomen (linhas discretas) apenas com torso de pele
    if (!isSuitTop && o.outfit !== 'shirt') {
      for (let r = 0; r < 3; r++) {
        for (const side of [-1, 1]) {
          const ab = ellipsoid(0.026, 0.028, 0.016, torsoMat, 10, 8);
          ab.position.set(side * 0.03, 1.16 - r * 0.05, 0.1);
          this.rig.add(ab);
        }
      }
    }

    // --- Trapezios ---
    for (const side of [-1, 1]) {
      const trap = ellipsoid(0.055, 0.03, 0.05, skin, 12, 10);
      trap.position.set(side * 0.072, 1.455, -0.012);
      trap.rotation.z = side * -0.35;
      this.rig.add(trap);
    }

    // --- Pescoco ---
    const neck = capsule(0.047, 0.075, skin, 4, 12);
    neck.position.set(0, 1.475, 0.006);
    this.rig.add(neck);

    const neckJoint = new THREE.Group();
    neckJoint.position.set(0, 1.5, 0);
    this.rig.add(neckJoint);
    this.joints.neck = neckJoint;
    this._buildHead(neckJoint);

    // --- Membros ---
    this.joints.shoulderL = this._buildArm(1);
    this.joints.shoulderR = this._buildArm(-1);
    this.joints.hipL = this._buildLeg(1);
    this.joints.hipR = this._buildLeg(-1);

    // Alcas de maio
    if (isSuitTop) {
      for (const side of [-1, 1]) {
        const strap = box(0.026, 0.19, 0.02, this.suitMat);
        strap.position.set(side * 0.075, 1.4, 0.075);
        strap.rotation.x = -0.2;
        strap.rotation.z = side * 0.08;
        this.rig.add(strap);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Cabeca / rosto
  // -------------------------------------------------------------------------
  _buildHead(parent) {
    const skin = this.skinMat;

    const skull = ellipsoid(0.092, 0.108, 0.1, skin, 20, 16);
    skull.position.set(0, 0.085, 0);
    parent.add(skull);

    // Mandibula / queixo
    const jaw = ellipsoid(0.076, 0.062, 0.082, skin, 16, 12);
    jaw.position.set(0, 0.035, 0.012);
    parent.add(jaw);

    // Macas do rosto
    for (const side of [-1, 1]) {
      const cheek = ellipsoid(0.03, 0.026, 0.028, skin, 12, 10);
      cheek.position.set(side * 0.058, 0.065, 0.07);
      parent.add(cheek);
    }

    // Nariz: dorso + ponta + narinas
    const bridge = capsule(0.011, 0.03, skin, 3, 8);
    bridge.position.set(0, 0.078, 0.098);
    bridge.rotation.x = -0.25;
    parent.add(bridge);
    const tip = ellipsoid(0.016, 0.014, 0.016, skin, 12, 10);
    tip.position.set(0, 0.062, 0.11);
    parent.add(tip);
    for (const side of [-1, 1]) {
      const nostril = ellipsoid(0.006, 0.005, 0.006, this.darkMat, 8, 6);
      nostril.position.set(side * 0.012, 0.056, 0.108);
      parent.add(nostril);
    }

    // Olhos
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.035, 0.093, 0.083);
      parent.add(eye);

      eye.add(ellipsoid(0.019, 0.016, 0.012, this.eyeWhiteMat, 14, 12));
      const iris = ellipsoid(0.0095, 0.0095, 0.006, this.irisMat, 12, 10);
      iris.position.set(0, 0, 0.008);
      eye.add(iris);
      const pupil = ellipsoid(0.0045, 0.0045, 0.003, this.pupilMat, 10, 8);
      pupil.position.set(0, 0, 0.012);
      eye.add(pupil);
      const glint = ellipsoid(0.0022, 0.0022, 0.0015, this.eyeWhiteMat, 8, 6);
      glint.position.set(0.003, 0.004, 0.014);
      eye.add(glint);

      // Palpebra superior (leve sombra)
      const lid = ellipsoid(0.02, 0.008, 0.013, skin, 12, 8);
      lid.position.set(side * 0.035, 0.103, 0.086);
      parent.add(lid);

      // Sobrancelha
      const brow = box(0.038, 0.007, 0.009, this.hairMat);
      brow.position.set(side * 0.035, 0.118, 0.095);
      brow.rotation.z = side * -0.1;
      parent.add(brow);
    }

    // Boca: labio superior/inferior + linha
    const upperLip = ellipsoid(0.021, 0.006, 0.008, this.mouthMat, 12, 8);
    upperLip.position.set(0, 0.028, 0.097);
    parent.add(upperLip);
    const lowerLip = ellipsoid(0.019, 0.007, 0.008, this.mouthMat, 12, 8);
    lowerLip.position.set(0, 0.019, 0.096);
    parent.add(lowerLip);
    const lipLine = box(0.032, 0.0025, 0.006, this.liplineMat);
    lipLine.position.set(0, 0.024, 0.101);
    parent.add(lipLine);

    // Orelhas
    for (const side of [-1, 1]) {
      const ear = ellipsoid(0.012, 0.026, 0.018, skin, 12, 10);
      ear.position.set(side * 0.094, 0.075, 0.002);
      ear.rotation.y = side * 0.2;
      parent.add(ear);
      const lobe = ellipsoid(0.009, 0.01, 0.009, skin, 10, 8);
      lobe.position.set(side * 0.094, 0.058, 0.004);
      parent.add(lobe);
    }

    if (this.opts.cap) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.099, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
        this.capMat
      );
      cap.position.set(0, 0.086, -0.002);
      cap.scale.set(1.03, 1.08, 1.04);
      cap.castShadow = true;
      parent.add(cap);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.005, 6, 28), this.capMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 0.105, -0.002);
      parent.add(rim);
    } else {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.097, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
        this.hairMat
      );
      hair.position.set(0, 0.086, -0.004);
      hair.scale.set(1.04, 1.1, 1.06);
      hair.castShadow = true;
      parent.add(hair);

      // Nuca / laterais
      const back = ellipsoid(0.084, 0.072, 0.045, this.hairMat, 16, 12);
      back.position.set(0, 0.055, -0.062);
      parent.add(back);
      for (const side of [-1, 1]) {
        const sideburn = ellipsoid(0.02, 0.045, 0.03, this.hairMat, 10, 8);
        sideburn.position.set(side * 0.085, 0.07, -0.005);
        parent.add(sideburn);
      }
    }

    if (this.opts.goggles) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.007, 6, 28), this.darkMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(0, 0.097, -0.004);
      parent.add(strap);

      for (const side of [-1, 1]) {
        const lens = ellipsoid(0.024, 0.016, 0.009, this.glassMat, 14, 12);
        lens.position.set(side * 0.035, 0.095, 0.099);
        parent.add(lens);

        const frame = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 18), this.darkMat);
        frame.position.set(side * 0.035, 0.095, 0.099);
        frame.scale.set(1.05, 0.75, 1);
        parent.add(frame);
      }
      const noseBridge = box(0.018, 0.006, 0.006, this.darkMat);
      noseBridge.position.set(0, 0.095, 0.104);
      parent.add(noseBridge);
    }
  }

  // -------------------------------------------------------------------------
  // Braco (ombro -> cotovelo -> punho -> mao)
  // -------------------------------------------------------------------------
  _buildArm(side) {
    const o = this.opts;
    const skin = this.skinMat;
    const sleeveMat = o.outfit === 'shirt' ? this.shirtMat : skin;

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.172, 1.415, 0);
    this.rig.add(shoulder);

    // Deltoide
    shoulder.add(ellipsoid(0.056, 0.058, 0.055, sleeveMat, 14, 12));

    // Braco superior
    const upper = capsule(0.045, 0.2, skin, 6, 12);
    upper.position.set(0, -0.15, 0);
    shoulder.add(upper);

    if (o.outfit === 'shirt') {
      const sleeve = capsule(0.052, 0.085, this.shirtMat, 4, 12);
      sleeve.position.set(0, -0.055, 0);
      shoulder.add(sleeve);
    }

    // Cotovelo
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.295, 0);
    shoulder.add(elbow);
    elbow.add(ellipsoid(0.042, 0.04, 0.042, skin, 12, 10));

    const forearm = capsule(0.038, 0.165, skin, 6, 12);
    forearm.position.set(0, -0.115, 0);
    forearm.scale.set(1.0, 1.0, 0.9);
    elbow.add(forearm);

    // Punho
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.255, 0);
    elbow.add(wrist);
    wrist.add(ellipsoid(0.028, 0.022, 0.02, skin, 10, 8));

    this._buildHand(wrist, side, skin);

    return shoulder;
  }

  _buildHand(parent, side, skin) {
    // Palma
    const palm = ellipsoid(0.036, 0.052, 0.018, skin, 12, 10);
    palm.position.set(0, -0.042, 0);
    parent.add(palm);

    // Quatro dedos (duas falanges cada)
    for (let f = 0; f < 4; f++) {
      const x = -0.026 + f * 0.0173;
      const len = 0.032 - Math.abs(f - 1.5) * 0.004;
      const finger = new THREE.Group();
      finger.position.set(x, -0.088, 0.001);
      finger.rotation.z = (x / 0.03) * 0.12;
      parent.add(finger);

      const prox = capsule(0.0072, len, skin, 3, 8);
      prox.position.set(0, -len * 0.5, 0);
      finger.add(prox);

      const mid = new THREE.Group();
      mid.position.set(0, -len - 0.002, 0);
      finger.add(mid);
      const distal = capsule(0.0062, len * 0.7, skin, 3, 8);
      distal.position.set(0, -len * 0.35, 0);
      mid.add(distal);
    }

    // Polegar
    const thumb = new THREE.Group();
    thumb.position.set(side * 0.032, -0.055, 0.006);
    thumb.rotation.z = side * 0.7;
    thumb.rotation.x = -0.35;
    parent.add(thumb);
    const thumbSeg = capsule(0.0085, 0.036, skin, 3, 8);
    thumbSeg.position.set(0, -0.02, 0);
    thumb.add(thumbSeg);
  }

  // -------------------------------------------------------------------------
  // Perna (quadril -> joelho -> tornozelo -> pe)
  // -------------------------------------------------------------------------
  _buildLeg(side) {
    const o = this.opts;
    const skin = this.skinMat;
    const bandMat = o.outfit === 'shirt' ? this.shortsMat : o.outfit === 'jammer' ? this.suitMat : null;

    const hip = new THREE.Group();
    hip.position.set(side * 0.088, 0.905, 0);
    this.rig.add(hip);

    const thigh = capsule(0.07, 0.29, skin, 6, 14);
    thigh.position.set(0, -0.215, 0);
    thigh.scale.set(1.0, 1.0, 0.95);
    hip.add(thigh);

    if (bandMat) {
      const band = capsule(0.075, 0.13, bandMat, 5, 14);
      band.position.set(0, -0.09, 0);
      band.scale.set(1.0, 1.0, 0.97);
      hip.add(band);
    }

    // Joelho
    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);
    this.joints[side > 0 ? 'kneeL' : 'kneeR'] = knee;
    knee.add(ellipsoid(0.052, 0.05, 0.05, skin, 12, 10));

    const calf = capsule(0.05, 0.245, skin, 6, 14);
    calf.position.set(0, -0.175, 0);
    calf.scale.set(1.0, 1.0, 0.92);
    knee.add(calf);

    // Tornozelo
    const ankle = new THREE.Group();
    ankle.position.set(0, -0.4, 0);
    knee.add(ankle);
    ankle.add(ellipsoid(0.032, 0.034, 0.036, skin, 10, 8));

    this._buildFoot(ankle, skin);

    return hip;
  }

  _buildFoot(parent, skin) {
    // Calcanhar + arco
    const heel = ellipsoid(0.033, 0.032, 0.045, skin, 12, 10);
    heel.position.set(0, -0.028, 0.012);
    parent.add(heel);

    const arch = ellipsoid(0.038, 0.026, 0.075, skin, 12, 10);
    arch.position.set(0, -0.032, 0.062);
    parent.add(arch);

    // Dedos do pe (5)
    for (let t = 0; t < 5; t++) {
      const x = 0.026 - t * 0.013;
      const rad = 0.009 - t * 0.0009;
      const toe = ellipsoid(rad, rad * 0.8, 0.014 - t * 0.0015, skin, 8, 6);
      toe.position.set(x, -0.038, 0.126 - Math.abs(t - 1) * 0.004);
      parent.add(toe);
    }
  }

  // -------------------------------------------------------------------------
  // Poses
  // -------------------------------------------------------------------------
  poseStanding() {
    this.rig.position.set(0, 0, 0);
    this.rig.quaternion.identity();

    const { shoulderL, shoulderR, hipL, hipR, neck } = this.joints;
    if (neck) neck.rotation.set(0, 0, 0);
    if (shoulderL) shoulderL.rotation.set(0.04, 0.02, 0.09);
    if (shoulderR) shoulderR.rotation.set(-0.02, -0.02, -0.09);
    if (hipL) hipL.rotation.set(0, 0, 0.02);
    if (hipR) hipR.rotation.set(0, 0, -0.02);

    const k = this.opts.scale;
    this.group.userData.pose = 'standing';
    this.centerY = 0.88 * k;
    this.halfExtents = { x: 0.24 * k, y: 0.88 * k, z: 0.16 * k };
    return this;
  }

  poseSitting() {
    this.rig.position.set(0, -0.5, 0);
    this.rig.quaternion.identity();

    const { shoulderL, shoulderR, hipL, hipR, kneeL, kneeR, neck } = this.joints;
    if (neck) neck.rotation.set(0.12, 0, 0);
    if (shoulderL) shoulderL.rotation.set(0.28, 0.05, 0.2);
    if (shoulderR) shoulderR.rotation.set(0.28, -0.05, -0.2);
    if (hipL) hipL.rotation.set(-Math.PI / 2, 0, 0.07);
    if (hipR) hipR.rotation.set(-Math.PI / 2, 0, -0.07);
    if (kneeL) kneeL.rotation.set(Math.PI / 2, 0, 0);
    if (kneeR) kneeR.rotation.set(Math.PI / 2, 0, 0);

    const k = this.opts.scale;
    this.group.userData.pose = 'sitting';
    this.centerY = 0.44 * k;
    this.halfExtents = { x: 0.32 * k, y: 0.58 * k, z: 0.46 * k };
    return this;
  }

  poseSwimming() {
    // +Y canonical -> +X (cabeca), +Z canonical -> -Y (barriga p/ baixo)
    this.rig.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, -Math.PI / 2, 'XYZ'));
    this.rig.position.set(-0.9, 0.11, 0);

    const { shoulderL, shoulderR, hipL, hipR, neck } = this.joints;
    if (neck) neck.rotation.set(-0.42, 0, 0);

    // Bracada assimetrica: um braco a frente, outro abrindo para o lado.
    const mirrored = Math.random() < 0.5;
    const lead = mirrored ? -1 : 1;
    if (shoulderL) shoulderL.rotation.set(0, 0, Math.PI - lead * (0.22 + Math.random() * 0.55));
    if (shoulderR) shoulderR.rotation.set(0, 0, Math.PI + lead * (0.22 + Math.random() * 0.55));
    if (hipL) hipL.rotation.set(0, 0, 0.10 + Math.random() * 0.12);
    if (hipR) hipR.rotation.set(0, 0, -0.10 - Math.random() * 0.12);

    const k = this.opts.scale;
    this.group.userData.pose = 'swimming';
    this.centerY = 0.06 * k;
    this.halfExtents = { x: 0.95 * k, y: 0.22 * k, z: 0.32 * k };
    return this;
  }
}
