import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Card, GameState, ItemId } from '../game/types';
import { isWinOutcome, ITEM_CATALOG } from '../game/rules';
import {
  buildCardGroup,
  buildCardTable,
  buildChipMesh,
  buildDeckStack,
  buildOpponentRig,
  buildTabletopItemModel,
  OpponentRig,
} from './models';

export interface TableSceneCallbacks {
  onClickItem: (itemId: ItemId) => void;
  onClickCardTarget: (
    target: 'playerBlind' | 'dealerBlind' | 'deckTop' | { playerCardId: string },
  ) => void;
  onClickDeckShuffle: () => void;
  onHoverChange: (
    hover: { label: string; subLabel: string; x: number; y: number } | null,
  ) => void;
}

interface AnimatedCardEntry {
  card: Card;
  group: THREE.Group;
  targetPos: THREE.Vector3;
  targetRotX: number;
  targetRotY: number;
  targetRotZ: number;
  targetScale: number;
  peekTimer: number;
  punchTimer: number;
}

interface ArcAnimation {
  object: THREE.Object3D;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  arcHeight: number;
  elapsed: number;
  duration: number;
  delay: number;
  spinY: number;
  spinX: number;
  startScale: number;
  endScale: number;
  removeOnFinish: boolean;
  fadeMat?: THREE.Material | null;
}

const _mouseVec = new THREE.Vector2();
const _projVec = new THREE.Vector3();
const _tempVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export class TableScene {
  private container: HTMLElement;
  private callbacks: TableSceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster: THREE.Raycaster;

  private mainSpot: THREE.SpotLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private flashSpot: THREE.SpotLight;
  private flashBeamCone: THREE.Mesh;
  private flashBeamMat: THREE.MeshBasicMaterial;
  private flashBeamTimer = 0;
  private flashBeamSourcePos = new THREE.Vector3(-1.48, 0.1, 0.3);
  private flashBeamTargetPos = new THREE.Vector3(0, 0.18, -0.14);
  private flashMoveFlashlight = false;
  private whiteFlashIntensity = 0;

  private opponentRig: OpponentRig;
  private deckGroup: THREE.Group;
  private deckStackMesh: THREE.Mesh;
  private deckTopHitbox: THREE.Mesh;
  private deckLeftHalf: THREE.Mesh;
  private deckRightHalf: THREE.Mesh;
  private deckRiffleCards: THREE.Mesh[];
  private shuffleTimer = 0;
  private readonly shuffleDuration = 0.9;

  private itemGroups: Record<ItemId, THREE.Group>;
  private itemBasePositions: Record<ItemId, THREE.Vector3> = {
    flashlight: new THREE.Vector3(-1.48, 0.0, 0.3),
    labelA: new THREE.Vector3(-1.32, 0.0, 0.78),
    whiteCard: new THREE.Vector3(-1.84, 0.0, 0.84),
    substituteTicket: new THREE.Vector3(1.36, 0.0, 0.44),
    soulChip: new THREE.Vector3(1.64, 0.0, 0.92),
  };
  private itemBaseRotationsY: Record<ItemId, number> = {
    flashlight: 0,
    labelA: 0,
    whiteCard: 0.34,
    substituteTicket: 0,
    soulChip: 0,
  };

  private playerCardMap = new Map<string, AnimatedCardEntry>();
  private dealerCardMap = new Map<string, AnimatedCardEntry>();
  private playerChipsGroup = new THREE.Group();
  private betChipsGroup = new THREE.Group();
  private opponentChipsGroup = new THREE.Group();
  private opponentSoulGroup = new THREE.Group();
  private activeBetToolsGroup = new THREE.Group();
  private opponentActiveToolsGroup = new THREE.Group();
  private effectsGroup = new THREE.Group();

  private arcAnimations: ArcAnimation[] = [];
  private shockwaveRings: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    elapsed: number;
    duration: number;
  }> = [];

  private currentState: GameState | null = null;
  private isTitleMode = true;
  private hoveredKey: string | null = null;
  private pointerNdcX = 0;
  private pointerNdcY = 0;
  private lastRaycastMs = 0;

  // Previous snapshot tracking for triggering chip, shuffle & item animations
  private lastShuffleCount = 1;
  private lastBetCount = 0;
  private lastPlayerChips = 100;
  private lastOpponentChips = 100;
  private lastOpponentSoul = -1;
  private lastDealerCount = 0;
  private lastTotalRounds = 0;
  private lastSubTicketActive = false;
  private lastSoulChipActive = false;
  private lastOppSubTicketActive = false;
  private lastOppSoulChipActive = false;

  private lastTimeMs = performance.now();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;
  private dealerGestureTimer = 0;

  private labelATex: THREE.CanvasTexture;
  private whiteCardTex: THREE.CanvasTexture;

  constructor(container: HTMLElement, callbacks: TableSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030304);
    this.scene.fog = new THREE.FogExp2(0x030304, 0.09);

    // Studio environment reflection for brushed brass, glass & obsidian chips
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 40);
    this.camera.position.set(0, 2.28, 3.34);
    this.camera.lookAt(0, 0.22, -0.45);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    // 3-Point Dim Parlor Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x738096, 0x0a0a0d, 0.55);
    this.scene.add(this.hemiLight);

    this.mainSpot = new THREE.SpotLight(
      0xf5ede0,
      68,
      16,
      Math.PI / 3.8,
      0.65,
      1.35,
    );
    this.mainSpot.position.set(0.15, 4.4, 0.35);
    this.mainSpot.target.position.set(0, 0, -0.15);
    this.mainSpot.castShadow = !this.isSoftwareGl;
    this.mainSpot.shadow.mapSize.set(1024, 1024);
    this.mainSpot.shadow.bias = -0.0005;
    this.mainSpot.shadow.normalBias = 0.02;
    this.scene.add(this.mainSpot);
    this.scene.add(this.mainSpot.target);

    this.rimLight = new THREE.DirectionalLight(0xb2c0d4, 0.65);
    this.rimLight.position.set(-2.5, 2.8, -3.5);
    this.scene.add(this.rimLight);

    // Flashlight beam spotlight + volumetric-style translucent light cone
    this.flashSpot = new THREE.SpotLight(
      0xfff6e2,
      0,
      8,
      Math.PI / 13,
      0.45,
      1.1,
    );
    this.flashSpot.position.set(-1.35, 1.45, 0.55);
    this.scene.add(this.flashSpot);
    this.scene.add(this.flashSpot.target);

    const coneGeo = new THREE.ConeGeometry(0.28, 1.0, 20, 1, true);
    coneGeo.translate(0, -0.5, 0);
    coneGeo.rotateX(Math.PI / 2);
    this.flashBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3d4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.flashBeamCone = new THREE.Mesh(coneGeo, this.flashBeamMat);
    this.flashBeamCone.visible = false;
    this.scene.add(this.flashBeamCone);

    // Table & room
    const { group: tableGroup } = buildCardTable(maxAniso);
    this.scene.add(tableGroup);

    // Center deck with animated halves + riffle cards
    const deck = buildDeckStack(maxAniso);
    this.deckGroup = deck.group;
    this.deckStackMesh = deck.stackMesh;
    this.deckTopHitbox = deck.topCardHitbox;
    this.deckLeftHalf = deck.leftHalf;
    this.deckRightHalf = deck.rightHalf;
    this.deckRiffleCards = deck.riffleCards;
    this.deckGroup.position.set(0, 0, -0.14);
    this.scene.add(this.deckGroup);

    // Monochrome line-art opponent across the table
    this.opponentRig = buildOpponentRig(1, maxAniso);
    this.opponentRig.root.position.set(0, 0.02, -2.06);
    this.scene.add(this.opponentRig.root);

    // Chip & active bet groups
    this.scene.add(this.playerChipsGroup);
    this.scene.add(this.betChipsGroup);
    this.scene.add(this.opponentChipsGroup);
    this.scene.add(this.opponentSoulGroup);
    this.scene.add(this.activeBetToolsGroup);
    this.scene.add(this.opponentActiveToolsGroup);
    this.scene.add(this.effectsGroup);

    // 5 Tabletop Items placed strictly to the left & right of player's cards
    this.itemGroups = {
      flashlight: buildTabletopItemModel('flashlight', maxAniso, this.isSoftwareGl),
      labelA: buildTabletopItemModel('labelA', maxAniso, this.isSoftwareGl),
      whiteCard: buildTabletopItemModel('whiteCard', maxAniso, this.isSoftwareGl),
      substituteTicket: buildTabletopItemModel(
        'substituteTicket',
        maxAniso,
        this.isSoftwareGl,
      ),
      soulChip: buildTabletopItemModel('soulChip', maxAniso, this.isSoftwareGl),
    };

    (Object.keys(this.itemGroups) as ItemId[]).forEach((id) => {
      const g = this.itemGroups[id];
      g.position.copy(this.itemBasePositions[id]);
      this.scene.add(g);
    });

    this.labelATex = this.createLabelATexture(maxAniso);
    this.whiteCardTex = this.createWhiteCardFxTexture(maxAniso);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  private createLabelATexture(maxAnisotropy: number): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 300;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ede8dc';
    ctx.fillRect(0, 0, 256, 300);
    ctx.strokeStyle = '#18181c';
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, 224, 268);
    ctx.fillStyle = '#141418';
    ctx.font = '600 156px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 128, 152);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  private createWhiteCardFxTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 360;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 360);
    ctx.strokeStyle = '#dcdcdc';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 220, 324);
    ctx.beginPath();
    ctx.arc(128, 180, 44, 0, Math.PI * 2);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('click', this.onCanvasClick);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private updateMouseFromEvent(e: PointerEvent | MouseEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerNdcX = _mouseVec.x;
    this.pointerNdcY = _mouseVec.y;
  }

  private getInteractables(): {
    cardTargets: THREE.Object3D[];
    itemTargets: THREE.Object3D[];
  } {
    const cardTargets: THREE.Object3D[] = [];
    const itemTargets: THREE.Object3D[] = [];
    const state = this.currentState;
    if (!state || this.isTitleMode) return { cardTargets, itemTargets };

    if (state.phase === 'betting') {
      cardTargets.push(this.deckTopHitbox);
    }

    // Targeting mode valid card/deck targets (checked first so items never swallow card clicks)
    if (state.phase === 'targeting') {
      if (state.targetingMode === 'flashlight') {
        cardTargets.push(this.deckTopHitbox);
        this.playerCardMap.forEach((entry) => {
          if (entry.card.isBlind) cardTargets.push(entry.group);
        });
        this.dealerCardMap.forEach((entry) => {
          if (entry.card.isBlind) cardTargets.push(entry.group);
        });
      } else if (state.targetingMode === 'labelA') {
        this.playerCardMap.forEach((entry) => {
          cardTargets.push(entry.group);
        });
      }
    }

    // Usable tabletop items
    (Object.keys(this.itemGroups) as ItemId[]).forEach((id) => {
      const count = state.inventory[id];
      const meta = ITEM_CATALOG[id];
      const usableNow =
        count > 0 &&
        (meta.usablePhases.includes(state.phase as 'betting' | 'playerTurn') ||
          (state.phase === 'targeting' &&
            (id === 'flashlight' || id === 'labelA' || id === 'whiteCard')));
      if (usableNow) {
        itemTargets.push(this.itemGroups[id]);
      }
    });

    return { cardTargets, itemTargets };
  }

  private raycastTargets(): THREE.Intersection[] {
    const { cardTargets, itemTargets } = this.getInteractables();
    if (cardTargets.length > 0) {
      const cardHits = this.raycaster.intersectObjects(cardTargets, true);
      if (cardHits.length > 0) return cardHits;
    }
    if (itemTargets.length > 0) {
      return this.raycaster.intersectObjects(itemTargets, true);
    }
    return [];
  }

  private onPointerMove = (e: PointerEvent): void => {
    this.updateMouseFromEvent(e);
    const now = performance.now();
    if (now - this.lastRaycastMs < 40) return;
    this.lastRaycastMs = now;

    this.raycaster.setFromCamera(_mouseVec, this.camera);
    const hits = this.raycastTargets();
    if (hits.length > 0) {
      const hitObj = hits[0].object;
      const data = hitObj.userData;
      const key =
        data.interactType === 'item'
          ? `item:${data.itemId}`
          : data.interactType === 'deckTop'
            ? 'deckTop'
            : `card:${data.cardId}`;

      this.hoveredKey = key;
      this.renderer.domElement.style.cursor = 'pointer';

      _projVec.copy(hits[0].point).project(this.camera);
      const rect = this.renderer.domElement.getBoundingClientRect();
      const sx = ((_projVec.x + 1) / 2) * rect.width;
      const sy = ((-_projVec.y + 1) / 2) * rect.height;

      if (data.interactType === 'item') {
        const meta = ITEM_CATALOG[data.itemId as ItemId];
        const count = this.currentState?.inventory[data.itemId as ItemId] ?? 0;
        this.callbacks.onHoverChange({
          label: `${meta.nameJa} (${count})`,
          subLabel: meta.shortDesc,
          x: sx,
          y: sy,
        });
      } else if (data.interactType === 'deckTop') {
        const isBetting = this.currentState?.phase === 'betting';
        this.callbacks.onHoverChange({
          label: isBetting ? '中央の山札' : '山札の一番上',
          subLabel: isBetting
            ? 'クリックして山札をシャッフルする'
            : '懐中電灯で照らして次の札を確認する',
          x: sx,
          y: sy,
        });
      } else if (data.interactType === 'dealerBlind') {
        this.callbacks.onHoverChange({
          label: '相手の伏せ札',
          subLabel: '懐中電灯で正体を照らす',
          x: sx,
          y: sy,
        });
      } else if (data.interactType === 'playerCard') {
        const isFlash = this.currentState?.targetingMode === 'flashlight';
        this.callbacks.onHoverChange({
          label: isFlash ? '自分の伏せ札' : '手札のカード',
          subLabel: isFlash
            ? '懐中電灯で自分の伏せ札を確認する'
            : '「A」のレッテルを貼り付けて値をエースに書き換える',
          x: sx,
          y: sy,
        });
      }
    } else if (this.hoveredKey !== null) {
      this.hoveredKey = null;
      this.renderer.domElement.style.cursor = 'default';
      this.callbacks.onHoverChange(null);
    }
  };

  private onCanvasClick = (e: MouseEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_mouseVec, this.camera);
    const hits = this.raycastTargets();
    if (hits.length === 0) return;

    const data = hits[0].object.userData;
    this.hoveredKey = null;
    this.renderer.domElement.style.cursor = 'default';
    this.callbacks.onHoverChange(null);

    if (data.interactType === 'item' && data.itemId) {
      this.callbacks.onClickItem(data.itemId as ItemId);
    } else if (data.interactType === 'deckTop') {
      if (this.currentState?.phase === 'betting') {
        this.callbacks.onClickDeckShuffle();
      } else {
        this.callbacks.onClickCardTarget('deckTop');
      }
    } else if (data.interactType === 'dealerBlind') {
      this.callbacks.onClickCardTarget('dealerBlind');
    } else if (data.interactType === 'playerCard') {
      if (this.currentState?.targetingMode === 'flashlight') {
        this.callbacks.onClickCardTarget('playerBlind');
      } else if (this.currentState?.targetingMode === 'labelA' && data.cardId) {
        this.callbacks.onClickCardTarget({ playerCardId: data.cardId });
      }
    }
  };

  public triggerDeckShuffle(): void {
    this.shuffleTimer = this.shuffleDuration;
  }

  public triggerWhiteCardFlash(source: 'player' | 'opponent' = 'player'): void {
    this.whiteFlashIntensity = 1.0;

    // 1. Flying white card rising to center and dissolving in bright light
    const cardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.whiteCardTex,
      transparent: true,
      opacity: 0.96,
    });
    const whiteCardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.58, 0.012),
      cardMat,
    );
    const start =
      source === 'player'
        ? new THREE.Vector3(-1.84, 0.25, 0.84)
        : new THREE.Vector3(0, 0.3, -1.4);
    const end =
      source === 'player'
        ? new THREE.Vector3(0, 0.54, 0.1)
        : new THREE.Vector3(0, 0.54, -0.2);

    whiteCardMesh.position.copy(start);
    whiteCardMesh.rotation.x = -0.55;
    this.effectsGroup.add(whiteCardMesh);
    this.arcAnimations.push({
      object: whiteCardMesh,
      startPos: start,
      endPos: end,
      arcHeight: 0.28,
      elapsed: 0,
      duration: 0.72,
      delay: 0,
      spinY: Math.PI * 0.5,
      spinX: 0,
      startScale: 0.85,
      endScale: 1.18,
      removeOnFinish: true,
      fadeMat: cardMat,
    });

    // 2. Expanding pure-white shockwave ring across the table
    const ringGeo = new THREE.RingGeometry(0.18, 0.26, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 0.025, source === 'player' ? 0.1 : -0.2);
    this.effectsGroup.add(ring);
    this.shockwaveRings.push({
      mesh: ring,
      mat: ringMat,
      elapsed: 0,
      duration: 0.78,
    });
  }

  public triggerFlashlightBeam(
    target: 'playerBlind' | 'dealerBlind' | 'deckTop',
    source: 'player' | 'opponent' = 'player',
  ): void {
    this.flashBeamTimer = source === 'player' ? 2.6 : 1.5;
    this.flashMoveFlashlight = source === 'player';

    if (target === 'deckTop') {
      this.flashBeamTargetPos.set(0, 0.16, -0.14);
    } else if (target === 'dealerBlind') {
      const firstDealer = this.dealerCardMap.values().next().value as
        | AnimatedCardEntry
        | undefined;
      if (firstDealer) {
        this.flashBeamTargetPos.copy(firstDealer.targetPos);
      } else {
        this.flashBeamTargetPos.set(-0.32, 0.02, -1.0);
      }
    } else {
      const firstPlayer = this.playerCardMap.values().next().value as
        | AnimatedCardEntry
        | undefined;
      if (firstPlayer) {
        this.flashBeamTargetPos.copy(firstPlayer.targetPos);
      } else {
        this.flashBeamTargetPos.set(-0.32, 0.02, 0.68);
      }
    }

    if (source === 'opponent') {
      this.flashBeamSourcePos.set(0.45, 0.56, -1.42);
    } else {
      this.flashBeamSourcePos.set(-0.68, 0.52, 0.28);
    }

    this.flashSpot.position.copy(this.flashBeamSourcePos).add(new THREE.Vector3(0, 0.45, 0));
    this.flashSpot.target.position.copy(this.flashBeamTargetPos);
    this.flashSpot.target.updateMatrixWorld();
  }

  public triggerLabelAAnimation(
    cardId: string,
    source: 'player' | 'opponent' = 'player',
  ): void {
    const map = source === 'player' ? this.playerCardMap : this.dealerCardMap;
    const entry = map.get(cardId);
    const endPos = entry
      ? entry.targetPos.clone().add(new THREE.Vector3(0, 0.03, 0))
      : new THREE.Vector3(0, 0.04, source === 'player' ? 0.68 : -1.0);

    const startPos =
      source === 'player'
        ? this.itemBasePositions.labelA.clone().add(new THREE.Vector3(0, 0.06, 0))
        : new THREE.Vector3(0.58, 0.28, -1.55);

    const stickerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.labelATex,
      roughness: 0.45,
      metalness: 0.05,
      transparent: true,
      opacity: 1,
    });
    const sticker = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.008, 0.32),
      stickerMat,
    );
    sticker.position.copy(startPos);
    this.effectsGroup.add(sticker);

    this.arcAnimations.push({
      object: sticker,
      startPos,
      endPos,
      arcHeight: 0.42,
      elapsed: 0,
      duration: 0.46,
      delay: 0,
      spinY: Math.PI * 2,
      spinX: 0,
      startScale: 1.0,
      endScale: 0.92,
      removeOnFinish: true,
      fadeMat: stickerMat,
    });

    if (entry) {
      entry.punchTimer = 0.45;
    }
  }

  private spawnArcMesh(
    mesh: THREE.Object3D,
    startPos: THREE.Vector3,
    endPos: THREE.Vector3,
    opts: {
      arcHeight?: number;
      duration?: number;
      delay?: number;
      spinY?: number;
      startScale?: number;
      endScale?: number;
      removeOnFinish?: boolean;
      parent?: THREE.Group;
      fadeMat?: THREE.Material | null;
    } = {},
  ): void {
    const parent = opts.parent ?? this.effectsGroup;
    mesh.position.copy(startPos);
    if (opts.startScale !== undefined) {
      mesh.scale.setScalar(opts.startScale);
    }
    parent.add(mesh);
    this.arcAnimations.push({
      object: mesh,
      startPos: startPos.clone(),
      endPos: endPos.clone(),
      arcHeight: opts.arcHeight ?? 0.24,
      elapsed: 0,
      duration: opts.duration ?? 0.42,
      delay: opts.delay ?? 0,
      spinY: opts.spinY ?? Math.PI,
      spinX: 0,
      startScale: opts.startScale ?? 1,
      endScale: opts.endScale ?? 1,
      removeOnFinish: opts.removeOnFinish ?? true,
      fadeMat: opts.fadeMat ?? null,
    });
  }

  public syncState(state: GameState, isTitleMode: boolean): void {
    const prevStage = this.currentState?.stage ?? 1;
    const prevPhase = this.currentState?.phase ?? 'betting';
    this.currentState = state;
    this.isTitleMode = isTitleMode;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    if (state.stage !== prevStage) {
      this.opponentRig.setStage(state.stage, maxAniso);
    }
    this.opponentRig.setSoulRatio(
      state.opponentSoul / Math.max(1, state.opponentMaxSoul),
    );

    if (state.dealerHand.length > this.lastDealerCount) {
      this.dealerGestureTimer = 0.65;
    }
    this.lastDealerCount = state.dealerHand.length;

    // Trigger 3D deck shuffle animation whenever shuffleCount increases
    if (state.shuffleCount > this.lastShuffleCount) {
      this.lastShuffleCount = state.shuffleCount;
      this.triggerDeckShuffle();
    }

    // Trigger opponent Soul token shatter/fade if opponent lost Soul
    if (this.lastOpponentSoul > 0 && state.opponentSoul < this.lastOpponentSoul) {
      const lostCount = this.lastOpponentSoul - state.opponentSoul;
      for (let k = 0; k < lostCount; k++) {
        const idx = state.opponentSoul + k;
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const start = new THREE.Vector3(
          1.12 + col * 0.22,
          0.02,
          -0.98 + row * 0.21,
        );
        const lostToken = buildChipMesh('soul', 0.092);
        this.spawnArcMesh(
          lostToken,
          start,
          new THREE.Vector3(start.x, 0.58, start.z - 0.15),
          {
            arcHeight: 0.12,
            duration: 0.62,
            delay: k * 0.08,
            spinY: Math.PI * 3,
            startScale: 1,
            endScale: 0.08,
            removeOnFinish: true,
          },
        );
      }
    }
    this.lastOpponentSoul = state.opponentSoul;

    // Trigger round-end chip burst animations (win / lose / soul-for-50-chips rescue)
    if (
      state.totalRoundsPlayed > this.lastTotalRounds &&
      prevPhase !== 'roundEnd'
    ) {
      if (isWinOutcome(state.roundOutcome)) {
        const burst = Math.min(8, Math.max(3, Math.ceil(state.currentBet / 15)));
        for (let i = 0; i < burst; i++) {
          const c = buildChipMesh(i % 2 === 0 ? 'ivory' : 'obsidian', 0.11);
          this.spawnArcMesh(
            c,
            new THREE.Vector3(-0.35 + (i % 3) * 0.18, 0.04, -0.58),
            new THREE.Vector3(-0.92, 0.16 + i * 0.02, 1.16),
            {
              arcHeight: 0.34,
              duration: 0.55,
              delay: i * 0.045,
              spinY: Math.PI * 2,
              removeOnFinish: true,
            },
          );
        }
        if (state.lastVictoryLoot) {
          const lootChips = Math.min(
            12,
            Math.max(4, Math.ceil(state.lastVictoryLoot.confiscatedChips / 15)),
          );
          for (let i = 0; i < lootChips; i++) {
            const c = buildChipMesh('obsidian', 0.11);
            this.spawnArcMesh(
              c,
              new THREE.Vector3(-1.15, 0.06 + i * 0.02, -0.92),
              new THREE.Vector3(-1.14, 0.12 + i * 0.02, 1.22),
              {
                arcHeight: 0.42,
                duration: 0.65,
                delay: 0.12 + i * 0.04,
                spinY: Math.PI * 3,
                removeOnFinish: true,
              },
            );
          }
          for (let i = 0; i < 5; i++) {
            const bonusChip = buildChipMesh('ivory', 0.11);
            this.spawnArcMesh(
              bonusChip,
              new THREE.Vector3(-0.92, 0.85, 1.16),
              new THREE.Vector3(-0.92, 0.14 + i * 0.026, 1.16),
              {
                arcHeight: 0.08,
                duration: 0.42,
                delay: 0.35 + i * 0.05,
                spinY: Math.PI,
                removeOnFinish: true,
              },
            );
          }
        }
      } else if (
        state.roundOutcome === 'lose' &&
        !state.substituteTicketActive
      ) {
        const burst = Math.min(7, Math.max(2, Math.ceil(state.currentBet / 15)));
        for (let i = 0; i < burst; i++) {
          const c = buildChipMesh('ivory', 0.11);
          this.spawnArcMesh(
            c,
            new THREE.Vector3(0.86, 0.05 + i * 0.02, 0.54),
            new THREE.Vector3(-1.15, 0.16, -0.92),
            {
              arcHeight: 0.32,
              duration: 0.55,
              delay: i * 0.045,
              spinY: Math.PI * 2,
              removeOnFinish: true,
            },
          );
        }
      }

      if (state.soulRescuedThisRound) {
        const soulToken = buildChipMesh('soul', 0.14);
        this.spawnArcMesh(
          soulToken,
          new THREE.Vector3(0, 0.08, 0.88),
          new THREE.Vector3(-0.92, 0.48, 1.16),
          {
            arcHeight: 0.32,
            duration: 0.68,
            delay: 0.05,
            spinY: Math.PI * 4,
            startScale: 1.15,
            endScale: 0.15,
            removeOnFinish: true,
          },
        );
        for (let i = 0; i < 5; i++) {
          const c = buildChipMesh('ivory', 0.11);
          this.spawnArcMesh(
            c,
            new THREE.Vector3(-0.92, 0.72, 1.16),
            new THREE.Vector3(-0.92, 0.02 + i * 0.026, 1.16),
            {
              arcHeight: 0.06,
              duration: 0.38,
              delay: 0.28 + i * 0.055,
              spinY: Math.PI,
              removeOnFinish: true,
            },
          );
        }
      }
    }
    this.lastTotalRounds = state.totalRoundsPlayed;

    // Sync Tabletop Item visibility
    (Object.keys(this.itemGroups) as ItemId[]).forEach((id) => {
      this.itemGroups[id].visible = state.inventory[id] > 0;
    });

    // Detect newly applied Label A on dealer cards (AI) and animate sticker flight
    state.dealerHand.forEach((card) => {
      const prev = this.dealerCardMap.get(card.id);
      if (prev && !prev.card.hasLabelA && card.hasLabelA) {
        this.triggerLabelAAnimation(card.id, 'opponent');
      }
    });

    // Sync Player Cards (clear above bottom HUD dock)
    this.syncHandCards(
      state.playerHand,
      this.playerCardMap,
      0.68,
      maxAniso,
      'playerCard',
    );

    // Sync Dealer Cards
    this.syncHandCards(
      state.dealerHand,
      this.dealerCardMap,
      -1.0,
      maxAniso,
      'dealerBlind',
    );

    // Sync Chip Stacks & Animated Betting Tools
    this.rebuildChips(state);

    this.lastPlayerChips = state.chips;
    this.lastOpponentChips = state.opponentChips;
  }

  private syncHandCards(
    cards: Card[],
    map: Map<string, AnimatedCardEntry>,
    zPos: number,
    maxAniso: number,
    interactRole: 'playerCard' | 'dealerBlind',
  ): void {
    const activeIds = new Set(cards.map((c) => c.id));

    for (const [id, entry] of map.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        map.delete(id);
      }
    }

    const spacing = Math.min(0.62, 2.4 / Math.max(2, cards.length));
    const startX = -((cards.length - 1) * spacing) / 2;

    cards.forEach((card, i) => {
      const targetX = startX + i * spacing;
      const targetY = 0.015 + i * 0.002;
      const targetRotZ = card.isBlind ? Math.PI : 0;
      const targetRotY = (i - (cards.length - 1) / 2) * -0.035;

      const existing = map.get(card.id);
      if (existing) {
        if (existing.card.hasLabelA !== card.hasLabelA) {
          this.scene.remove(existing.group);
          const rebuilt = buildCardGroup(card, maxAniso, {
            interactType:
              interactRole === 'dealerBlind' && card.isBlind
                ? 'dealerBlind'
                : 'playerCard',
            cardId: card.id,
          });
          rebuilt.position.copy(existing.group.position);
          rebuilt.rotation.copy(existing.group.rotation);
          this.scene.add(rebuilt);
          existing.group = rebuilt;
          existing.punchTimer = 0.35;
        }
        existing.card = card;
        existing.targetPos.set(targetX, targetY, zPos);
        existing.targetRotY = targetRotY;
        existing.targetRotZ = targetRotZ;
        if (card.peekedByFlashlight && existing.peekTimer <= 0) {
          existing.peekTimer = 2.5;
        }
      } else {
        const group = buildCardGroup(card, maxAniso, {
          interactType:
            interactRole === 'dealerBlind' && card.isBlind
              ? 'dealerBlind'
              : 'playerCard',
          cardId: card.id,
        });
        group.position.set(0, 0.22, -0.14);
        group.rotation.set(0, 0, Math.PI);
        this.scene.add(group);

        map.set(card.id, {
          card,
          group,
          targetPos: new THREE.Vector3(targetX, targetY, zPos),
          targetRotX: 0,
          targetRotY,
          targetRotZ,
          targetScale: 1,
          peekTimer: card.peekedByFlashlight ? 2.5 : 0,
          punchTimer: 0,
        });
      }
    });
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      g.remove(g.children[0]);
    }
  }

  private addChipStackTo(
    parent: THREE.Group,
    x: number,
    z: number,
    chipCount: number,
    tone: 'ivory' | 'obsidian' | 'soul',
    animateFromIdx = Number.POSITIVE_INFINITY,
    originPos?: THREE.Vector3,
  ): void {
    const stackH = Math.min(12, Math.max(0, chipCount));
    for (let i = 0; i < stackH; i++) {
      const c = buildChipMesh(tone, 0.11);
      const targetPos = new THREE.Vector3(
        x + Math.sin(i * 2.1) * 0.004,
        0.002 + i * 0.026,
        z + Math.cos(i * 1.7) * 0.004,
      );
      if (i >= animateFromIdx && originPos) {
        this.spawnArcMesh(c, originPos, targetPos, {
          arcHeight: 0.24 + (i - animateFromIdx) * 0.025,
          duration: 0.38,
          delay: (i - animateFromIdx) * 0.045,
          spinY: Math.PI * 1.5,
          removeOnFinish: false,
          parent,
        });
      } else {
        c.position.copy(targetPos);
        parent.add(c);
      }
    }
  }

  private rebuildChips(state: GameState): void {
    // Only remove non-animating chips or rebuild cleanly and animate newly added chips
    this.clearGroup(this.playerChipsGroup);
    this.clearGroup(this.betChipsGroup);
    this.clearGroup(this.opponentChipsGroup);
    this.clearGroup(this.opponentSoulGroup);
    this.clearGroup(this.activeBetToolsGroup);
    this.clearGroup(this.opponentActiveToolsGroup);

    // Prune animations belonging to cleared groups so stale targets don't linger
    this.arcAnimations = this.arcAnimations.filter(
      (a) => a.object.parent === this.effectsGroup || a.object.parent !== null,
    );

    // Player reserve chips (left-front edge)
    const playerStacks = Math.min(24, Math.ceil(state.chips / 10));
    const prevPlayerStacks = Math.min(24, Math.ceil(this.lastPlayerChips / 10));
    const animateReserveFrom =
      playerStacks > prevPlayerStacks ? prevPlayerStacks : Number.POSITIVE_INFINITY;

    this.addChipStackTo(
      this.playerChipsGroup,
      -0.92,
      1.16,
      Math.min(10, playerStacks),
      'ivory',
      animateReserveFrom,
      new THREE.Vector3(-0.92, 0.42, 1.16),
    );
    if (playerStacks > 10) {
      this.addChipStackTo(
        this.playerChipsGroup,
        -1.14,
        1.22,
        playerStacks - 10,
        'obsidian',
      );
    }

    // Active bet stack in the bet ring (x=0.86, z=0.54) with toss-arc animation on increase!
    const betChips =
      state.chips > 0
        ? Math.min(14, Math.max(1, Math.ceil(state.currentBet / 10)))
        : 0;
    const betOrigin = new THREE.Vector3(-0.92, 0.22, 1.16);
    if (betChips > 0) {
      const animateBetFrom =
        betChips > this.lastBetCount
          ? Math.max(0, this.lastBetCount)
          : Number.POSITIVE_INFINITY;
      this.addChipStackTo(
        this.betChipsGroup,
        0.86,
        0.54,
        betChips,
        'ivory',
        animateBetFrom,
        betOrigin,
      );

      // If player lowered the bet, animate returning chip(s) arcing back to reserve
      if (betChips < this.lastBetCount && state.phase === 'betting') {
        const diff = Math.min(4, this.lastBetCount - betChips);
        for (let k = 0; k < diff; k++) {
          const retChip = buildChipMesh('ivory', 0.11);
          this.spawnArcMesh(
            retChip,
            new THREE.Vector3(0.86, 0.06 + betChips * 0.026, 0.54),
            new THREE.Vector3(-0.92, 0.22, 1.16),
            {
              arcHeight: 0.24,
              duration: 0.36,
              delay: k * 0.04,
              spinY: -Math.PI,
              removeOnFinish: true,
            },
          );
        }
      }
    }
    this.lastBetCount = betChips;

    // Opponent chip stacks on far left (x=-1.15, z=-0.92)
    const oppStacks = Math.min(24, Math.ceil(state.opponentChips / 15));
    const prevOppStacks = Math.min(24, Math.ceil(this.lastOpponentChips / 15));
    this.addChipStackTo(
      this.opponentChipsGroup,
      -1.15,
      -0.92,
      Math.min(12, oppStacks),
      'obsidian',
      oppStacks > prevOppStacks ? prevOppStacks : Number.POSITIVE_INFINITY,
      new THREE.Vector3(-1.15, 0.34, -0.92),
    );
    if (oppStacks > 12) {
      this.addChipStackTo(
        this.opponentChipsGroup,
        -1.4,
        -0.84,
        oppStacks - 12,
        'ivory',
      );
    }

    // Opponent Soul tokens arranged cleanly on far right in 2 non-overlapping rows
    for (let i = 0; i < state.opponentSoul; i++) {
      const token = buildChipMesh('soul', 0.092);
      const col = i % 3;
      const row = Math.floor(i / 3);
      token.position.set(1.12 + col * 0.22, 0.002, -0.98 + row * 0.21);
      this.opponentSoulGroup.add(token);
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Player's active Soul Chip with smooth glide from right item mat
    if (state.soulChipActive) {
      const activeSoul = buildTabletopItemModel(
        'soulChip',
        maxAniso,
        this.isSoftwareGl,
      );
      const targetPos = new THREE.Vector3(1.08, 0.0, 0.52);
      if (!this.lastSoulChipActive) {
        this.spawnArcMesh(activeSoul, this.itemBasePositions.soulChip, targetPos, {
          arcHeight: 0.2,
          duration: 0.42,
          spinY: Math.PI * 1.5,
          startScale: 1.0,
          endScale: 0.85,
          removeOnFinish: false,
          parent: this.activeBetToolsGroup,
        });
      } else {
        activeSoul.position.copy(targetPos);
        activeSoul.scale.setScalar(0.85);
        this.activeBetToolsGroup.add(activeSoul);
      }
    } else if (this.lastSoulChipActive && state.phase === 'betting') {
      // Cancelled back to item mat
      const retSoul = buildTabletopItemModel('soulChip', maxAniso, this.isSoftwareGl);
      this.spawnArcMesh(
        retSoul,
        new THREE.Vector3(1.08, 0.0, 0.52),
        this.itemBasePositions.soulChip,
        {
          arcHeight: 0.16,
          duration: 0.35,
          spinY: -Math.PI,
          startScale: 0.85,
          endScale: 1.0,
          removeOnFinish: true,
        },
      );
    }
    this.lastSoulChipActive = state.soulChipActive;

    // Player's active Substitute Ticket with smooth slide/arc
    if (state.substituteTicketActive) {
      const activeTicket = buildTabletopItemModel(
        'substituteTicket',
        maxAniso,
        this.isSoftwareGl,
      );
      const targetPos = new THREE.Vector3(0.72, 0.0, 0.24);
      if (!this.lastSubTicketActive) {
        this.spawnArcMesh(
          activeTicket,
          this.itemBasePositions.substituteTicket,
          targetPos,
          {
            arcHeight: 0.18,
            duration: 0.42,
            spinY: Math.PI * 0.25,
            startScale: 1.0,
            endScale: 0.88,
            removeOnFinish: false,
            parent: this.activeBetToolsGroup,
          },
        );
      } else {
        activeTicket.position.copy(targetPos);
        activeTicket.scale.setScalar(0.88);
        this.activeBetToolsGroup.add(activeTicket);
      }
    } else if (this.lastSubTicketActive && state.phase === 'betting') {
      const retTicket = buildTabletopItemModel(
        'substituteTicket',
        maxAniso,
        this.isSoftwareGl,
      );
      this.spawnArcMesh(
        retTicket,
        new THREE.Vector3(0.72, 0.0, 0.24),
        this.itemBasePositions.substituteTicket,
        {
          arcHeight: 0.15,
          duration: 0.35,
          spinY: -Math.PI * 0.25,
          startScale: 0.88,
          endScale: 1.0,
          removeOnFinish: true,
        },
      );
    }
    this.lastSubTicketActive = state.substituteTicketActive;

    // Active Opponent AI betting tools sliding from opponent's hand onto the far table
    if (state.opponentSoulChipActive) {
      const oppSoul = buildTabletopItemModel(
        'soulChip',
        maxAniso,
        this.isSoftwareGl,
      );
      const targetPos = new THREE.Vector3(0.95, 0.0, -0.58);
      if (!this.lastOppSoulChipActive) {
        this.dealerGestureTimer = 0.65;
        this.spawnArcMesh(
          oppSoul,
          new THREE.Vector3(0.58, 0.14, -1.48),
          targetPos,
          {
            arcHeight: 0.22,
            duration: 0.52,
            delay: 0.12,
            spinY: Math.PI * 2,
            startScale: 0.82,
            endScale: 0.82,
            removeOnFinish: false,
            parent: this.opponentActiveToolsGroup,
          },
        );
      } else {
        oppSoul.position.copy(targetPos);
        oppSoul.scale.setScalar(0.82);
        this.opponentActiveToolsGroup.add(oppSoul);
      }
    }
    this.lastOppSoulChipActive = state.opponentSoulChipActive;

    if (state.opponentSubstituteTicketActive) {
      const oppTicket = buildTabletopItemModel(
        'substituteTicket',
        maxAniso,
        this.isSoftwareGl,
      );
      const targetPos = new THREE.Vector3(1.32, 0.0, -0.52);
      if (!this.lastOppSubTicketActive) {
        this.dealerGestureTimer = 0.65;
        this.spawnArcMesh(
          oppTicket,
          new THREE.Vector3(0.58, 0.14, -1.48),
          targetPos,
          {
            arcHeight: 0.2,
            duration: 0.52,
            delay: 0.16,
            spinY: -0.25,
            startScale: 0.85,
            endScale: 0.85,
            removeOnFinish: false,
            parent: this.opponentActiveToolsGroup,
          },
        );
      } else {
        oppTicket.position.copy(targetPos);
        oppTicket.scale.setScalar(0.85);
        this.opponentActiveToolsGroup.add(oppTicket);
      }
    }
    this.lastOppSubTicketActive = state.opponentSubstituteTicketActive;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0.001, (nowMs - this.lastTimeMs) / 1000);
    this.lastTimeMs = nowMs;
    const dt = Math.min(rawDt, this.isSoftwareGl ? 0.12 : 0.05);
    this.elapsed += dt;

    // 1. Camera subtle breathing & title-screen / pointer parallax
    const targetCamX = this.isTitleMode
      ? Math.sin(this.elapsed * 0.28) * 0.22
      : this.pointerNdcX * 0.055;
    const targetCamY = this.isTitleMode
      ? 2.24 + Math.cos(this.elapsed * 0.22) * 0.05
      : 2.28 + this.pointerNdcY * 0.03;
    const targetCamZ = this.isTitleMode ? 3.42 : 3.34;

    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      targetCamX,
      3.5,
      dt,
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      targetCamY,
      3.5,
      dt,
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      targetCamZ,
      3.5,
      dt,
    );
    this.camera.lookAt(0, 0.22, -0.45);

    // 2. Soul-reactive dim spotlight & darkness creep
    const soulRatio = this.currentState
      ? this.currentState.soul / this.currentState.maxSoul
      : 1;
    const targetSpotIntensity =
      14 + soulRatio * 56 + this.whiteFlashIntensity * 65;
    const targetSpotAngle = 0.44 + soulRatio * 0.38;
    const targetFogDensity = 0.065 + (1 - soulRatio) * 0.22;

    this.mainSpot.intensity = THREE.MathUtils.damp(
      this.mainSpot.intensity,
      targetSpotIntensity,
      4.0,
      dt,
    );
    this.mainSpot.angle = THREE.MathUtils.damp(
      this.mainSpot.angle,
      targetSpotAngle,
      4.0,
      dt,
    );
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      0.14 + soulRatio * 0.44 + this.whiteFlashIntensity * 0.45,
      4.0,
      dt,
    );
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = THREE.MathUtils.damp(
        this.scene.fog.density,
        targetFogDensity,
        3.0,
        dt,
      );
    }

    this.whiteFlashIntensity = Math.max(0, this.whiteFlashIntensity - dt * 1.4);

    // 2b. Flashlight 3D lift + beam cone + spotlight
    const flGroup = this.itemGroups.flashlight;
    const flBase = this.itemBasePositions.flashlight;
    if (this.flashBeamTimer > 0) {
      this.flashBeamTimer = Math.max(0, this.flashBeamTimer - dt);
      this.flashSpot.intensity = THREE.MathUtils.damp(
        this.flashSpot.intensity,
        42,
        9,
        dt,
      );

      if (this.flashMoveFlashlight && flGroup.visible) {
        flGroup.position.x = THREE.MathUtils.damp(
          flGroup.position.x,
          this.flashBeamSourcePos.x,
          10,
          dt,
        );
        flGroup.position.y = THREE.MathUtils.damp(
          flGroup.position.y,
          this.flashBeamSourcePos.y,
          10,
          dt,
        );
        flGroup.position.z = THREE.MathUtils.damp(
          flGroup.position.z,
          this.flashBeamSourcePos.z,
          10,
          dt,
        );
        flGroup.lookAt(this.flashBeamTargetPos);
      }

      this.flashBeamCone.visible = true;
      const coneStart = this.flashMoveFlashlight
        ? flGroup.position
        : this.flashBeamSourcePos;
      this.flashBeamCone.position.copy(coneStart);
      this.flashBeamCone.lookAt(this.flashBeamTargetPos);
      const dist = coneStart.distanceTo(this.flashBeamTargetPos);
      this.flashBeamCone.scale.set(1, 1, Math.max(0.25, dist));
      this.flashBeamMat.opacity = THREE.MathUtils.damp(
        this.flashBeamMat.opacity,
        0.16,
        10,
        dt,
      );
    } else {
      this.flashSpot.intensity = THREE.MathUtils.damp(
        this.flashSpot.intensity,
        0,
        6,
        dt,
      );
      this.flashBeamMat.opacity = THREE.MathUtils.damp(
        this.flashBeamMat.opacity,
        0,
        8,
        dt,
      );
      if (this.flashBeamMat.opacity < 0.01) {
        this.flashBeamCone.visible = false;
      }
      flGroup.position.x = THREE.MathUtils.damp(flGroup.position.x, flBase.x, 8, dt);
      flGroup.position.z = THREE.MathUtils.damp(flGroup.position.z, flBase.z, 8, dt);
      flGroup.rotation.x = THREE.MathUtils.damp(flGroup.rotation.x, 0, 8, dt);
      flGroup.rotation.y = THREE.MathUtils.damp(flGroup.rotation.y, 0, 8, dt);
      flGroup.rotation.z = THREE.MathUtils.damp(flGroup.rotation.z, 0, 8, dt);
    }

    // 2c. 3D Riffle/Cut Deck Shuffle Animation
    if (this.shuffleTimer > 0) {
      this.shuffleTimer = Math.max(0, this.shuffleTimer - dt);
      const p = 1 - this.shuffleTimer / this.shuffleDuration;
      this.deckStackMesh.visible = false;
      this.deckTopHitbox.visible = false;
      this.deckLeftHalf.visible = true;
      this.deckRightHalf.visible = true;

      // Split phase (0..0.28), hold & riffle (0.28..0.72), merge phase (0.72..1.0)
      let splitAmount = 0;
      if (p < 0.28) {
        splitAmount = easeOutCubic(p / 0.28);
      } else if (p < 0.72) {
        splitAmount = 1;
      } else {
        splitAmount = 1 - easeOutCubic((p - 0.72) / 0.28);
      }

      this.deckLeftHalf.position.set(
        -splitAmount * 0.34,
        0.0325 + splitAmount * 0.06,
        0,
      );
      this.deckLeftHalf.rotation.z = -splitAmount * 0.16;

      this.deckRightHalf.position.set(
        splitAmount * 0.34,
        0.0325 + splitAmount * 0.06,
        0,
      );
      this.deckRightHalf.rotation.z = splitAmount * 0.16;

      // Animate 8 cascading riffle cards
      const totalCards = this.deckRiffleCards.length;
      for (let i = 0; i < totalCards; i++) {
        const cardMesh = this.deckRiffleCards[i];
        const cardStart = 0.2 + i * 0.055;
        const cardSpan = 0.28;
        const localT = (p - cardStart) / cardSpan;
        if (localT >= 0 && localT <= 1) {
          cardMesh.visible = true;
          const fromLeft = i % 2 === 0;
          const startX = fromLeft ? -0.34 : 0.34;
          const t = easeOutCubic(localT);
          cardMesh.position.set(
            THREE.MathUtils.lerp(startX, 0, t),
            0.09 + Math.sin(localT * Math.PI) * 0.16 + i * 0.004,
            (i - totalCards / 2) * 0.005,
          );
          cardMesh.rotation.z =
            (fromLeft ? -0.25 : 0.25) * (1 - t) + Math.sin(localT * Math.PI) * 0.1;
        } else {
          cardMesh.visible = false;
        }
      }
    } else {
      this.deckStackMesh.visible = true;
      this.deckTopHitbox.visible = true;
      this.deckLeftHalf.visible = false;
      this.deckRightHalf.visible = false;
      for (let i = 0; i < this.deckRiffleCards.length; i++) {
        this.deckRiffleCards[i].visible = false;
      }
    }

    // 2d. Active arc animations (chips, items, Label A stickers, Soul tokens)
    for (let i = this.arcAnimations.length - 1; i >= 0; i--) {
      const anim = this.arcAnimations[i];
      if (anim.delay > 0) {
        anim.delay = Math.max(0, anim.delay - dt);
        continue;
      }
      anim.elapsed += dt;
      const rawT = Math.min(1, anim.elapsed / anim.duration);
      const t = easeOutCubic(rawT);

      _tempVec.lerpVectors(anim.startPos, anim.endPos, t);
      _tempVec.y += Math.sin(rawT * Math.PI) * anim.arcHeight;
      anim.object.position.copy(_tempVec);
      anim.object.rotation.y = anim.spinY * (1 - t);
      anim.object.rotation.x = anim.spinX * (1 - t);
      const sc = THREE.MathUtils.lerp(anim.startScale, anim.endScale, t);
      anim.object.scale.setScalar(sc);

      if (anim.fadeMat && 'opacity' in anim.fadeMat) {
        if (rawT > 0.65) {
          anim.fadeMat.opacity = Math.max(0, 1 - (rawT - 0.65) / 0.35);
        }
      }

      if (rawT >= 1) {
        anim.object.position.copy(anim.endPos);
        anim.object.rotation.set(0, 0, 0);
        anim.object.scale.setScalar(anim.endScale);
        if (anim.removeOnFinish && anim.object.parent) {
          anim.object.parent.remove(anim.object);
        }
        this.arcAnimations.splice(i, 1);
      }
    }

    // 2e. Shockwave rings
    for (let i = this.shockwaveRings.length - 1; i >= 0; i--) {
      const r = this.shockwaveRings[i];
      r.elapsed += dt;
      const t = Math.min(1, r.elapsed / r.duration);
      const ease = easeOutCubic(t);
      r.mesh.scale.setScalar(0.3 + ease * 14);
      r.mat.opacity = 0.78 * (1 - t);
      if (t >= 1) {
        if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        this.shockwaveRings.splice(i, 1);
      }
    }

    // 3. Outline-only gentleman breathing & card-placing gesture
    const breath = Math.sin(this.elapsed * 1.15) * 0.016;
    this.opponentRig.bodyPlane.position.y = 0.66 + breath;
    this.opponentRig.bodyPlane.rotation.z =
      Math.sin(this.elapsed * 0.55) * 0.012;

    if (this.dealerGestureTimer > 0) {
      this.dealerGestureTimer = Math.max(0, this.dealerGestureTimer - dt);
      const wave = Math.sin((this.dealerGestureTimer / 0.65) * Math.PI);
      this.opponentRig.handGroup.position.z = 0.42 + wave * 0.44;
      this.opponentRig.handGroup.position.y = 0.14 + wave * 0.07;
    } else {
      this.opponentRig.handGroup.position.z = THREE.MathUtils.damp(
        this.opponentRig.handGroup.position.z,
        0.42,
        6,
        dt,
      );
      this.opponentRig.handGroup.position.y = THREE.MathUtils.damp(
        this.opponentRig.handGroup.position.y,
        0.14 + breath * 0.5,
        6,
        dt,
      );
    }

    // 4. Smoothly animate player & dealer cards (deal arc + flip + Label A impact punch)
    const updateCardMap = (map: Map<string, AnimatedCardEntry>) => {
      map.forEach((entry) => {
        if (entry.peekTimer > 0) {
          entry.peekTimer = Math.max(0, entry.peekTimer - dt);
        }
        if (entry.punchTimer > 0) {
          entry.punchTimer = Math.max(0, entry.punchTimer - dt);
        }
        const peekLift =
          entry.peekTimer > 0 && entry.card.isBlind ? 0.08 : 0;
        const hoverLift =
          this.hoveredKey === `card:${entry.card.id}` ? 0.045 : 0;
        const flipLift =
          Math.abs(entry.group.rotation.z - entry.targetRotZ) > 0.15 ? 0.11 : 0;
        const punchScale =
          entry.punchTimer > 0
            ? 1 + Math.sin((entry.punchTimer / 0.45) * Math.PI) * 0.12
            : 1;

        entry.group.position.x = THREE.MathUtils.damp(
          entry.group.position.x,
          entry.targetPos.x,
          14.0,
          dt,
        );
        entry.group.position.y = THREE.MathUtils.damp(
          entry.group.position.y,
          entry.targetPos.y + peekLift + hoverLift + flipLift,
          14.0,
          dt,
        );
        entry.group.position.z = THREE.MathUtils.damp(
          entry.group.position.z,
          entry.targetPos.z,
          14.0,
          dt,
        );
        entry.group.rotation.y = THREE.MathUtils.damp(
          entry.group.rotation.y,
          entry.targetRotY,
          13.0,
          dt,
        );
        entry.group.rotation.z = THREE.MathUtils.damp(
          entry.group.rotation.z,
          entry.targetRotZ,
          15.0,
          dt,
        );
        entry.group.scale.setScalar(punchScale);
      });
    };

    updateCardMap(this.playerCardMap);
    updateCardMap(this.dealerCardMap);

    // 5. Hover lift on 3D tabletop tools & deck top
    (Object.keys(this.itemGroups) as ItemId[]).forEach((id) => {
      const g = this.itemGroups[id];
      const base = this.itemBasePositions[id];
      const isHovered = this.hoveredKey === `item:${id}`;
      const isActiveTarget =
        this.currentState?.phase === 'targeting' &&
        this.currentState.targetingMode === id;
      const lift = isHovered ? 0.065 : isActiveTarget ? 0.045 : 0;
      if (!(id === 'flashlight' && this.flashBeamTimer > 0 && this.flashMoveFlashlight)) {
        g.position.y = THREE.MathUtils.damp(g.position.y, base.y + lift, 12, dt);
        if (id === 'whiteCard') {
          g.rotation.y = THREE.MathUtils.damp(
            g.rotation.y,
            this.itemBaseRotationsY[id] + (isHovered ? 0.08 : 0),
            10,
            dt,
          );
        }
      }
    });

    const deckLift = this.hoveredKey === 'deckTop' ? 0.165 : 0.136;
    this.deckTopHitbox.position.y = THREE.MathUtils.damp(
      this.deckTopHitbox.position.y,
      deckLift,
      12,
      dt,
    );

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener(
      'pointermove',
      this.onPointerMove,
    );
    this.renderer.domElement.removeEventListener('click', this.onCanvasClick);
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    this.renderer.dispose();
  }
}
