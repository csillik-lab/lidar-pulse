import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AppMode,
  CameraPreset,
  ColorMode,
  DatasetId,
  DisturbancePhase,
  DisturbanceSummary,
  DisturbanceType,
  DroneMissionConfig,
  DynamicsYear,
  GediFootprintData,
  IcesatTrackProfile,
  PipelineStage,
  PulseSimulationResult,
  ScanPlatform,
  SceneMetrics,
  SceneObjectRecord,
  SpaceborneSensor,
  TlsStationMode,
  TlsStemMeasurement,
} from '../types/lidar';
import {
  PLOT_HALF_SIZE,
  PointCloudBufferData,
  buildCompositeObjectGroup,
  buildDroneRig,
  buildScannerRig,
  generateDisturbanceScenario,
  generateDroneWaypoints,
  generateGediFootprints,
  generateIcesatTracks,
  generatePointCloudData,
  generateSceneObjects,
  getActiveTlsStations,
  groundHeightAt,
  measureTlsStemDiameter,
} from './forestGenerator';

export interface SceneUpdateParams {
  dataset: DatasetId;
  mode: AppMode;
  platform: ScanPlatform;
  spaceborneSensor: SpaceborneSensor;
  selectedIcesatTrackId: 'A' | 'B';
  colorMode: ColorMode;
  pipelineStage: PipelineStage;
  year: DynamicsYear;
  tlsStationMode: TlsStationMode;
  tlsCustomIds: number[];
  tlsSliceTreeId: number | null;
  tlsSliceHeightM: number;
  tlsSliceThicknessM: number;
  droneMission: DroneMissionConfig;
  disturbanceType: DisturbanceType;
  disturbancePhase: DisturbancePhase;
  disturbanceSeverity: number;
  pointSize: number;
  showReferenceTrees: boolean;
  showVoxels: boolean;
  groundSlopeThreshold: number;
  pulseResult: PulseSimulationResult | null;
  selectedObjectId: number | null;
  selectedGediId: number | null;
}

export interface SceneCallbacks {
  onMetricsUpdate: (metrics: SceneMetrics) => void;
  onUserOrbit: () => void;
  onObjectSelect: (obj: SceneObjectRecord | null) => void;
  onGediSelect: (fp: GediFootprintData | null) => void;
  onGediFootprintsUpdate: (footprints: GediFootprintData[]) => void;
  onIcesatTracksUpdate: (tracks: IcesatTrackProfile[]) => void;
  onIcesatTrackSelect: (trackId: 'A' | 'B') => void;
  onTlsStemUpdate: (measurement: TlsStemMeasurement | null, availableTrees: SceneObjectRecord[]) => void;
  onDisturbanceUpdate: (summary: DisturbanceSummary | null) => void;
  onWebGLContextError: (msg: string | null) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _colorTmp = new THREE.Color();
const _colEmerald = new THREE.Color(0x10b981);
const _colYellow = new THREE.Color(0xfde047);
const _mouseVec = new THREE.Vector2();

const OBJECT_PALETTE = [
  0x38bdf8, 0x34d399, 0xfbbf24, 0xf472b6, 0xa78bfa, 0x2dd4bf, 0xfb7185, 0x60a5fa,
  0x4ade80, 0xfacc15, 0xc084fc, 0x22d3ee,
];

function createPointSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.85, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LidarSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private cameraTransitionActive = false;

  // Scene layers
  private terrainMesh: THREE.Mesh;
  private flatDatumPlane: THREE.Mesh;
  private dtmWireMesh: THREE.Mesh;
  private chmSurfaceMesh: THREE.Mesh;
  private plotBoundaryLine: THREE.Line | null = null;
  private urbanRoadMesh: THREE.Mesh;
  private referenceObjectsGroup = new THREE.Group();
  private scannerGroup = new THREE.Group();
  private segmentationGroup = new THREE.Group();
  private pulseGroup = new THREE.Group();
  private gediGroup = new THREE.Group();
  private tlsSliceGroup = new THREE.Group();
  private voxelGroup = new THREE.Group();
  private pointCloudObj: THREE.Points | null = null;
  private pointSpriteTex: THREE.CanvasTexture;
  private lastPcData: PointCloudBufferData | null = null;
  private lastPcCacheKey = '';
  private lastDisturbanceObjects: SceneObjectRecord[] = [];
  private lastDisturbanceSummary: DisturbanceSummary | null = null;

  private airborneRig: THREE.Group | null = null;
  private droneWaypoints: THREE.Vector3[] = [];
  private overviewGridPts: THREE.Vector3[] = [];
  private overviewGridCumDists: number[] = [];
  private overviewGridTotalDist = 0;
  private orbitalRig: THREE.Group | null = null;
  private pulsePacketMesh: THREE.Mesh | null = null;
  private pulseStartVec = new THREE.Vector3();
  private pulseEndVec = new THREE.Vector3();
  private pulseAnimElapsed = -1;

  private raycaster = new THREE.Raycaster();
  private objectHitProxies: THREE.Mesh[] = [];
  private gediHitProxies: THREE.Mesh[] = [];
  private currentObjects: SceneObjectRecord[] = [];
  private currentParams: SceneUpdateParams | null = null;
  private lastTerrainDataset: DatasetId | null = null;
  private pointerDownPos = { x: 0, y: 0 };

  // Shared materials for composite trees & buildings (not disposed per update)
  private sharedMaterials = {
    bark: new THREE.MeshStandardMaterial({
      color: 0x5c4636,
      roughness: 0.88,
      metalness: 0.04,
      transparent: true,
      opacity: 0.52,
    }),
    coniferFoliage: new THREE.MeshStandardMaterial({
      color: 0x1b5e3f,
      roughness: 0.78,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
    }),
    broadleafFoliage: new THREE.MeshStandardMaterial({
      color: 0x2d7a4f,
      roughness: 0.72,
      metalness: 0.04,
      transparent: true,
      opacity: 0.42,
    }),
    saplingFoliage: new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      roughness: 0.65,
      metalness: 0.05,
      transparent: true,
      opacity: 0.55,
    }),
    buildingWall: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.7,
      metalness: 0.15,
      transparent: true,
      opacity: 0.46,
    }),
    buildingRoof: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.6,
      metalness: 0.2,
      transparent: true,
      opacity: 0.55,
    }),
    glassFacade: new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.18,
      metalness: 0.4,
      transparent: true,
      opacity: 0.38,
    }),
  };

  private invisibleProxyMat = new THREE.MeshBasicMaterial({ visible: false });

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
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
    })();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1117);
    this.scene.fog = new THREE.FogExp2(0x0b1117, 0.0078);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = width / height;
    const zoomDistScale = aspect < 0.9 ? 1.38 : aspect < 1.2 ? 1.15 : 1.0;
    this.camera = new THREE.PerspectiveCamera(46, aspect, 0.25, 360);
    this.camera.position.set(40 * zoomDistScale, 27 * zoomDistScale, 42 * zoomDistScale);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 120;
    this.controls.target.set(0, 7.5, 0);

    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
      this.callbacks.onUserOrbit();
    });

    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    keyLight.position.set(34, 52, 28);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -36;
    keyLight.shadow.camera.right = 36;
    keyLight.shadow.camera.top = 36;
    keyLight.shadow.camera.bottom = -36;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-36, 22, -32);
    this.scene.add(rimLight);

    this.pointSpriteTex = createPointSpriteTexture();

    this.terrainMesh = this.createTerrainMesh(false, 'forest');
    this.scene.add(this.terrainMesh);

    this.flatDatumPlane = this.createFlatDatumMesh();
    this.flatDatumPlane.visible = false;
    this.scene.add(this.flatDatumPlane);

    this.dtmWireMesh = this.createTerrainMesh(true, 'forest');
    this.dtmWireMesh.visible = false;
    this.scene.add(this.dtmWireMesh);

    // Central boulevard road strip for Urban Campus
    const roadGeo = new THREE.PlaneGeometry(7.2, PLOT_HALF_SIZE * 2, 1, 24);
    roadGeo.rotateX(-Math.PI / 2);
    this.urbanRoadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.9,
        metalness: 0.08,
      }),
    );
    this.urbanRoadMesh.visible = false;
    this.scene.add(this.urbanRoadMesh);

    this.chmSurfaceMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(PLOT_HALF_SIZE * 2, PLOT_HALF_SIZE * 2, 48, 48),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.62,
        roughness: 0.55,
        metalness: 0.1,
        side: THREE.DoubleSide,
      }),
    );
    this.chmSurfaceMesh.rotation.x = -Math.PI / 2;
    this.chmSurfaceMesh.visible = false;
    this.scene.add(this.chmSurfaceMesh);

    this.rebuildPlotBoundary('forest');

    this.scene.add(this.referenceObjectsGroup);
    this.scene.add(this.scannerGroup);
    this.scene.add(this.segmentationGroup);
    this.scene.add(this.pulseGroup);
    this.scene.add(this.gediGroup);
    this.scene.add(this.tlsSliceGroup);
    this.scene.add(this.voxelGroup);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.tick();
  }

  private createTerrainMesh(isDtmWire: boolean, dataset: DatasetId): THREE.Mesh {
    const size = isDtmWire ? PLOT_HALF_SIZE * 2 : 148;
    const segs = isDtmWire ? 36 : 80;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    this.applyTerrainHeights(geo, dataset, isDtmWire ? 0.08 : 0);

    if (isDtmWire) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        wireframe: true,
        transparent: true,
        opacity: 0.52,
      });
      return new THREE.Mesh(geo, mat);
    }

    const mat = new THREE.MeshStandardMaterial({
      color: 0x16202a,
      roughness: 0.94,
      metalness: 0.04,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  private applyTerrainHeights(geo: THREE.BufferGeometry, dataset: DatasetId, yOffset: number) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z, dataset) + yOffset);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  private createFlatDatumMesh(): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(148, 148, 24, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x131d27,
      roughness: 0.92,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = -0.02;
    mesh.receiveShadow = true;

    const grid = new THREE.GridHelper(PLOT_HALF_SIZE * 2, 26, 0x38bdf8, 0x1e293b);
    grid.position.y = 0.03;
    mesh.add(grid);
    return mesh;
  }

  private rebuildPlotBoundary(dataset: DatasetId) {
    if (this.plotBoundaryLine) {
      this.scene.remove(this.plotBoundaryLine);
      this.plotBoundaryLine.geometry.dispose();
      (this.plotBoundaryLine.material as THREE.Material).dispose();
      this.plotBoundaryLine = null;
    }
    const pts: THREE.Vector3[] = [];
    const steps = 40;
    const h = PLOT_HALF_SIZE;
    const addEdge = (x0: number, z0: number, x1: number, z1: number) => {
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = THREE.MathUtils.lerp(x0, x1, t);
        const z = THREE.MathUtils.lerp(z0, z1, t);
        pts.push(new THREE.Vector3(x, groundHeightAt(x, z, dataset) + 0.14, z));
      }
    };
    addEdge(-h, -h, h, -h);
    addEdge(h, -h, h, h);
    addEdge(h, h, -h, h);
    addEdge(-h, h, -h, -h);

    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.38,
    });
    this.plotBoundaryLine = new THREE.Line(geo, mat);
    this.scene.add(this.plotBoundaryLine);
  }

  public setCameraPreset(preset: CameraPreset) {
    const rawDs = this.currentParams?.dataset ?? 'forest';
    const ds: DatasetId =
      this.currentParams?.mode === 'disturbances' && rawDs === 'urban' ? 'forest' : rawDs;
    const aspect = this.camera.aspect;
    const scale = aspect < 0.9 ? 1.35 : aspect < 1.2 ? 1.12 : 1.0;
    if (preset === 'perspective') {
      _camTargetPos.set(40 * scale, 27 * scale, 42 * scale);
      _camTargetLook.set(0, 7.5, 0);
    } else if (preset === 'top') {
      _camTargetPos.set(0.01, 68 * scale, 0.01);
      _camTargetLook.set(0, 2, 0);
    } else if (preset === 'side') {
      _camTargetPos.set(0, 12, 56 * scale);
      _camTargetLook.set(0, 9.5, 0);
    } else {
      const activeStations = getActiveTlsStations(
        this.currentParams?.tlsStationMode ?? 'a',
        this.currentParams?.tlsCustomIds,
      );
      const focusSt = activeStations[activeStations.length - 1] ?? activeStations[0];
      const nearOrigin = Math.hypot(focusSt.x, focusSt.z) < 2;
      const camX = nearOrigin ? -12 : focusSt.x * 1.42;
      const camZ = nearOrigin ? 12 : focusSt.z * 1.42;
      _camTargetPos.set(camX, groundHeightAt(camX, camZ, ds) + 3.6, camZ);
      _camTargetLook.set(0, 6.5, 0);
    }
    this.cameraTransitionActive = true;
  }

  public triggerPulseAnimation() {
    this.pulseAnimElapsed = 0;
    if (this.pulsePacketMesh) {
      this.pulsePacketMesh.visible = true;
      this.pulsePacketMesh.position.copy(this.pulseStartVec);
    }
  }

  public updateScene(params: SceneUpdateParams) {
    this.currentParams = params;
    const effectiveDataset: DatasetId =
      params.mode === 'disturbances' && params.dataset === 'urban' ? 'forest' : params.dataset;
    const isNormalized =
      params.mode === 'pipeline' &&
      (params.pipelineStage === 'chm' ||
        params.pipelineStage === 'segmentation' ||
        params.pipelineStage === 'dynamics' ||
        params.pipelineStage === 'calibration');

    // Update terrain vertices only when effective dataset changes
    if (this.lastTerrainDataset !== effectiveDataset) {
      this.applyTerrainHeights(this.terrainMesh.geometry, effectiveDataset, 0);
      this.applyTerrainHeights(this.dtmWireMesh.geometry, effectiveDataset, 0.08);
      this.rebuildPlotBoundary(effectiveDataset);
      this.lastTerrainDataset = effectiveDataset;
    }

    this.terrainMesh.visible = !isNormalized;
    this.flatDatumPlane.visible = isNormalized;
    this.dtmWireMesh.visible = params.mode === 'pipeline' && params.pipelineStage === 'ground';
    this.chmSurfaceMesh.visible = params.mode === 'pipeline' && params.pipelineStage === 'chm';

    this.urbanRoadMesh.visible = effectiveDataset === 'urban';
    if (this.urbanRoadMesh.visible) {
      this.urbanRoadMesh.position.y = isNormalized ? 0.02 : -0.14;
    }

    // Generate or retrieve point cloud (and disturbance scenario when in disturbances tab)
    this.rebuildPointCloud(params, effectiveDataset, isNormalized);

    if (params.mode === 'disturbances') {
      this.currentObjects = this.lastDisturbanceObjects;
      this.callbacks.onDisturbanceUpdate(this.lastDisturbanceSummary);
    } else {
      this.currentObjects = generateSceneObjects(effectiveDataset, params.year);
      this.callbacks.onDisturbanceUpdate(null);
    }

    this.rebuildReferenceObjects(params, isNormalized);
    this.rebuildGediFootprints(params);
    this.rebuildTlsStemSliceOverlay(params);

    if (this.chmSurfaceMesh.visible) {
      this.updateChmSurface();
    }

    this.rebuildScannerRig(params);
    this.rebuildSegmentationOverlays(params, isNormalized);
    this.rebuildPulseVisualization(params);

    // Ensure initial progressive drawRange is synced cleanly
    if (params.mode === 'platforms' && params.platform === 'als') {
      this.setDroneVisualProgress(params.droneMission.progress);
    }
  }

  public setDroneVisualProgress(progress: number) {
    const clamped = THREE.MathUtils.clamp(progress, 0.01, 1);
    if (this.pointCloudObj && this.lastPcData) {
      const visibleCount = Math.max(1, Math.floor(this.lastPcData.count * clamped));
      this.pointCloudObj.geometry.setDrawRange(0, visibleCount);
    }
    if (this.airborneRig && this.droneWaypoints.length >= 2) {
      const nSegs = this.droneWaypoints.length - 1;
      const segFloat = clamped * nSegs;
      const idx = Math.min(nSegs - 1, Math.floor(segFloat));
      const frac = segFloat - idx;
      const p0 = this.droneWaypoints[idx];
      const p1 = this.droneWaypoints[idx + 1];
      this.airborneRig.position.lerpVectors(p0, p1, frac);
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      if (Math.hypot(dx, dz) > 0.01) {
        this.airborneRig.rotation.y = Math.atan2(-dz, dx);
      }
    }
  }

  private clearGroup(group: THREE.Group, disposeMaterials = false) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (disposeMaterials && mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
    }
  }

  private rebuildReferenceObjects(params: SceneUpdateParams, isNormalized: boolean) {
    this.clearGroup(this.referenceObjectsGroup, false);
    this.objectHitProxies = [];

    const showObjects = params.showReferenceTrees;

    const baseOpacity =
      params.mode === 'overview' || params.mode === 'physics' ? 0.44 : 0.24;
    this.sharedMaterials.bark.opacity = baseOpacity + 0.12;
    this.sharedMaterials.coniferFoliage.opacity = baseOpacity;
    this.sharedMaterials.broadleafFoliage.opacity = baseOpacity;
    this.sharedMaterials.saplingFoliage.opacity = baseOpacity + 0.12;
    this.sharedMaterials.buildingWall.opacity = baseOpacity + 0.08;
    this.sharedMaterials.buildingRoof.opacity = baseOpacity + 0.14;
    this.sharedMaterials.glassFacade.opacity = baseOpacity;

    this.referenceObjectsGroup.visible = true;

    for (const obj of this.currentObjects) {
      if (showObjects) {
        const objGroup = buildCompositeObjectGroup(obj, this.sharedMaterials);
        if (isNormalized) {
          objGroup.position.y = 0;
        }
        this.referenceObjectsGroup.add(objGroup);
      }

      if (obj.status2021 !== 'windthrow') {
        const proxyGeo =
          obj.kind === 'building'
            ? new THREE.BoxGeometry(obj.widthM ?? 10, obj.heightM, obj.depthM ?? 10)
            : new THREE.CylinderGeometry(
                (obj.crownRadiusM ?? 3.2) * 0.72,
                (obj.crownRadiusM ?? 3.2) * 0.65,
                obj.heightM,
                8,
              );
        const proxy = new THREE.Mesh(proxyGeo, this.invisibleProxyMat);
        const yBase = isNormalized ? 0 : obj.groundY;
        proxy.position.set(obj.x, yBase + obj.heightM * 0.5, obj.z);
        proxy.userData.sceneObject = obj;
        this.referenceObjectsGroup.add(proxy);
        this.objectHitProxies.push(proxy);
      }
    }
  }

  private rebuildPointCloud(
    params: SceneUpdateParams,
    effectiveDataset: DatasetId,
    isNormalized: boolean,
  ) {
    if (this.pointCloudObj) {
      this.scene.remove(this.pointCloudObj);
      this.pointCloudObj.geometry.dispose();
      (this.pointCloudObj.material as THREE.Material).dispose();
      this.pointCloudObj = null;
    }

    let pcData = this.lastPcData;

    if (params.mode === 'disturbances') {
      const distKey = `dist|${effectiveDataset}|${params.disturbanceType}|${params.disturbancePhase}|${params.disturbanceSeverity}|${isNormalized}`;
      if (!pcData || this.lastPcCacheKey !== distKey) {
        const res = generateDisturbanceScenario({
          dataset: effectiveDataset,
          type: params.disturbanceType,
          phase: params.disturbancePhase,
          severityPct: params.disturbanceSeverity,
          normalizedMode: isNormalized,
        });
        pcData = res.pcData;
        this.lastDisturbanceObjects = res.objects;
        this.lastDisturbanceSummary = res.summary;
        this.lastPcData = pcData;
        this.lastPcCacheKey = distKey;
      }
    } else {
      const effectivePlatform: ScanPlatform =
        params.mode === 'platforms' ? params.platform : 'als';
      const tlsCustomStr = params.tlsCustomIds.join(',');
      const dm = params.droneMission;
      const cacheKey = `${effectiveDataset}|${effectivePlatform}|${params.tlsStationMode}|${tlsCustomStr}|${dm.pattern}|${dm.spacingM}|${dm.altitudeM}|${params.year}|${params.groundSlopeThreshold}|${isNormalized}`;
      if (!pcData || this.lastPcCacheKey !== cacheKey) {
        pcData = generatePointCloudData({
          dataset: effectiveDataset,
          platform: effectivePlatform,
          tlsStationMode: params.tlsStationMode,
          tlsCustomIds: params.tlsCustomIds,
          dronePattern: dm.pattern,
          droneSpacingM: dm.spacingM,
          droneAltitudeM: dm.altitudeM,
          year: params.year,
          groundSlopeThreshold: params.groundSlopeThreshold,
          normalizedMode: isNormalized,
        });
        this.lastPcData = pcData;
        this.lastPcCacheKey = cacheKey;
      }
    }

    const voxelStats = this.rebuildVoxelOverlay(params, pcData, effectiveDataset);
    this.callbacks.onMetricsUpdate({
      ...pcData.metrics,
      occupiedVoxels: voxelStats.occupiedVoxels,
      canopyVolumeM3: voxelStats.canopyVolumeM3,
    });

    if (pcData.count === 0) {
      return;
    }

    const colors = new Float32Array(pcData.count * 3);
    const activeColorMode: ColorMode =
      params.mode === 'pipeline'
        ? params.pipelineStage === 'ground'
          ? 'classification'
          : params.pipelineStage === 'segmentation' || params.pipelineStage === 'calibration'
            ? 'treeId'
            : params.pipelineStage === 'chm' || params.pipelineStage === 'dynamics'
              ? 'elevation'
              : 'rgb'
        : params.mode === 'disturbances'
          ? 'classification'
          : params.colorMode;

    const maxScaleH = effectiveDataset === 'rainforest' ? 33.5 : 23.5;

    for (let i = 0; i < pcData.count; i++) {
      const hNorm = pcData.normalizedHeights[i];
      const cls = pcData.classifications[i];
      const ret = pcData.returnNumbers[i];
      const oid = pcData.objectIds[i];
      const intensity = pcData.intensities[i];

      if (activeColorMode === 'elevation') {
        const t = THREE.MathUtils.clamp(hNorm / maxScaleH, 0, 1);
        if (t < 0.04) {
          _colorTmp.setHex(0xb45309);
        } else if (t < 0.42) {
          _colorTmp.setHex(0x0284c7).lerp(_colEmerald, (t - 0.04) / 0.38);
        } else {
          _colorTmp.setHex(0x10b981).lerp(_colYellow, (t - 0.42) / 0.58);
        }
      } else if (activeColorMode === 'return') {
        if (ret === 1) _colorTmp.setHex(0x38bdf8);
        else if (ret === 2) _colorTmp.setHex(0x10b981);
        else _colorTmp.setHex(0xf59e0b);
      } else if (activeColorMode === 'classification') {
        if (cls === 1) _colorTmp.setHex(params.mode === 'disturbances' && params.disturbanceType === 'fire' && params.disturbancePhase >= 1 ? 0x92400e : 0xd97706); // Ground / Ash
        else if (cls === 2) _colorTmp.setHex(0xa3e635); // Low veg / misclassified slope
        else if (cls === 4) _colorTmp.setHex(0xe2e8f0); // Stem / Bark
        else if (cls === 5) _colorTmp.setHex(0x38bdf8); // Building
        else if (cls === 6) _colorTmp.setHex(0xf97316); // Fire-killed standing Snag
        else if (cls === 7) _colorTmp.setHex(0xfbbf24); // Downed Windthrow CWD / Stump / Slash
        else _colorTmp.setHex(0x10b981); // Live High Vegetation Canopy & Regrowth
      } else if (activeColorMode === 'treeId') {
        if (oid === 0) {
          _colorTmp.setHex(0x334155);
        } else {
          const hex = OBJECT_PALETTE[oid % OBJECT_PALETTE.length];
          _colorTmp.setHex(hex);
          if (params.selectedObjectId && oid !== params.selectedObjectId) {
            _colorTmp.multiplyScalar(0.5);
          }
        }
      } else {
        if (cls === 1) _colorTmp.setHex(effectiveDataset === 'urban' ? 0x64748b : 0x78553a);
        else if (cls === 4) _colorTmp.setHex(0x9a7b60);
        else if (cls === 5) _colorTmp.setHex(0x94a3b8);
        else if (cls === 6) _colorTmp.setHex(0x475569);
        else if (cls === 7) _colorTmp.setHex(0xb45309);
        else _colorTmp.setHex(0x22c55e);
        _colorTmp.multiplyScalar(0.55 + intensity * 0.65);
      }

      colors[i * 3] = _colorTmp.r;
      colors[i * 3 + 1] = _colorTmp.g;
      colors[i * 3 + 2] = _colorTmp.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pcData.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();

    const effectiveSize =
      params.mode === 'platforms' && params.platform === 'spaceborne'
        ? params.pointSize * 1.45
        : params.pointSize;

    const material = new THREE.PointsMaterial({
      size: effectiveSize,
      map: this.pointSpriteTex,
      vertexColors: true,
      transparent: true,
      alphaTest: 0.15,
      opacity: params.mode === 'physics' ? 0.65 : 0.94,
      sizeAttenuation: true,
      depthWrite: true,
    });

    this.pointCloudObj = new THREE.Points(geometry, material);
    this.scene.add(this.pointCloudObj);
  }

  private rebuildVoxelOverlay(
    params: SceneUpdateParams,
    pcData: PointCloudBufferData,
    effectiveDataset: DatasetId,
  ): { occupiedVoxels: number; canopyVolumeM3: number } {
    this.clearGroup(this.voxelGroup, true);

    const isSpaceborne = params.mode === 'platforms' && params.platform === 'spaceborne';
    if (!params.showVoxels || isSpaceborne || pcData.count === 0) {
      return { occupiedVoxels: 0, canopyVolumeM3: 0 };
    }

    const cellSize = 2.0;
    const voxelMap = new Map<
      string,
      { gx: number; gy: number; gz: number; hSum: number; hits: number }
    >();

    for (let i = 0; i < pcData.count; i++) {
      const hNorm = pcData.normalizedHeights[i];
      const cls = pcData.classifications[i];
      if (hNorm < 0.45 || cls === 1) continue;

      const wx = pcData.positions[i * 3];
      const wy = pcData.positions[i * 3 + 1];
      const wz = pcData.positions[i * 3 + 2];

      const gx = Math.floor(wx / cellSize);
      const gy = Math.floor(wy / cellSize);
      const gz = Math.floor(wz / cellSize);
      const key = `${gx},${gy},${gz}`;

      const existing = voxelMap.get(key);
      if (existing) {
        existing.hSum += hNorm;
        existing.hits += 1;
      } else if (voxelMap.size < 2500) {
        voxelMap.set(key, { gx, gy, gz, hSum: hNorm, hits: 1 });
      }
    }

    const count = voxelMap.size;
    if (count === 0) {
      return { occupiedVoxels: 0, canopyVolumeM3: 0 };
    }

    const boxGeo = new THREE.BoxGeometry(cellSize * 0.9, cellSize * 0.9, cellSize * 0.9);
    const voxelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.08,
      transparent: true,
      opacity: 0.66,
    });

    const instMesh = new THREE.InstancedMesh(boxGeo, voxelMat, count);
    const dummy = new THREE.Object3D();
    const maxH = effectiveDataset === 'rainforest' ? 33.5 : 23.5;

    let idx = 0;
    voxelMap.forEach((cell) => {
      dummy.position.set(
        (cell.gx + 0.5) * cellSize,
        (cell.gy + 0.5) * cellSize,
        (cell.gz + 0.5) * cellSize,
      );
      dummy.updateMatrix();
      instMesh.setMatrixAt(idx, dummy.matrix);

      const meanH = cell.hSum / cell.hits;
      const tH = THREE.MathUtils.clamp(meanH / maxH, 0, 1);
      const densityBoost = Math.min(1, cell.hits / 10);

      if (tH < 0.35) {
        _colorTmp.setHex(0x0284c7).lerp(_colEmerald, tH / 0.35);
      } else {
        _colorTmp.setHex(0x10b981).lerp(_colYellow, (tH - 0.35) / 0.65);
      }
      _colorTmp.multiplyScalar(0.75 + densityBoost * 0.35);
      instMesh.setColorAt(idx, _colorTmp);
      idx++;
    });

    instMesh.instanceMatrix.needsUpdate = true;
    if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
    this.voxelGroup.add(instMesh);

    const occupiedVoxels = count;
    const canopyVolumeM3 = occupiedVoxels * 8; // 2m x 2m x 2m = 8 m^3 per occupied voxel
    return { occupiedVoxels, canopyVolumeM3 };
  }

  private rebuildGediFootprints(params: SceneUpdateParams) {
    this.clearGroup(this.gediGroup, true);
    this.gediHitProxies = [];

    const isSpaceborne = params.mode === 'platforms' && params.platform === 'spaceborne';
    if (!isSpaceborne) {
      this.callbacks.onGediFootprintsUpdate([]);
      this.callbacks.onIcesatTracksUpdate([]);
      return;
    }

    if (params.spaceborneSensor === 'icesat2') {
      this.callbacks.onGediFootprintsUpdate([]);
      const tracks = generateIcesatTracks(params.dataset, params.year);
      this.callbacks.onIcesatTracksUpdate(tracks);

      for (const tr of tracks) {
        const isSel = params.selectedIcesatTrackId === tr.trackId;
        const beamColor = tr.trackId === 'A' ? 0x10b981 : 0x38bdf8;

        // 13 m narrow ground track strip
        const stripPts: THREE.Vector3[] = [];
        for (let s = 0; s <= 28; s++) {
          const t = s / 28;
          const x = THREE.MathUtils.lerp(tr.xStart, tr.xEnd, t);
          const z = THREE.MathUtils.lerp(tr.zStart, tr.zEnd, t);
          stripPts.push(new THREE.Vector3(x, groundHeightAt(x, z, params.dataset) + 0.16, z));
        }
        const stripGeo = new THREE.BufferGeometry().setFromPoints(stripPts);
        const stripMat = new THREE.LineBasicMaterial({
          color: beamColor,
          transparent: true,
          opacity: isSel ? 0.95 : 0.45,
        });
        this.gediGroup.add(new THREE.Line(stripGeo, stripMat));

        // 532 nm ATLAS single-photon return curtain
        const pCount = tr.photons.length;
        if (pCount > 0) {
          const pPos = new Float32Array(pCount * 3);
          const pCol = new Float32Array(pCount * 3);
          for (let i = 0; i < pCount; i++) {
            const ph = tr.photons[i];
            pPos[i * 3] = ph.x;
            pPos[i * 3 + 1] = ph.elevM;
            pPos[i * 3 + 2] = ph.z;
            if (ph.category === 'canopy') {
              _colorTmp.setHex(tr.trackId === 'A' ? 0x34d399 : 0x38bdf8);
            } else if (ph.category === 'ground') {
              _colorTmp.setHex(0xf59e0b);
            } else {
              _colorTmp.setHex(0xf472b6); // Solar background noise photon
            }
            if (!isSel) _colorTmp.multiplyScalar(0.65);
            pCol[i * 3] = _colorTmp.r;
            pCol[i * 3 + 1] = _colorTmp.g;
            pCol[i * 3 + 2] = _colorTmp.b;
          }
          const phGeo = new THREE.BufferGeometry();
          phGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
          phGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
          const phMat = new THREE.PointsMaterial({
            size: isSel ? 0.42 : 0.3,
            map: this.pointSpriteTex,
            vertexColors: true,
            transparent: true,
            alphaTest: 0.15,
            opacity: isSel ? 0.96 : 0.65,
            sizeAttenuation: true,
          });
          this.gediGroup.add(new THREE.Points(phGeo, phMat));
        }

        // Clickable raycast hit corridor for selecting Track A or Track B
        const midX = (tr.xStart + tr.xEnd) * 0.5;
        const midZ = (tr.zStart + tr.zEnd) * 0.5;
        const hitGeo = new THREE.BoxGeometry(3.8, 36, 44);
        const hitMesh = new THREE.Mesh(hitGeo, this.invisibleProxyMat);
        hitMesh.position.set(midX, 16, midZ);
        hitMesh.userData.icesatTrackId = tr.trackId;
        this.gediGroup.add(hitMesh);
        this.gediHitProxies.push(hitMesh);
      }
      return;
    }

    this.callbacks.onIcesatTracksUpdate([]);
    const footprints = generateGediFootprints(params.dataset, params.year);
    this.callbacks.onGediFootprintsUpdate(footprints);

    // Draw orbital ground track transect lines (Track A & Track B)
    const trackSpecs = [
      { pts: footprints.slice(0, 3), color: 0xf59e0b },
      { pts: footprints.slice(3, 6), color: 0x38bdf8 },
    ];
    for (const track of trackSpecs) {
      if (track.pts.length < 2) continue;
      const linePts: THREE.Vector3[] = [];
      for (let i = 0; i < track.pts.length - 1; i++) {
        const a = track.pts[i];
        const b = track.pts[i + 1];
        for (let s = 0; s <= 12; s++) {
          const t = s / 12;
          const x = THREE.MathUtils.lerp(a.cx, b.cx, t);
          const z = THREE.MathUtils.lerp(a.cz, b.cz, t);
          linePts.push(new THREE.Vector3(x, groundHeightAt(x, z, params.dataset) + 0.16, z));
        }
      }
      const trackGeo = new THREE.BufferGeometry().setFromPoints(linePts);
      const trackMat = new THREE.LineBasicMaterial({
        color: track.color,
        transparent: true,
        opacity: 0.45,
      });
      this.gediGroup.add(new THREE.Line(trackGeo, trackMat));
    }

    for (const fp of footprints) {
      const isSelected = params.selectedGediId === fp.id;
      const accentColor = isSelected ? 0x38bdf8 : 0xf59e0b;
      const maxCylH = Math.max(fp.rh98M + 3.0, 12.0);

      // 25 m Ground Footprint Disc
      const discGeo = new THREE.CircleGeometry(fp.radiusM, 40);
      discGeo.rotateX(-Math.PI / 2);
      const discMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: isSelected ? 0.24 : 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.set(fp.cx, fp.groundY + 0.09, fp.cz);
      this.gediGroup.add(disc);

      // Crisp 25 m Footprint Perimeter Ring
      const perimGeo = new THREE.RingGeometry(fp.radiusM * 0.96, fp.radiusM * 1.03, 48);
      perimGeo.rotateX(-Math.PI / 2);
      const perimMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: isSelected ? 0.95 : 0.72,
        side: THREE.DoubleSide,
      });
      const perim = new THREE.Mesh(perimGeo, perimMat);
      perim.position.set(fp.cx, fp.groundY + 0.13, fp.cz);
      this.gediGroup.add(perim);

      // Vertical Laser Illumination Cylinder
      const cylGeo = new THREE.CylinderGeometry(fp.radiusM, fp.radiusM, maxCylH, 32, 1, true);
      const cylMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: isSelected ? 0.11 : 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cyl = new THREE.Mesh(cylGeo, cylMat);
      cyl.position.set(fp.cx, fp.groundY + maxCylH * 0.5, fp.cz);
      this.gediGroup.add(cyl);

      // 3D Full-Waveform Energy Envelope (LatheGeometry from vertical waveform bins)
      const lathePts: THREE.Vector2[] = [];
      for (const bin of fp.waveform) {
        if (bin.heightM > maxCylH) break;
        const r = 0.28 + bin.energy * (fp.radiusM * 0.68);
        lathePts.push(new THREE.Vector2(r, bin.heightM));
      }
      if (lathePts.length >= 2) {
        const waveGeo = new THREE.LatheGeometry(lathePts, 28);
        const wavePos = waveGeo.attributes.position;
        const waveColors = new Float32Array(wavePos.count * 3);
        for (let i = 0; i < wavePos.count; i++) {
          const yLocal = wavePos.getY(i);
          const t = THREE.MathUtils.clamp(yLocal / Math.max(fp.rh98M, 8), 0, 1);
          if (t < 0.18) {
            _colorTmp.setHex(0xf59e0b); // Ground peak
          } else if (t < 0.65) {
            _colorTmp.setHex(0x10b981); // Mid-canopy energy
          } else {
            _colorTmp.setHex(0x38bdf8); // Upper canopy / roof RH98
          }
          waveColors[i * 3] = _colorTmp.r;
          waveColors[i * 3 + 1] = _colorTmp.g;
          waveColors[i * 3 + 2] = _colorTmp.b;
        }
        waveGeo.setAttribute('color', new THREE.BufferAttribute(waveColors, 3));
        const waveMat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: isSelected ? 0.62 : 0.44,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const waveMesh = new THREE.Mesh(waveGeo, waveMat);
        waveMesh.position.set(fp.cx, fp.groundY, fp.cz);
        this.gediGroup.add(waveMesh);
      }

      // RH98 Top Canopy Height Ring
      if (fp.rh98M > 1.5) {
        const rh98Geo = new THREE.RingGeometry(fp.radiusM * 0.84, fp.radiusM * 0.94, 36);
        rh98Geo.rotateX(-Math.PI / 2);
        const rh98Mat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: isSelected ? 0.95 : 0.72,
          side: THREE.DoubleSide,
        });
        const rh98Ring = new THREE.Mesh(rh98Geo, rh98Mat);
        rh98Ring.position.set(fp.cx, fp.groundY + fp.rh98M, fp.cz);
        this.gediGroup.add(rh98Ring);
      }

      // RH50 Median Energy Ring
      if (fp.rh50M > 1.0) {
        const rh50Geo = new THREE.RingGeometry(fp.radiusM * 0.56, fp.radiusM * 0.63, 32);
        rh50Geo.rotateX(-Math.PI / 2);
        const rh50Mat = new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: isSelected ? 0.85 : 0.55,
          side: THREE.DoubleSide,
        });
        const rh50Ring = new THREE.Mesh(rh50Geo, rh50Mat);
        rh50Ring.position.set(fp.cx, fp.groundY + fp.rh50M, fp.cz);
        this.gediGroup.add(rh50Ring);
      }

      // Invisible Raycast Hit Cylinder for clicking footprints in 3D
      const hitGeo = new THREE.CylinderGeometry(fp.radiusM, fp.radiusM, maxCylH, 16);
      const hitMesh = new THREE.Mesh(hitGeo, this.invisibleProxyMat);
      hitMesh.position.set(fp.cx, fp.groundY + maxCylH * 0.5, fp.cz);
      hitMesh.userData.gediFootprint = fp;
      this.gediGroup.add(hitMesh);
      this.gediHitProxies.push(hitMesh);
    }
  }

  private rebuildTlsStemSliceOverlay(params: SceneUpdateParams) {
    this.clearGroup(this.tlsSliceGroup, true);

    const isTls = params.mode === 'platforms' && params.platform === 'tls';
    if (!isTls || !this.lastPcData) {
      this.callbacks.onTlsStemUpdate(null, []);
      return;
    }

    const validTrees = this.currentObjects.filter(
      (o) => o.kind === 'tree' && o.status2021 !== 'windthrow',
    );
    if (validTrees.length === 0) {
      this.callbacks.onTlsStemUpdate(null, []);
      return;
    }

    const targetTree =
      validTrees.find((t) => t.id === params.tlsSliceTreeId) ??
      validTrees[1] ??
      validTrees[0];

    const measurement = measureTlsStemDiameter(
      this.lastPcData,
      targetTree,
      params.tlsSliceHeightM,
      params.tlsSliceThicknessM,
    );
    this.callbacks.onTlsStemUpdate(measurement, validTrees);

    const ringRadius = Math.max(
      0.16,
      (measurement.estimatedDbhCm > 0 ? measurement.estimatedDbhCm : measurement.trueDbhCm) / 200,
    );
    const sliceWorldY = targetTree.groundY + params.tlsSliceHeightM;
    const cx = targetTree.x + measurement.fittedCenterX;
    const cz = targetTree.z + measurement.fittedCenterZ;

    // 3D Cylindrical Slice Window Band on the target stem
    const bandGeo = new THREE.CylinderGeometry(
      ringRadius + 0.08,
      ringRadius + 0.08,
      params.tlsSliceThicknessM,
      32,
      1,
      true,
    );
    const bandMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.position.set(cx, sliceWorldY, cz);
    this.tlsSliceGroup.add(bandMesh);

    // Outer Caliper Ring around slice height
    const caliperGeo = new THREE.RingGeometry(ringRadius + 0.14, ringRadius + 0.28, 36);
    caliperGeo.rotateX(-Math.PI / 2);
    const caliperMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const caliperRing = new THREE.Mesh(caliperGeo, caliperMat);
    caliperRing.position.set(cx, sliceWorldY, cz);
    this.tlsSliceGroup.add(caliperRing);

    // Ground locator ring under measured tree
    const baseGeo = new THREE.RingGeometry(0.95, 1.15, 32);
    baseGeo.rotateX(-Math.PI / 2);
    const baseMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const baseRing = new THREE.Mesh(baseGeo, baseMat);
    baseRing.position.set(targetTree.x, targetTree.groundY + 0.1, targetTree.z);
    this.tlsSliceGroup.add(baseRing);
  }

  private updateChmSurface() {
    const geo = this.chmSurfaceMesh.geometry as THREE.PlaneGeometry;
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const maxHScale = this.currentParams?.dataset === 'rainforest' ? 33.5 : 23.5;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = -pos.getY(i);

      let chmH = 0;
      for (const obj of this.currentObjects) {
        if (obj.status2021 === 'windthrow') continue;
        if (obj.kind === 'building') {
          if (
            Math.abs(wx - obj.x) <= (obj.widthM ?? 10) * 0.5 &&
            Math.abs(wz - obj.z) <= (obj.depthM ?? 10) * 0.5
          ) {
            if (obj.heightM > chmH) chmH = obj.heightM;
          }
        } else {
          const d = Math.hypot(wx - obj.x, wz - obj.z);
          const cr = obj.crownRadiusM ?? 3.2;
          if (d < cr) {
            const frac = 1 - d / cr;
            const profile =
              obj.label === 'Spruce' || obj.label === 'Pine'
                ? obj.heightM * (0.35 + 0.65 * frac)
                : obj.heightM * Math.pow(frac, 0.35);
            if (profile > chmH) chmH = profile;
          }
        }
      }
      pos.setZ(i, chmH);

      const t = THREE.MathUtils.clamp(chmH / maxHScale, 0, 1);
      if (t < 0.05) {
        _colorTmp.setHex(0x1e293b);
      } else if (t < 0.45) {
        _colorTmp.setHex(0x0284c7).lerp(_colEmerald, t / 0.45);
      } else {
        _colorTmp.setHex(0x10b981).lerp(_colYellow, (t - 0.45) / 0.55);
      }
      colors[i * 3] = _colorTmp.r;
      colors[i * 3 + 1] = _colorTmp.g;
      colors[i * 3 + 2] = _colorTmp.b;
    }

    pos.needsUpdate = true;
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
  }

  private rebuildScannerRig(params: SceneUpdateParams) {
    this.clearGroup(this.scannerGroup, true);
    this.airborneRig = null;
    this.droneWaypoints = [];
    this.overviewGridPts = [];
    this.overviewGridCumDists = [];
    this.overviewGridTotalDist = 0;
    this.orbitalRig = null;

    if (params.mode !== 'platforms' && params.mode !== 'overview') return;
    const plat: ScanPlatform = params.mode === 'platforms' ? params.platform : 'als';

    if (plat === 'tls') {
      const stations = getActiveTlsStations(params.tlsStationMode, params.tlsCustomIds);
      const turretHeads: THREE.Vector3[] = [];
      for (let idx = 0; idx < stations.length; idx++) {
        const st = stations[idx];
        const rig = buildScannerRig('tls');
        const gy = groundHeightAt(st.x, st.z, params.dataset);
        rig.position.set(st.x, gy, st.z);
        this.scannerGroup.add(rig);
        turretHeads.push(new THREE.Vector3(st.x, gy + 1.72, st.z));

        const isLatest = idx === stations.length - 1;
        const ringGeo = new THREE.RingGeometry(1.05, 1.25, 32);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: stations.length > 1 ? (isLatest ? 0x38bdf8 : 0x34d399) : 0x38bdf8,
          transparent: true,
          opacity: isLatest ? 0.92 : 0.68,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(st.x, gy + 0.08, st.z);
        this.scannerGroup.add(ring);
      }

      // Draw co-registration baseline triangle (Stn A-B-C) or surveyor walk path for grid campaigns
      if (turretHeads.length === 3 && params.tlsStationMode === 'all') {
        const loopPts = [turretHeads[0], turretHeads[1], turretHeads[2], turretHeads[0]];
        const tieGeo = new THREE.BufferGeometry().setFromPoints(loopPts);
        const tieMat = new THREE.LineBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.55,
        });
        this.scannerGroup.add(new THREE.Line(tieGeo, tieMat));
      } else if (turretHeads.length > 1) {
        const pathGeo = new THREE.BufferGeometry().setFromPoints(turretHeads);
        const pathMat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.72,
        });
        this.scannerGroup.add(new THREE.Line(pathGeo, pathMat));
      }
    } else if (plat === 'als') {
      const dm = params.droneMission;
      const effectivePattern = params.mode === 'overview' ? 'ns' : dm.pattern;
      const effectiveSpacing = params.mode === 'overview' ? 14 : dm.spacingM;
      const effectiveAlt = params.mode === 'overview' ? 400 : dm.altitudeM;
      const plan = generateDroneWaypoints(effectivePattern, effectiveSpacing, effectiveAlt);
      this.droneWaypoints = plan.waypoints;

      if (params.mode === 'overview' && plan.waypoints.length >= 2) {
        // Close the serpentine N-S grid back to waypoint[0] for continuous scientific grid sweeps
        const closed = [...plan.waypoints, plan.waypoints[0].clone()];
        const cum: number[] = [0];
        let acc = 0;
        for (let i = 0; i < closed.length - 1; i++) {
          acc += closed[i].distanceTo(closed[i + 1]);
          cum.push(acc);
        }
        this.overviewGridPts = closed;
        this.overviewGridCumDists = cum;
        this.overviewGridTotalDist = acc;
      }

      // Render planned survey flight lines in 3D sky above the forest plot
      if (params.mode === 'platforms' && plan.waypoints.length >= 2) {
        const flightGeo = new THREE.BufferGeometry().setFromPoints(plan.waypoints);
        const flightMat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.45,
        });
        this.scannerGroup.add(new THREE.Line(flightGeo, flightMat));

        const wpGeo = new THREE.SphereGeometry(0.28, 10, 10);
        const wpMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
        for (const wp of plan.waypoints) {
          const m = new THREE.Mesh(wpGeo, wpMat);
          m.position.copy(wp);
          this.scannerGroup.add(m);
        }
      }

      const rig = buildDroneRig(params.mode === 'platforms' ? dm.altitudeM : 400);
      rig.position.set(plan.waypoints[0]?.x ?? -14, plan.sceneFlightY, plan.waypoints[0]?.z ?? 0);
      if (plan.waypoints.length >= 2) {
        const dx0 = plan.waypoints[1].x - plan.waypoints[0].x;
        const dz0 = plan.waypoints[1].z - plan.waypoints[0].z;
        if (Math.hypot(dx0, dz0) > 0.01) {
          rig.rotation.y = Math.atan2(-dz0, dx0);
        }
      }
      const swathConeH = Math.max(20, plan.sceneFlightY - 4);
      const swathConeR = dm.altitudeM <= 60 ? 7.2 : dm.altitudeM <= 160 ? 11.5 : 15.0;
      const swathGeo = new THREE.ConeGeometry(swathConeR, swathConeH, 4, 1, true);
      swathGeo.rotateY(Math.PI / 4);
      const swathMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const swath = new THREE.Mesh(swathGeo, swathMat);
      swath.position.set(0.15, -swathConeH * 0.5 - 0.3, 0);
      rig.add(swath);
      this.airborneRig = rig;
      this.scannerGroup.add(rig);

      if (params.mode === 'platforms') {
        this.setDroneVisualProgress(dm.progress);
      }
    } else {
      const isIcesat = params.spaceborneSensor === 'icesat2';
      const rig = buildScannerRig('spaceborne');
      rig.position.set(-11, 42, 0);
      const beamMat = new THREE.MeshBasicMaterial({
        color: isIcesat ? 0x22d3ee : 0xf59e0b,
        transparent: true,
        opacity: isIcesat ? 0.16 : 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beamGeo = isIcesat
        ? new THREE.CylinderGeometry(0.22, 2.7, 40, 20, 1, true)
        : new THREE.CylinderGeometry(0.3, 5.5, 40, 24, 1, true);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, -21, 0);
      rig.add(beam);
      this.orbitalRig = rig;
      this.scannerGroup.add(rig);
    }
  }

  private rebuildSegmentationOverlays(params: SceneUpdateParams, isNormalized: boolean) {
    this.clearGroup(this.segmentationGroup, true);

    if (params.mode === 'disturbances') {
      const ds: DatasetId = params.dataset === 'urban' ? 'forest' : params.dataset;
      const sev = THREE.MathUtils.clamp(params.disturbanceSeverity / 100, 0.3, 0.95);
      if (params.disturbanceType === 'logging') {
        const cutXMin = 12 - sev * 26;
        const cutPts: THREE.Vector3[] = [];
        const addSeg = (x0: number, z0: number, x1: number, z1: number) => {
          for (let s = 0; s <= 18; s++) {
            const t = s / 18;
            const x = THREE.MathUtils.lerp(x0, x1, t);
            const z = THREE.MathUtils.lerp(z0, z1, t);
            cutPts.push(new THREE.Vector3(x, groundHeightAt(x, z, ds) + 0.25, z));
          }
        };
        addSeg(cutXMin, -18.5, 22, -18.5);
        addSeg(22, -18.5, 22, 18.5);
        addSeg(22, 18.5, cutXMin, 18.5);
        addSeg(cutXMin, 18.5, cutXMin, -18.5);
        const rectGeo = new THREE.BufferGeometry().setFromPoints(cutPts);
        const rectMat = new THREE.LineBasicMaterial({ color: 0xeab308, transparent: true, opacity: 0.9 });
        this.segmentationGroup.add(new THREE.Line(rectGeo, rectMat));
      } else {
        const r = params.disturbanceType === 'windthrow' ? 7.5 + sev * 11.5 : 10 + sev * 16;
        const cx = params.disturbanceType === 'fire' ? 4.0 : 2.0;
        const cz = 0.5;
        const zonePts: THREE.Vector3[] = [];
        const segs = 64;
        for (let i = 0; i <= segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const x = cx + Math.cos(ang) * r;
          const z = cz + Math.sin(ang) * r;
          zonePts.push(new THREE.Vector3(x, groundHeightAt(x, z, ds) + 0.25, z));
        }
        const zoneHex =
          params.disturbanceType === 'fire'
            ? 0xf97316
            : params.disturbanceType === 'windthrow'
              ? 0x38bdf8
              : 0x10b981;
        const zoneGeo = new THREE.BufferGeometry().setFromPoints(zonePts);
        const zoneMat = new THREE.LineBasicMaterial({
          color: zoneHex,
          transparent: true,
          opacity: 0.85,
        });
        this.segmentationGroup.add(new THREE.Line(zoneGeo, zoneMat));
      }
      return;
    }

    if (params.mode !== 'pipeline') return;

    if (params.pipelineStage === 'segmentation' || params.pipelineStage === 'calibration') {
      for (const obj of this.currentObjects) {
        if (obj.status2021 === 'windthrow') continue;
        const isSelected = params.selectedObjectId === obj.id;
        const colorHex = OBJECT_PALETTE[obj.id % OBJECT_PALETTE.length];
        const yBase = isNormalized ? 0 : obj.groundY;

        if (obj.kind === 'building') {
          const w = obj.widthM ?? 10;
          const d = obj.depthM ?? 10;
          const boxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, obj.heightM, d));
          const lineMat = new THREE.LineBasicMaterial({
            color: isSelected ? 0xffffff : colorHex,
            transparent: true,
            opacity: isSelected ? 1 : 0.72,
          });
          const wire = new THREE.LineSegments(boxGeo, lineMat);
          wire.position.set(obj.x, yBase + obj.heightM * 0.5, obj.z);
          this.segmentationGroup.add(wire);
        } else {
          const cr = obj.crownRadiusM ?? 3.2;
          const ringGeo = new THREE.RingGeometry(cr * 0.92, cr * (isSelected ? 1.08 : 1.0), 28);
          ringGeo.rotateX(-Math.PI / 2);
          const ringMat = new THREE.MeshBasicMaterial({
            color: isSelected ? 0xffffff : colorHex,
            transparent: true,
            opacity: isSelected ? 0.95 : 0.65,
            side: THREE.DoubleSide,
          });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.position.set(obj.x, yBase + 0.14, obj.z);
          this.segmentationGroup.add(ring);

          if (isSelected) {
            const cylGeo = new THREE.CylinderGeometry(cr, cr, obj.heightM, 24, 1, true);
            const cylMat = new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.16,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
            const cyl = new THREE.Mesh(cylGeo, cylMat);
            cyl.position.set(obj.x, yBase + obj.heightM * 0.5, obj.z);
            this.segmentationGroup.add(cyl);
          }
        }
      }
    } else if (params.pipelineStage === 'dynamics') {
      const zoneGeo = new THREE.RingGeometry(8.5, 9.0, 48);
      zoneGeo.rotateX(-Math.PI / 2);
      const zoneColor =
        params.year === 2021 ? 0xef4444 : params.year === 2026 ? 0x10b981 : 0x38bdf8;
      const zoneMat = new THREE.MeshBasicMaterial({
        color: zoneColor,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const zoneRing = new THREE.Mesh(zoneGeo, zoneMat);
      if (params.dataset === 'urban') {
        zoneRing.position.set(12.5, 0.15, 6.0);
      } else if (params.dataset === 'alpine') {
        zoneRing.position.set(-11.5, 0.15, -1.5);
      } else {
        zoneRing.position.set(9.4, 0.15, 3.0);
      }
      this.segmentationGroup.add(zoneRing);
    }
  }

  private rebuildPulseVisualization(params: SceneUpdateParams) {
    this.clearGroup(this.pulseGroup, true);
    this.pulsePacketMesh = null;
    if (params.mode !== 'physics' || !params.pulseResult) return;

    const res = params.pulseResult;
    const sensorY = 38.0;
    const sensorOrigin = new THREE.Vector3(
      res.beamX - Math.tan(THREE.MathUtils.degToRad(res.scanAngleDeg)) * 14.0,
      sensorY,
      res.beamZ,
    );
    const groundY = res.groundElevationM;
    const lastRetElev = res.returns[res.returns.length - 1]?.elevationM ?? groundY;
    const endPoint = new THREE.Vector3(
      res.beamX,
      res.hasGroundHit ? groundY : lastRetElev,
      res.beamZ,
    );
    this.pulseStartVec.copy(sensorOrigin);
    this.pulseEndVec.copy(endPoint);

    const emitter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.35, 0.7, 16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.7, roughness: 0.25 }),
    );
    emitter.position.copy(sensorOrigin);
    this.pulseGroup.add(emitter);

    const beamLen = sensorOrigin.distanceTo(endPoint);
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, res.beamFootprintM * 0.55, beamLen, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beamMesh.position.copy(sensorOrigin).lerp(endPoint, 0.5);
    beamMesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      endPoint.clone().sub(sensorOrigin).normalize(),
    );
    this.pulseGroup.add(beamMesh);

    const packetMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    packetMesh.visible = this.pulseAnimElapsed >= 0 && this.pulseAnimElapsed < 0.7;
    packetMesh.position.copy(sensorOrigin);
    this.pulsePacketMesh = packetMesh;
    this.pulseGroup.add(packetMesh);

    for (const ret of res.returns) {
      const denom = Math.max(0.5, sensorY - endPoint.y);
      const t = (sensorY - ret.elevationM) / denom;
      const pt = sensorOrigin.clone().lerp(endPoint, THREE.MathUtils.clamp(t, 0, 1));
      const colorHex =
        ret.label === 'Building Roof'
          ? 0xf472b6
          : ret.returnNumber === 1
            ? 0x38bdf8
            : ret.returnNumber === 2
              ? 0x10b981
              : 0xf59e0b;

      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 16, 16),
        new THREE.MeshBasicMaterial({ color: colorHex }),
      );
      marker.position.copy(pt);
      this.pulseGroup.add(marker);

      const echoRingGeo = new THREE.RingGeometry(0.7, 1.0, 24);
      echoRingGeo.rotateX(-Math.PI / 2);
      const echoRing = new THREE.Mesh(
        echoRingGeo,
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        }),
      );
      echoRing.position.copy(pt);
      this.pulseGroup.add(echoRing);
    }
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouseVec, this.camera);

    if (
      this.currentParams?.mode === 'platforms' &&
      this.currentParams.platform === 'spaceborne' &&
      this.gediHitProxies.length > 0
    ) {
      const gediHits = this.raycaster.intersectObjects(this.gediHitProxies, false);
      if (gediHits.length > 0) {
        const hitData = gediHits[0].object.userData;
        if (hitData.icesatTrackId) {
          this.callbacks.onIcesatTrackSelect(hitData.icesatTrackId as 'A' | 'B');
          return;
        }
        const fp = hitData.gediFootprint as GediFootprintData;
        this.callbacks.onGediSelect(fp);
        return;
      }
    }

    if (this.objectHitProxies.length === 0) return;
    const hits = this.raycaster.intersectObjects(this.objectHitProxies, false);
    if (hits.length > 0) {
      const obj = hits[0].object.userData.sceneObject as SceneObjectRecord;
      this.callbacks.onObjectSelect(obj);
    } else if (this.currentParams?.selectedObjectId) {
      this.callbacks.onObjectSelect(null);
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLContextError('3D WebGL context interrupted. Restoring viewport...');
  };

  private handleContextRestored = () => {
    this.callbacks.onWebGLContextError(null);
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    if (this.cameraTransitionActive) {
      const lambda = 5.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, lambda, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, lambda, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, lambda, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camTargetLook.x, lambda, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camTargetLook.y, lambda, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camTargetLook.z, lambda, delta);

      if (this.camera.position.distanceTo(_camTargetPos) < 0.08) {
        this.cameraTransitionActive = false;
      }
    }

    if (this.airborneRig) {
      // Ambient scientific grid sweep in overview; in Platforms->ALS Mission, follow exact mission path!
      if (
        this.currentParams?.mode === 'overview' &&
        this.overviewGridPts.length >= 2 &&
        this.overviewGridTotalDist > 0
      ) {
        const cruiseSpeed = 10.5;
        const distAlong = (elapsed * cruiseSpeed) % this.overviewGridTotalDist;
        let segIdx = 0;
        while (
          segIdx < this.overviewGridCumDists.length - 2 &&
          this.overviewGridCumDists[segIdx + 1] < distAlong
        ) {
          segIdx++;
        }
        const d0 = this.overviewGridCumDists[segIdx];
        const d1 = this.overviewGridCumDists[segIdx + 1];
        const segLen = Math.max(0.001, d1 - d0);
        const frac = THREE.MathUtils.clamp((distAlong - d0) / segLen, 0, 1);
        const p0 = this.overviewGridPts[segIdx];
        const p1 = this.overviewGridPts[segIdx + 1];

        this.airborneRig.position.lerpVectors(p0, p1, frac);

        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        if (Math.hypot(dx, dz) > 0.01) {
          const targetYaw = Math.atan2(-dz, dx);
          let diff = targetYaw - this.airborneRig.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.airborneRig.rotation.y += diff * Math.min(1, delta * 9);
        }
      }
    }
    if (this.orbitalRig) {
      const cycle = (elapsed * 3.4) / 40;
      const passIndex = Math.floor(cycle) % 2;
      const t = cycle - Math.floor(cycle);
      const z = THREE.MathUtils.lerp(-20, 20, t);
      const x = passIndex === 0 ? THREE.MathUtils.lerp(-13, -9, t) : THREE.MathUtils.lerp(9, 13, t);
      this.orbitalRig.position.set(x, 42, z);
    }

    if (this.pulseAnimElapsed >= 0 && this.pulsePacketMesh) {
      this.pulseAnimElapsed += delta;
      const duration = 0.65;
      if (this.pulseAnimElapsed <= duration) {
        const p = this.pulseAnimElapsed / duration;
        // Round-trip visual flight: down (0..0.55) then up echo reflection (0.55..1.0)
        const frac = p <= 0.55 ? p / 0.55 : 1 - (p - 0.55) / 0.45;
        this.pulsePacketMesh.visible = true;
        this.pulsePacketMesh.position.lerpVectors(this.pulseStartVec, this.pulseEndVec, frac);
      } else {
        this.pulsePacketMesh.visible = false;
        this.pulseAnimElapsed = -1;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearGroup(this.referenceObjectsGroup, false);
    this.clearGroup(this.scannerGroup, true);
    this.clearGroup(this.segmentationGroup, true);
    this.clearGroup(this.pulseGroup, true);
    this.clearGroup(this.gediGroup, true);
    this.clearGroup(this.tlsSliceGroup, true);
    this.clearGroup(this.voxelGroup, true);
    Object.values(this.sharedMaterials).forEach((m) => m.dispose());
    this.invisibleProxyMat.dispose();

    const disposeMesh = (mesh: THREE.Object3D) => {
      mesh.traverse((child) => {
        const m = child as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    };
    disposeMesh(this.terrainMesh);
    disposeMesh(this.flatDatumPlane);
    disposeMesh(this.dtmWireMesh);
    disposeMesh(this.chmSurfaceMesh);
    disposeMesh(this.urbanRoadMesh);

    if (this.pointCloudObj) {
      this.pointCloudObj.geometry.dispose();
      (this.pointCloudObj.material as THREE.Material).dispose();
    }
    if (this.plotBoundaryLine) {
      this.plotBoundaryLine.geometry.dispose();
      (this.plotBoundaryLine.material as THREE.Material).dispose();
    }
    this.pointSpriteTex.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
