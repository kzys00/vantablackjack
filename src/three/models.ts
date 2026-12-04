import * as THREE from 'three';
import { Card, ItemId } from '../game/types';
import {
  createCardFaceTexture,
  createFeltTextures,
  createOpponentPortraitTexture,
  createOutlineHandTexture,
  createPureWhiteCardTexture,
  createRadialShadowTexture,
  createVantablackBackTexture,
  createWoodTexture,
} from './textures';

export const CARD_WIDTH = 0.52;
export const CARD_HEIGHT = 0.012;
export const CARD_DEPTH = 0.74;

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export function createContactShadow(
  width: number,
  depth: number,
  opacity = 0.42,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: createRadialShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return mesh;
}

export function buildCardTable(maxAnisotropy: number): {
  group: THREE.Group;
  feltMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const { map: feltMap, bumpMap: feltBump } = createFeltTextures(maxAnisotropy);
  const woodMap = createWoodTexture(maxAnisotropy);

  // 1. Dark room floor beneath the table
  const floorGeo = new THREE.CircleGeometry(14, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.92,
    metalness: 0.05,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -1.65;
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Heavy dark walnut / obsidian outer table rail (ExtrudeGeometry with bevel)
  const outerShape = makeRoundedRectShape(5.6, 3.6, 0.85);
  const innerHole = makeRoundedRectShape(5.05, 3.05, 0.62);
  outerShape.holes.push(innerHole);

  const railGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 24,
  });
  railGeo.rotateX(Math.PI / 2);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodMap,
    roughness: 0.36,
    metalness: 0.18,
  });
  const railMesh = new THREE.Mesh(railGeo, railMat);
  railMesh.position.y = 0.065;
  railMesh.castShadow = true;
  railMesh.receiveShadow = true;
  group.add(railMesh);

  // 3. Recessed gunmetal/brass trim ring between wood rail and felt
  const trimShape = makeRoundedRectShape(5.08, 3.08, 0.63);
  const trimHole = makeRoundedRectShape(5.0, 3.0, 0.59);
  trimShape.holes.push(trimHole);
  const trimGeo = new THREE.ExtrudeGeometry(trimShape, {
    depth: 0.025,
    bevelEnabled: false,
    curveSegments: 20,
  });
  trimGeo.rotateX(Math.PI / 2);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x6f685c,
    roughness: 0.28,
    metalness: 0.86,
  });
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.y = 0.015;
  group.add(trimMesh);

  // 4. Table underside apron & pedestal column
  const apronShape = makeRoundedRectShape(5.1, 3.1, 0.65);
  const apronGeo = new THREE.ExtrudeGeometry(apronShape, {
    depth: 0.14,
    bevelEnabled: false,
    curveSegments: 16,
  });
  apronGeo.rotateX(Math.PI / 2);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x0b0908,
    roughness: 0.72,
    metalness: 0.1,
  });
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.position.y = -0.02;
  group.add(apronMesh);

  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.52, 1.55, 24);
  const pillarMesh = new THREE.Mesh(pillarGeo, apronMat);
  pillarMesh.position.y = -0.85;
  group.add(pillarMesh);

  // 5. Felt Playing Surface at Y = 0
  const feltShape = makeRoundedRectShape(5.02, 3.02, 0.6);
  const feltGeo = new THREE.ShapeGeometry(feltShape, 24);
  feltGeo.rotateX(-Math.PI / 2);
  // Normalize UVs for clean tiling
  const posAttr = feltGeo.attributes.position;
  const uvs = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvs[i * 2] = (posAttr.getX(i) + 2.51) / 5.02;
    uvs[i * 2 + 1] = (posAttr.getZ(i) + 1.51) / 3.02;
  }
  feltGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const feltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: feltMap,
    bumpMap: feltBump,
    bumpScale: 0.008,
    roughness: 0.92,
    metalness: 0.0,
  });
  const feltMesh = new THREE.Mesh(feltGeo, feltMat);
  feltMesh.position.y = 0.0;
  feltMesh.receiveShadow = true;
  group.add(feltMesh);

  // 6. Subtle painted/inlaid table markings (center deck ring + bet circle + side item mats)
  const lineMat = new THREE.MeshBasicMaterial({
    color: 0x8b867c,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Center deck ring
  const deckRingGeo = new THREE.RingGeometry(0.56, 0.58, 48);
  deckRingGeo.rotateX(-Math.PI / 2);
  const deckRing = new THREE.Mesh(deckRingGeo, lineMat);
  deckRing.position.set(0, 0.004, -0.14);
  group.add(deckRing);

  // Bet spot ring
  const betRingGeo = new THREE.RingGeometry(0.24, 0.255, 36);
  betRingGeo.rotateX(-Math.PI / 2);
  const betRing = new THREE.Mesh(betRingGeo, lineMat);
  betRing.position.set(0.86, 0.004, 0.54);
  group.add(betRing);

  // Subtle decorative arc separating dealer and player zones
  const arcGeo = new THREE.RingGeometry(1.78, 1.795, 64, 1, Math.PI * 1.15, Math.PI * 0.7);
  arcGeo.rotateX(-Math.PI / 2);
  const arcMesh = new THREE.Mesh(arcGeo, lineMat);
  arcMesh.position.set(0, 0.004, 1.35);
  group.add(arcMesh);

  // 7. Ambient tabletop props for calm adult bar/parlor stillness (empty crystal glass on far corner)
  const coasterGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.01, 24);
  const coasterMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0c,
    roughness: 0.85,
    metalness: 0.1,
  });
  const coaster = new THREE.Mesh(coasterGeo, coasterMat);
  coaster.position.set(-2.05, 0.005, -0.85);
  group.add(coaster);

  const glassGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.22, 24, 1, true);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8dce4,
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.set(-2.05, 0.12, -0.85);
  group.add(glass);

  const glassBottomGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.03, 24);
  const glassBottom = new THREE.Mesh(glassBottomGeo, glassMat);
  glassBottom.position.set(-2.05, 0.025, -0.85);
  group.add(glassBottom);

  return { group, feltMesh };
}

export function buildDeckStack(maxAnisotropy: number): {
  group: THREE.Group;
  stackMesh: THREE.Mesh;
  topCardHitbox: THREE.Mesh;
  leftHalf: THREE.Mesh;
  rightHalf: THREE.Mesh;
  riffleCards: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const backTex = createVantablackBackTexture(maxAnisotropy);

  const bodyGeo = new THREE.BoxGeometry(CARD_WIDTH, 0.13, CARD_DEPTH);
  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x0c0c0f,
    roughness: 0.92,
    metalness: 0.04,
  });
  const vantaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: backTex,
    roughness: 0.98,
    metalness: 0.0,
    envMapIntensity: 0.03,
  });

  const deckMats = [sideMat, sideMat, vantaMat, sideMat, sideMat, sideMat];

  const stackMesh = new THREE.Mesh(bodyGeo, deckMats);
  stackMesh.position.y = 0.065;
  stackMesh.castShadow = true;
  stackMesh.receiveShadow = true;
  stackMesh.layers.enable(1);
  stackMesh.userData = { interactType: 'deckTop' };
  group.add(stackMesh);

  // Two split half-stacks for 3D riffle shuffle animation
  const halfGeo = new THREE.BoxGeometry(CARD_WIDTH, 0.065, CARD_DEPTH);
  const leftHalf = new THREE.Mesh(halfGeo, deckMats);
  leftHalf.position.set(0, 0.0325, 0);
  leftHalf.castShadow = true;
  leftHalf.visible = false;
  group.add(leftHalf);

  const rightHalf = new THREE.Mesh(halfGeo, deckMats);
  rightHalf.position.set(0, 0.0975, 0);
  rightHalf.castShadow = true;
  rightHalf.visible = false;
  group.add(rightHalf);

  // 8 fluttering cards used during the riffle shuffle
  const cardGeo = new THREE.BoxGeometry(CARD_WIDTH * 0.96, 0.008, CARD_DEPTH * 0.96);
  const riffleCards: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(cardGeo, deckMats);
    m.visible = false;
    m.castShadow = true;
    group.add(m);
    riffleCards.push(m);
  }

  // Subtle top card plate for Flashlight / Betting-shuffle raycast + hover lift
  const topGeo = new THREE.BoxGeometry(CARD_WIDTH, CARD_HEIGHT, CARD_DEPTH);
  const topCardHitbox = new THREE.Mesh(topGeo, [
    sideMat,
    sideMat,
    vantaMat.clone(),
    sideMat,
    sideMat,
    sideMat,
  ]);
  topCardHitbox.position.y = 0.136;
  topCardHitbox.layers.enable(1);
  topCardHitbox.userData = { interactType: 'deckTop' };
  group.add(topCardHitbox);

  const shadow = createContactShadow(CARD_WIDTH * 1.35, CARD_DEPTH * 1.25, 0.5);
  shadow.position.y = 0.004;
  group.add(shadow);

  return { group, stackMesh, topCardHitbox, leftHalf, rightHalf, riffleCards };
}

export function buildCardGroup(
  card: Card,
  maxAnisotropy: number,
  interactMeta?: { interactType: string; cardId: string },
): THREE.Group {
  const group = new THREE.Group();

  const faceTex = createCardFaceTexture(
    card.rank,
    card.suit,
    card.hasLabelA,
    maxAnisotropy,
  );
  const backTex = createVantablackBackTexture(maxAnisotropy);

  const edgeMat = new THREE.MeshStandardMaterial({
    color: card.isBlind ? 0x09090b : 0xc8c2b6,
    roughness: 0.85,
    metalness: 0.02,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: faceTex,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.15,
  });
  // Vantablack back absorbs 99.965% light
  const backMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: backTex,
    roughness: 0.99,
    metalness: 0.0,
    envMapIntensity: 0.02,
  });

  const geo = new THREE.BoxGeometry(CARD_WIDTH, CARD_HEIGHT, CARD_DEPTH);
  // +Y (index 2) is face, -Y (index 3) is Vantablack back. When blind, card rotates Z = PI so -Y faces up!
  const mesh = new THREE.Mesh(geo, [
    edgeMat,
    edgeMat,
    faceMat,
    backMat,
    edgeMat,
    edgeMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.layers.enable(1);
  if (interactMeta) {
    mesh.userData = { ...interactMeta };
    // Slightly larger flat hit pad so oblique clicks on card borders never miss
    const hitPadGeo = new THREE.BoxGeometry(
      CARD_WIDTH * 1.08,
      0.036,
      CARD_DEPTH * 1.06,
    );
    const hitPadMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitPad = new THREE.Mesh(hitPadGeo, hitPadMat);
    hitPad.layers.enable(1);
    hitPad.userData = { ...interactMeta };
    group.add(hitPad);
  }
  group.add(mesh);

  const shadow = createContactShadow(CARD_WIDTH * 1.25, CARD_DEPTH * 1.18, 0.34);
  shadow.position.y = -0.004;
  group.add(shadow);

  return group;
}

export function buildChipMesh(
  tone: 'ivory' | 'obsidian' | 'soul',
  radius = 0.115,
): THREE.Group {
  const group = new THREE.Group();
  const h = 0.026;

  const baseColor =
    tone === 'ivory' ? 0xd9d4c7 : tone === 'soul' ? 0x16161b : 0x26282e;
  const trimColor =
    tone === 'ivory' ? 0x2a2a30 : tone === 'soul' ? 0xc8c2b4 : 0x9b9588;

  const bodyGeo = new THREE.CylinderGeometry(radius, radius, h, 24);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.42,
    metalness: tone === 'soul' ? 0.55 : 0.25,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Recessed metallic inlay ring on top
  const ringGeo = new THREE.RingGeometry(radius * 0.56, radius * 0.72, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.24,
    metalness: 0.85,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = h + 0.001;
  group.add(ring);

  // Center detail
  const centerGeo = new THREE.CircleGeometry(radius * 0.32, 20);
  centerGeo.rotateX(-Math.PI / 2);
  const center = new THREE.Mesh(centerGeo, ringMat);
  center.position.y = h + 0.0012;
  group.add(center);

  return group;
}

/**
 * Builds composite 3–8 part 3D models for the 5 tabletop tools.
 * Bottom-center pivot at y = 0 so they rest flush on the table felt.
 */
export function buildTabletopItemModel(
  itemId: ItemId,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { interactType: 'item', itemId };

  const registerRaycast = (root: THREE.Object3D) => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.layers.enable(1);
        obj.userData = { interactType: 'item', itemId };
      }
    });
  };

  if (itemId === 'flashlight') {
    // 5-part tactile anodized metal & brass flashlight lying on felt
    const metalDark = new THREE.MeshStandardMaterial({
      color: 0x1c1e24,
      roughness: 0.42,
      metalness: 0.82,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0x9e8b6a,
      roughness: 0.22,
      metalness: 0.92,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6edf5,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.75,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 1,
      emissive: 0xfff3d6,
      emissiveIntensity: 0.25,
    });

    const sub = new THREE.Group();
    // Main handle barrel
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.054, 0.38, 20),
      metalDark,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.068, 0.04);
    barrel.castShadow = true;
    sub.add(barrel);

    // Flared head
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.06, 0.13, 20),
      metalDark,
    );
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.082, -0.19);
    head.castShadow = true;
    sub.add(head);

    // Brass collar bezel
    const bezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.078, 0.008, 10, 24),
      brassMat,
    );
    bezel.position.set(0, 0.082, -0.255);
    sub.add(bezel);

    // Optical glass lens
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.072, 20),
      lensMat,
    );
    lens.rotation.y = Math.PI;
    lens.position.set(0, 0.082, -0.256);
    sub.add(lens);

    // Brass toggle switch
    const sw = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.018, 0.045),
      brassMat,
    );
    sw.position.set(0, 0.128, -0.04);
    sub.add(sw);

    sub.rotation.y = -0.22;
    group.add(sub);

    const shadow = createContactShadow(0.32, 0.65, 0.45);
    shadow.position.y = 0.004;
    group.add(shadow);
  } else if (itemId === 'labelA') {
    // 4-part embossed "A" Label Sticker pad
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x18181d,
      roughness: 0.72,
      metalness: 0.15,
    });
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.016, 0.44),
      trayMat,
    );
    tray.position.y = 0.008;
    tray.castShadow = true;
    group.add(tray);

    // Sticker canvas texture
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 300;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ede8dc';
    ctx.fillRect(0, 0, 256, 300);
    ctx.strokeStyle = '#18181c';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, 224, 268);
    ctx.fillStyle = '#141418';
    ctx.font = '600 156px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 128, 152);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;

    const stickerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.62,
      metalness: 0.02,
    });
    const sheet1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.012, 0.36),
      stickerMat,
    );
    sheet1.position.y = 0.022;
    group.add(sheet1);

    const sheet2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.008, 0.34),
      stickerMat,
    );
    sheet2.position.set(0.01, 0.034, -0.01);
    sheet2.rotation.y = 0.09;
    sheet2.rotation.z = -0.03;
    sheet2.castShadow = true;
    group.add(sheet2);

    const shadow = createContactShadow(0.46, 0.54, 0.42);
    shadow.position.y = 0.004;
    group.add(shadow);
  } else if (itemId === 'whiteCard') {
    // 4-part Pure White Card (98.1% reflectance) on a dark obsidian cradle
    const cradleMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b0e,
      roughness: 0.45,
      metalness: 0.6,
    });
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.024, 0.24),
      cradleMat,
    );
    base.position.y = 0.012;
    base.castShadow = true;
    group.add(base);

    const backSupport = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.024),
      cradleMat,
    );
    backSupport.position.set(0, 0.08, -0.06);
    backSupport.rotation.x = -0.35;
    group.add(backSupport);

    const whiteTex = createPureWhiteCardTexture(maxAnisotropy);
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: whiteTex,
      roughness: 0.85,
      metalness: 0.0,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
    });
    const cardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.5, 0.012),
      whiteMat,
    );
    cardMesh.position.set(0, 0.24, 0.01);
    cardMesh.rotation.x = -0.35;
    cardMesh.castShadow = true;
    group.add(cardMesh);
    group.rotation.y = 0.34;

    const shadow = createContactShadow(0.56, 0.42, 0.45);
    shadow.position.y = 0.004;
    group.add(shadow);
  } else if (itemId === 'substituteTicket') {
    // 4-part Engraved Substitute Ticket voucher with seal
    const c = document.createElement('canvas');
    c.width = 360;
    c.height = 200;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ddd7ca';
    ctx.fillRect(0, 0, 360, 200);
    ctx.strokeStyle = '#222226';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 336, 176);
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(265, 16);
    ctx.lineTo(265, 184);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#18181c';
    ctx.font = '600 26px "Cinzel", Georgia, serif';
    ctx.fillText('SUBSTITUTE', 34, 82);
    ctx.font = '500 18px "Cinzel", Georgia, serif';
    ctx.fillText('NO. 09965', 34, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;

    const ticketMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.72,
      metalness: 0.06,
    });
    const voucher = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.014, 0.26),
      ticketMat,
    );
    voucher.position.y = 0.009;
    voucher.rotation.y = 0.12;
    voucher.castShadow = true;
    group.add(voucher);

    // Metallic wax/foil seal on stub
    const sealMat = new THREE.MeshStandardMaterial({
      color: 0x7d7463,
      roughness: 0.25,
      metalness: 0.85,
    });
    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.052, 0.012, 20),
      sealMat,
    );
    seal.position.set(0.14, 0.02, -0.01);
    group.add(seal);

    const shadow = createContactShadow(0.56, 0.36, 0.4);
    shadow.position.y = 0.004;
    group.add(shadow);
  } else {
    // soulChip: 4-part heavy sculpted obsidian & silver Soul Chip
    const chip = buildChipMesh('soul', 0.17);
    chip.scale.set(1, 1.35, 1);
    group.add(chip);

    // Subtle crescent inlay raised on top
    const crescentMat = new THREE.MeshStandardMaterial({
      color: 0xe6e0d4,
      roughness: 0.22,
      metalness: 0.88,
      emissive: 0xe6e0d4,
      emissiveIntensity: 0.08,
    });
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.008, 10, 24, Math.PI * 1.4),
      crescentMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    const shadow = createContactShadow(0.44, 0.44, 0.48);
    shadow.position.y = 0.004;
    group.add(shadow);
  }

  // Tightly fitted invisible raycast proxy box per item so hovering/clicking is crisp without overlapping neighbors
  const proxyDims: Record<
    ItemId,
    { w: number; h: number; d: number; y: number; rotY?: number }
  > = {
    flashlight: { w: 0.24, h: 0.14, d: 0.48, y: 0.07, rotY: -0.22 },
    labelA: { w: 0.38, h: 0.08, d: 0.46, y: 0.04 },
    whiteCard: { w: 0.44, h: 0.36, d: 0.36, y: 0.18 },
    substituteTicket: { w: 0.48, h: 0.08, d: 0.28, y: 0.04 },
    soulChip: { w: 0.36, h: 0.08, d: 0.36, y: 0.04 },
  };
  const pd = proxyDims[itemId];
  const proxyGeo = new THREE.BoxGeometry(pd.w, pd.h, pd.d);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = new THREE.Mesh(proxyGeo, proxyMat);
  proxy.position.y = pd.y;
  if (pd.rotY) proxy.rotation.y = pd.rotY;
  group.add(proxy);

  registerRaycast(group);
  return group;
}

export interface OpponentRig {
  root: THREE.Group;
  bodyPlane: THREE.Mesh;
  handGroup: THREE.Group;
  setStage: (stage: number, maxAnisotropy: number) => void;
  setSoulRatio: (ratio: number) => void;
}

export function buildOpponentRig(
  stage: number,
  maxAnisotropy: number,
): OpponentRig {
  const root = new THREE.Group();

  // Realistic outline-only gentleman in top hat & suit floating silently in darkness (zero solid chair or fills)
  const portraitTex = createOpponentPortraitTexture(stage, maxAnisotropy);
  const bodyGeo = new THREE.PlaneGeometry(1.62, 2.16);
  const bodyMat = new THREE.MeshBasicMaterial({
    map: portraitTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bodyPlane = new THREE.Mesh(bodyGeo, bodyMat);
  bodyPlane.position.set(0, 0.66, 0);
  bodyPlane.renderOrder = 2;
  root.add(bodyPlane);

  // Articulated realistic outline-only hand hovering above the far table edge for card-deal gestures
  const handGroup = new THREE.Group();
  handGroup.position.set(0.58, 0.14, 0.42);
  const handTex = createOutlineHandTexture(maxAnisotropy);
  const handMat = new THREE.MeshBasicMaterial({
    map: handTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const handPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.4),
    handMat,
  );
  handPlane.rotation.x = -Math.PI / 2.6;
  handPlane.renderOrder = 3;
  handGroup.add(handPlane);
  root.add(handGroup);

  const setStage = (newStage: number, aniso: number) => {
    const tex = createOpponentPortraitTexture(newStage, aniso);
    bodyMat.map = tex;
    bodyMat.needsUpdate = true;
  };

  const setSoulRatio = (ratio: number) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    bodyMat.opacity = 0.32 + clamped * 0.64;
    handMat.opacity = 0.32 + clamped * 0.6;
  };

  return { root, bodyPlane, handGroup, setStage, setSoulRatio };
}
