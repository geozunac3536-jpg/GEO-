/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GeoSigma 3D Translucent Globe (Three.js)
 * Renders translucent Earth shell, all world political divisions (world-atlas 50m),
 * distinctive tectonic fault lines (subduction, divergent ridges, transform faults),
 * focal zone ring (Orizaba-Córdoba), and interactive magnitude-scaled seismic markers.
 */

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mesh as topoMesh } from 'topojson-client';
import countriesAtlas from 'world-atlas/countries-50m.json';
import { OMNIKERNEL_CONFIG, Region } from './omnikernel';
import { TECTONIC_FAULTS, FaultType } from './tectonicPlates';
import { FRAGILIDAD_CONFIG, FragilityCell } from './fragilidad';

export interface ProspectiveQuadrantMarker {
  id: string;
  lat: number;
  lng: number;
  quadrantLabel: string;
  nombre: string;
  mag_max: number;
  score_tcds: number;
  psi?: number;
  tier: 1 | 2 | 3 | 4;
  riskLevel: string;
  ventana: string;
  probableIso: string;
  fechaProbable: string;
  rangoFechas: string;
  horizonLabel: string;
  vftLocal: number;
  bLocal: number;
  magProyectada: string;
  isRecalculatedCycle?: boolean;
  inWindow: boolean;
  matchedLive?: {
    liveMag: number;
    liveRegion: string;
    liveTimestampIso: string;
    priorFechaProbable?: string;
  };
  sourceZone?: Region;
}

export interface Globe3DHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  flyTo: (lat: number, lng: number, distance?: number) => void;
  renderNow: () => void;
}

interface Globe3DProps {
  zones: Region[];
  prospectiveQuadrants?: ProspectiveQuadrantMarker[];
  /** Celdas del campo de fragilidad (no basales) a iluminar con radio RADIO_KM. */
  fragilityCells?: FragilityCell[];
  /** Ventanas de fragilidad tectónica: borde de la celda de 5°. */
  ventanas?: { latMin: number; latMax: number; lonMin: number; lonMax: number; estado: 'abierta' | 'freno' | 'vp' }[];
  selectedZone: Region | null;
  userLoc: [number, number] | null;
  isDark: boolean;
  focalCount: number;
  autoRotate: boolean;
  activeWindowHours?: number;
  onSelectZone: (zone: Region) => void;
  onSelectQuadrant?: (q: ProspectiveQuadrantMarker) => void;
  onSelectFocal: () => void;
}

const GLOBE_RADIUS = 1.0;
const DEFAULT_CAMERA_LAT = 20;
const DEFAULT_CAMERA_LNG = -55;
const DEFAULT_DISTANCE = 2.75;
const MIN_DISTANCE = 1.42;
const MAX_DISTANCE = 4.6;

// Reusable math objects (zero GC in render loop)
const _up = new THREE.Vector3(0, 1, 0);
const _tmpNormal = new THREE.Vector3();
const _tmpCamDir = new THREE.Vector3();
const _tmpTargetPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();

export function latLngToVector3(
  lat: number,
  lng: number,
  radius = GLOBE_RADIUS,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lng + 180);
  out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return out;
}

function appendGreatCircleSegments(
  coords: Array<[number, number]>, // [lng, lat]
  radius: number,
  outPositions: number[],
  maxStepDeg = 3.5
) {
  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i];
    const [lon2, lat2] = coords[i + 1];
    // Skip antimeridian wrap artifacts
    if (Math.abs(lon2 - lon1) > 180) continue;

    const span = Math.max(Math.abs(lon2 - lon1), Math.abs(lat2 - lat1));
    const steps = Math.max(1, Math.ceil(span / maxStepDeg));

    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const a = latLngToVector3(
        lat1 + (lat2 - lat1) * t0,
        lon1 + (lon2 - lon1) * t0,
        radius
      );
      const b = latLngToVector3(
        lat1 + (lat2 - lat1) * t1,
        lon1 + (lon2 - lon1) * t1,
        radius
      );
      outPositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
}

function buildPoliticalBordersGeometry(): {
  coastGeometry: THREE.BufferGeometry;
  bordersGeometry: THREE.BufferGeometry;
} {
  const topology = countriesAtlas as any;
  const countriesObj = topology.objects.countries;

  // Coastlines (outer country boundaries shared with ocean)
  const coastLines = topoMesh(topology, countriesObj, (a: any, b: any) => a === b);
  const coastPos: number[] = [];
  coastLines.coordinates.forEach((line: any) => {
    appendGreatCircleSegments(line as Array<[number, number]>, 1.004, coastPos, 4.5);
  });
  const coastGeometry = new THREE.BufferGeometry();
  coastGeometry.setAttribute('position', new THREE.Float32BufferAttribute(coastPos, 3));

  // Internal political divisions between sovereign nations
  const internalLines = topoMesh(topology, countriesObj, (a: any, b: any) => a !== b);
  const borderPos: number[] = [];
  internalLines.coordinates.forEach((line: any) => {
    appendGreatCircleSegments(line as Array<[number, number]>, 1.005, borderPos, 4.0);
  });
  const bordersGeometry = new THREE.BufferGeometry();
  bordersGeometry.setAttribute('position', new THREE.Float32BufferAttribute(borderPos, 3));

  return { coastGeometry, bordersGeometry };
}

function buildGraticuleGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const r = 1.002;
  // Parallels every 30 deg
  for (let lat = -60; lat <= 60; lat += 30) {
    const ring: Array<[number, number]> = [];
    for (let lon = -180; lon <= 180; lon += 6) {
      ring.push([lon, lat]);
    }
    appendGreatCircleSegments(ring, r, positions, 6);
  }
  // Meridians every 30 deg
  for (let lon = -180; lon < 180; lon += 30) {
    const line: Array<[number, number]> = [];
    for (let lat = -84; lat <= 84; lat += 6) {
      line.push([lon, lat]);
    }
    appendGreatCircleSegments(line, r, positions, 6);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geom;
}

function buildFaultGeometries(): Record<FaultType, THREE.BufferGeometry> {
  const buckets: Record<FaultType, number[]> = {
    subduction: [],
    divergent: [],
    transform: []
  };

  TECTONIC_FAULTS.forEach((fault) => {
    const lonLatCoords = fault.coords.map(([lat, lon]) => [lon, lat] as [number, number]);
    appendGreatCircleSegments(lonLatCoords, 1.010, buckets[fault.type], 2.5);

    // Subtle subduction perpendicular ticks for instant visual distinction
    if (fault.type === 'subduction') {
      for (let i = 0; i < fault.coords.length - 1; i++) {
        const [lat1, lon1] = fault.coords[i];
        const [lat2, lon2] = fault.coords[i + 1];
        if (Math.abs(lon2 - lon1) > 180) continue;

        const midLat = (lat1 + lat2) * 0.5;
        const midLon = (lon1 + lon2) * 0.5;
        const pMid = latLngToVector3(midLat, midLon, 1.010);
        const pNext = latLngToVector3(lat2, lon2, 1.010);
        const tangent = pNext.clone().sub(pMid).normalize();
        const normal = pMid.clone().normalize();
        const perp = new THREE.Vector3().crossVectors(normal, tangent).normalize();
        const tickEnd = pMid
          .clone()
          .addScaledVector(perp, 0.022)
          .normalize()
          .multiplyScalar(1.010);
        buckets.subduction.push(pMid.x, pMid.y, pMid.z, tickEnd.x, tickEnd.y, tickEnd.z);
      }
    }
  });

  const makeGeom = (arr: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    return g;
  };

  return {
    subduction: makeGeom(buckets.subduction),
    divergent: makeGeom(buckets.divergent),
    transform: makeGeom(buckets.transform)
  };
}

function buildGeoCircleGeometry(
  centerLat: number,
  centerLon: number,
  radiusKm: number,
  globeRadius = 1.013,
  segments = 72
): THREE.BufferGeometry {
  const centerDir = latLngToVector3(centerLat, centerLon, 1).normalize();
  const ref = Math.abs(centerDir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const tangentU = new THREE.Vector3().crossVectors(ref, centerDir).normalize();
  const tangentV = new THREE.Vector3().crossVectors(centerDir, tangentU).normalize();
  const angularRadius = radiusKm / 6371.0;

  const positions: number[] = [];
  for (let i = 0; i < segments; i++) {
    // Dashed effect: draw every other segment pair cleanly
    if (i % 2 === 1) continue;
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;

    const p0 = centerDir
      .clone()
      .multiplyScalar(Math.cos(angularRadius))
      .addScaledVector(tangentU, Math.sin(angularRadius) * Math.cos(a0))
      .addScaledVector(tangentV, Math.sin(angularRadius) * Math.sin(a0))
      .multiplyScalar(globeRadius);

    const p1 = centerDir
      .clone()
      .multiplyScalar(Math.cos(angularRadius))
      .addScaledVector(tangentU, Math.sin(angularRadius) * Math.cos(a1))
      .addScaledVector(tangentV, Math.sin(angularRadius) * Math.sin(a1))
      .multiplyScalar(globeRadius);

    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return g;
}

function buildGeoCapGeometry(
  centerLat: number,
  centerLon: number,
  radiusKm: number,
  globeRadius = 1.011,
  segments = 64
): THREE.BufferGeometry {
  const centerDir = latLngToVector3(centerLat, centerLon, 1).normalize();
  const ref = Math.abs(centerDir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const tangentU = new THREE.Vector3().crossVectors(ref, centerDir).normalize();
  const tangentV = new THREE.Vector3().crossVectors(centerDir, tangentU).normalize();
  const ang = radiusKm / 6371.0;
  const center = centerDir.clone().multiplyScalar(globeRadius);
  const rim: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    rim.push(
      centerDir
        .clone()
        .multiplyScalar(Math.cos(ang))
        .addScaledVector(tangentU, Math.sin(ang) * Math.cos(a))
        .addScaledVector(tangentV, Math.sin(ang) * Math.sin(a))
        .multiplyScalar(globeRadius)
    );
  }
  const positions: number[] = [];
  for (let i = 0; i < segments; i++) {
    positions.push(center.x, center.y, center.z, rim[i].x, rim[i].y, rim[i].z, rim[i + 1].x, rim[i + 1].y, rim[i + 1].z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return g;
}

interface MarkerRecord {
  hitMesh: THREE.Mesh;
}

export const Globe3D = forwardRef<Globe3DHandle, Globe3DProps>(function Globe3D(
  {
    zones,
    prospectiveQuadrants = [],
    fragilityCells = [],
    ventanas = [],
    selectedZone,
    userLoc,
    isDark,
    focalCount,
    autoRotate,
    activeWindowHours = 24,
    onSelectZone,
    onSelectQuadrant,
    onSelectFocal
  },
  ref
) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredInfo, setHoveredInfo] = useState<{
    zone?: Region;
    inWindow?: boolean;
    quadrant?: ProspectiveQuadrantMarker;
    isFocal?: boolean;
    x: number;
    y: number;
  } | null>(null);

  // Refs for callbacks & live state inside Three.js handlers
  const onSelectZoneRef = useRef(onSelectZone);
  onSelectZoneRef.current = onSelectZone;
  const onSelectQuadrantRef = useRef(onSelectQuadrant);
  onSelectQuadrantRef.current = onSelectQuadrant;
  const onSelectFocalRef = useRef(onSelectFocal);
  onSelectFocalRef.current = onSelectFocal;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  // Imperative scene references
  const sceneObjsRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    glassMat: THREE.MeshPhysicalMaterial;
    innerShellMat: THREE.MeshBasicMaterial;
    fresnelMat: THREE.ShaderMaterial;
    coastMat: THREE.LineBasicMaterial;
    borderMat: THREE.LineBasicMaterial;
    graticuleMat: THREE.LineBasicMaterial;
    markersGroup: THREE.Group;
    prospectiveGroup: THREE.Group;
    fragilityGroup: THREE.Group;
    ventanasGroup: THREE.Group;
    userGroup: THREE.Group;
    selectionRing: THREE.Mesh;
    focalBeaconHit: THREE.Mesh;
    markerRecords: MarkerRecord[];
    prospectiveRecords: MarkerRecord[];
    flyTarget: { pos: THREE.Vector3; active: boolean };
    zoomTargetDist: { dist: number | null };
  } | null>(null);

  useImperativeHandle(ref, () => ({
    zoomIn: () => {
      const s = sceneObjsRef.current;
      if (!s) return;
      const cur = s.camera.position.length();
      s.zoomTargetDist.dist = Math.max(MIN_DISTANCE, cur * 0.8);
    },
    zoomOut: () => {
      const s = sceneObjsRef.current;
      if (!s) return;
      const cur = s.camera.position.length();
      s.zoomTargetDist.dist = Math.min(MAX_DISTANCE, cur * 1.25);
    },
    resetView: () => {
      const s = sceneObjsRef.current;
      if (!s) return;
      latLngToVector3(DEFAULT_CAMERA_LAT, DEFAULT_CAMERA_LNG, DEFAULT_DISTANCE, s.flyTarget.pos);
      s.flyTarget.active = true;
      s.zoomTargetDist.dist = null;
    },
    flyTo: (lat: number, lng: number, distance = 2.05) => {
      const s = sceneObjsRef.current;
      if (!s) return;
      const clampedDist = THREE.MathUtils.clamp(distance, MIN_DISTANCE, MAX_DISTANCE);
      latLngToVector3(lat, lng, clampedDist, s.flyTarget.pos);
      s.flyTarget.active = true;
      s.zoomTargetDist.dist = null;
    },
    renderNow: () => {
      const s = sceneObjsRef.current;
      if (!s) return;
      s.renderer.render(s.scene, s.camera);
    }
  }));

  // --- Inicialización Única de Escena Three.js ---
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : (gl as WebGLRenderingContext).RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const initPos = latLngToVector3(DEFAULT_CAMERA_LAT, DEFAULT_CAMERA_LNG, DEFAULT_DISTANCE);
    camera.position.copy(initPos);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Studio reflection environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Balanced lighting rig (warm key + cool fill)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.15);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.65);
    keyLight.position.set(4, 3, 4);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-4, -2, -3);
    scene.add(rimLight);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.85;
    controls.minDistance = MIN_DISTANCE;
    controls.maxDistance = MAX_DISTANCE;
    controls.autoRotateSpeed = 0.35;

    const flyTarget = { pos: new THREE.Vector3(), active: false };
    const zoomTargetDist: { dist: number | null } = { dist: null };

    const handleControlStart = () => {
      flyTarget.active = false;
      zoomTargetDist.dist = null;
    };
    controls.addEventListener('start', handleControlStart);

    // 1. Inner translucent core (gives glass depth so far-side divisions stay soft & readable)
    const innerShellGeom = new THREE.SphereGeometry(0.985, 48, 48);
    const innerShellMat = new THREE.MeshBasicMaterial({
      color: isDarkRef.current ? 0x0b1628 : 0xdbeafe,
      transparent: true,
      opacity: isDarkRef.current ? 0.42 : 0.34,
      depthWrite: false
    });
    const innerShell = new THREE.Mesh(innerShellGeom, innerShellMat);
    innerShell.renderOrder = 1;
    scene.add(innerShell);

    // 2. Translucent crystal globe shell
    const glassGeom = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: isDarkRef.current ? 0x0f2744 : 0xe0f2fe,
      roughness: 0.16,
      metalness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 0.38,
      ior: 1.36,
      thickness: 0.35,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
      depthWrite: false,
      side: THREE.FrontSide
    });
    const glassGlobe = new THREE.Mesh(glassGeom, glassMat);
    glassGlobe.renderOrder = 2;
    scene.add(glassGlobe);

    // 3. Atmospheric Fresnel Halo
    const fresnelGeom = new THREE.SphereGeometry(1.045, 48, 48);
    const fresnelMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(isDarkRef.current ? 0x38bdf8 : 0x0284c7) },
        uOpacity: { value: isDarkRef.current ? 0.55 : 0.3 }
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 3.2);
          gl_FragColor = vec4(uColor, rim * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide
    });
    const fresnelMesh = new THREE.Mesh(fresnelGeom, fresnelMat);
    fresnelMesh.renderOrder = 0;
    scene.add(fresnelMesh);

    // 4. Delicate 30° Graticule
    const graticuleGeom = buildGraticuleGeometry();
    const graticuleMat = new THREE.LineBasicMaterial({
      color: isDarkRef.current ? 0x38bdf8 : 0x64748b,
      transparent: true,
      opacity: isDarkRef.current ? 0.10 : 0.12,
      depthWrite: false
    });
    const graticuleLines = new THREE.LineSegments(graticuleGeom, graticuleMat);
    graticuleLines.renderOrder = 3;
    scene.add(graticuleLines);

    // 5. All Political Divisions + Coastlines (world-atlas/countries-50m.json)
    const { coastGeometry, bordersGeometry } = buildPoliticalBordersGeometry();
    const coastMat = new THREE.LineBasicMaterial({
      color: isDarkRef.current ? 0x7dd3fc : 0x1e293b,
      transparent: true,
      opacity: isDarkRef.current ? 0.72 : 0.62,
      depthWrite: false
    });
    const coastMesh = new THREE.LineSegments(coastGeometry, coastMat);
    coastMesh.renderOrder = 4;
    scene.add(coastMesh);

    const borderMat = new THREE.LineBasicMaterial({
      color: isDarkRef.current ? 0x38bdf8 : 0x475569,
      transparent: true,
      opacity: isDarkRef.current ? 0.34 : 0.38,
      depthWrite: false
    });
    const borderMesh = new THREE.LineSegments(bordersGeometry, borderMat);
    borderMesh.renderOrder = 5;
    scene.add(borderMesh);

    // 6. Distinctive Tectonic Fault Lines
    const faultGeoms = buildFaultGeometries();
    const faultMats: Record<FaultType, THREE.LineBasicMaterial> = {
      subduction: new THREE.LineBasicMaterial({
        color: 0xc0607a,
        transparent: true,
        opacity: 0.38,
        depthWrite: false
      }),
      divergent: new THREE.LineBasicMaterial({
        color: 0x4aa3b5,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
      }),
      transform: new THREE.LineBasicMaterial({
        color: 0xb8925a,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    };
    (['subduction', 'divergent', 'transform'] as FaultType[]).forEach((ft) => {
      const lines = new THREE.LineSegments(faultGeoms[ft], faultMats[ft]);
      lines.renderOrder = 6;
      scene.add(lines);
    });

    // 7. Focal Zone Ring (Orizaba-Córdoba-Ixtaczoquitlán · 300 km)
    const focalRingGeom = buildGeoCircleGeometry(
      OMNIKERNEL_CONFIG.ZONA_FOCAL_LAT,
      OMNIKERNEL_CONFIG.ZONA_FOCAL_LON,
      OMNIKERNEL_CONFIG.ZONA_FOCAL_RADIO_KM
    );
    const focalRingMat = new THREE.LineBasicMaterial({
      color: 0xd9a441,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    const focalRingLines = new THREE.LineSegments(focalRingGeom, focalRingMat);
    focalRingLines.renderOrder = 7;
    scene.add(focalRingLines);

    const focalPos = latLngToVector3(
      OMNIKERNEL_CONFIG.ZONA_FOCAL_LAT,
      OMNIKERNEL_CONFIG.ZONA_FOCAL_LON,
      1.014
    );
    const focalBeaconGeom = new THREE.SphereGeometry(0.015, 14, 14);
    const focalBeaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const focalBeacon = new THREE.Mesh(focalBeaconGeom, focalBeaconMat);
    focalBeacon.position.copy(focalPos);
    focalBeacon.renderOrder = 8;
    scene.add(focalBeacon);

    const focalBeaconHitGeom = new THREE.SphereGeometry(0.045, 10, 10);
    const focalBeaconHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const focalBeaconHit = new THREE.Mesh(focalBeaconHitGeom, focalBeaconHitMat);
    focalBeaconHit.position.copy(focalPos);
    focalBeaconHit.userData = { isFocal: true };
    scene.add(focalBeaconHit);

    // 8. Selection Target Halo
    const selectionGeom = new THREE.RingGeometry(0.036, 0.046, 32);
    const selectionMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });
    const selectionRing = new THREE.Mesh(selectionGeom, selectionMat);
    selectionRing.visible = false;
    selectionRing.renderOrder = 11;
    scene.add(selectionRing);

    // 9. Dynamic groups for seismic markers, blue LED prospective quadrants & user location
    const markersGroup = new THREE.Group();
    scene.add(markersGroup);
    const prospectiveGroup = new THREE.Group();
    scene.add(prospectiveGroup);
    const fragilityGroup = new THREE.Group();
    scene.add(fragilityGroup);
    const ventanasGroup = new THREE.Group();
    scene.add(ventanasGroup);
    const userGroup = new THREE.Group();
    scene.add(userGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneObjsRef.current = {
      renderer,
      scene,
      camera,
      controls,
      glassMat,
      innerShellMat,
      fresnelMat,
      coastMat,
      borderMat,
      graticuleMat,
      markersGroup,
      prospectiveGroup,
      fragilityGroup,
      ventanasGroup,
      userGroup,
      selectionRing,
      focalBeaconHit,
      markerRecords: [],
      prospectiveRecords: [],
      flyTarget,
      zoomTargetDist
    };

    // Raycasting for hover & click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const getVisibleHit = (clientX: number, clientY: number) => {
      const s = sceneObjsRef.current;
      if (!s) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const targets: THREE.Object3D[] = [
        ...s.prospectiveRecords.map((m) => m.hitMesh),
        ...s.markerRecords.map((m) => m.hitMesh),
        s.focalBeaconHit
      ];
      const intersects = raycaster.intersectObjects(targets, false);
      if (intersects.length === 0) return null;

      _tmpCamDir.copy(camera.position).normalize();
      for (const hit of intersects) {
        const objPos = hit.object.position;
        _tmpNormal.copy(objPos).normalize();
        // Ignore far-side hits on translucent globe
        if (_tmpNormal.dot(_tmpCamDir) > -0.05) {
          return hit.object;
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return; // Was dragging globe, not clicking
      const hitObj = getVisibleHit(e.clientX, e.clientY);
      if (!hitObj) return;
      if (hitObj.userData?.isFocal) {
        onSelectFocalRef.current();
        return;
      }
      const quadrant = hitObj.userData?.quadrant as ProspectiveQuadrantMarker | undefined;
      if (quadrant) {
        onSelectQuadrantRef.current?.(quadrant);
        return;
      }
      const zone = hitObj.userData?.zone as Region | undefined;
      if (zone) {
        onSelectZoneRef.current(zone);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      const hitObj = getVisibleHit(e.clientX, e.clientY);
      if (hitObj?.userData?.isFocal) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredInfo({ isFocal: true, x: e.clientX, y: e.clientY });
      } else if (hitObj?.userData?.quadrant) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredInfo({
          quadrant: hitObj.userData.quadrant as ProspectiveQuadrantMarker,
          x: e.clientX,
          y: e.clientY
        });
      } else if (hitObj?.userData?.zone) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredInfo({
          zone: hitObj.userData.zone as Region,
          inWindow: Boolean(hitObj.userData.inWindow),
          x: e.clientX,
          y: e.clientY
        });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredInfo((prev) => (prev ? null : prev));
      }
    };

    const onPointerLeave = () => {
      setHoveredInfo(null);
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation loop (software-WebGL paced via fenceSync)
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const s = sceneObjsRef.current;

      if (s) {
        s.controls.autoRotate = autoRotateRef.current && !s.flyTarget.active;

        // Smooth camera fly-to
        if (s.flyTarget.active) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, s.flyTarget.pos.x, 5.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, s.flyTarget.pos.y, 5.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, s.flyTarget.pos.z, 5.5, delta);
          // Re-project onto spherical arc during flight so camera doesn't clip inside globe
          const targetLen = s.flyTarget.pos.length();
          const curLen = camera.position.length();
          const dampedLen = THREE.MathUtils.damp(curLen, targetLen, 5.5, delta);
          camera.position.normalize().multiplyScalar(dampedLen);

          if (camera.position.distanceTo(s.flyTarget.pos) < 0.015) {
            camera.position.copy(s.flyTarget.pos);
            s.flyTarget.active = false;
          }
        }

        // Smooth zoom button step
        if (s.zoomTargetDist.dist !== null) {
          const curDist = camera.position.length();
          const nextDist = THREE.MathUtils.damp(curDist, s.zoomTargetDist.dist, 7.5, delta);
          camera.position.normalize().multiplyScalar(nextDist);
          if (Math.abs(nextDist - s.zoomTargetDist.dist) < 0.008) {
            s.zoomTargetDist.dist = null;
          }
        }

        s.controls.update();

        // Marcadores prospectivos y sísmicos sin animación pulsante focalizadora
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);

      innerShellGeom.dispose();
      innerShellMat.dispose();
      glassGeom.dispose();
      glassMat.dispose();
      fresnelGeom.dispose();
      fresnelMat.dispose();
      graticuleGeom.dispose();
      graticuleMat.dispose();
      coastGeometry.dispose();
      coastMat.dispose();
      bordersGeometry.dispose();
      borderMat.dispose();
      Object.values(faultGeoms).forEach((g) => g.dispose());
      Object.values(faultMats).forEach((m) => m.dispose());
      focalRingGeom.dispose();
      focalRingMat.dispose();
      focalBeaconGeom.dispose();
      focalBeaconMat.dispose();
      focalBeaconHitGeom.dispose();
      focalBeaconHitMat.dispose();
      selectionGeom.dispose();
      selectionMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneObjsRef.current = null;
    };
  }, []);

  // --- Tema Claro / Oscuro del Globo ---
  useEffect(() => {
    const s = sceneObjsRef.current;
    if (!s) return;

    s.innerShellMat.color.setHex(isDark ? 0x0b1628 : 0xdbeafe);
    s.innerShellMat.opacity = isDark ? 0.42 : 0.34;
    s.glassMat.color.setHex(isDark ? 0x0f2744 : 0xe0f2fe);
    s.fresnelMat.uniforms.uColor.value.setHex(isDark ? 0x38bdf8 : 0x0284c7);
    s.fresnelMat.uniforms.uOpacity.value = isDark ? 0.42 : 0.24;
    s.coastMat.color.setHex(isDark ? 0x7dd3fc : 0x1e293b);
    s.coastMat.opacity = isDark ? 0.72 : 0.62;
    s.borderMat.color.setHex(isDark ? 0x38bdf8 : 0x475569);
    s.borderMat.opacity = isDark ? 0.34 : 0.38;
    s.graticuleMat.color.setHex(isDark ? 0x38bdf8 : 0x64748b);
    s.graticuleMat.opacity = isDark ? 0.10 : 0.12;
  }, [isDark]);

  // --- Actualización de Marcadores Sísmicos (intensidad reducida en registros pasados >24h) ---
  useEffect(() => {
    const s = sceneObjsRef.current;
    if (!s) return;

    s.markersGroup.children.forEach((child) => {
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material)?.dispose();
    });
    s.markersGroup.clear();
    s.markerRecords = [];

    const nowMs = Date.now();

    zones.forEach((zone) => {
      if (
        zone.lat === undefined ||
        zone.lng === undefined ||
        Number.isNaN(zone.lat) ||
        Number.isNaN(zone.lng)
      ) {
        return;
      }

      const latestIso = zone.latest_timestamp_utc || zone.historial?.[0]?.timestamp;
      let inWindow = true;
      if (latestIso) {
        const tsMs = new Date(latestIso).getTime();
        if (!Number.isNaN(tsMs)) {
          inWindow = (nowMs - tsMs) / 3600000 <= activeWindowHours;
        }
      }

      // Registros USGS = eventos ya ocurridos: tono neutro, sin semáforo ni pulso.
      // La opacidad decae con la antigüedad; el tamaño sigue la magnitud.
      const colorHex = isDarkRef.current ? 0xb4c0d0 : 0x55657a;

      const baseRadius = THREE.MathUtils.clamp(
        0.010 + Math.max(0, zone.mag_max - 1.5) * 0.0044,
        0.010,
        0.038
      );
      const coreRadius = inWindow ? baseRadius : baseRadius * 0.72;
      const coreOpacity = inWindow ? 0.75 : 0.3;

      const pos = latLngToVector3(zone.lat, zone.lng, inWindow ? 1.016 : 1.013);
      const normal = pos.clone().normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

      const coreGeom = new THREE.SphereGeometry(coreRadius, 12, 12);
      const coreMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: coreOpacity,
        depthWrite: false
      });
      const coreMesh = new THREE.Mesh(coreGeom, coreMat);
      coreMesh.position.copy(pos);
      coreMesh.renderOrder = inWindow ? 9 : 7;

      s.markersGroup.add(coreMesh);

      const hitGeom = new THREE.SphereGeometry(Math.max(0.028, coreRadius * 1.8), 10, 10);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeom, hitMat);
      hitMesh.position.copy(pos);
      hitMesh.userData = { zone, inWindow };

      s.markersGroup.add(hitMesh);
      s.markerRecords.push({ hitMesh });
    });
  }, [zones, activeWindowHours, isDark]);

  // --- Marcadores Prospectivos en Tonos LED Azul por Cuadrante (Estáticos, Sin Pulsación) ---
  useEffect(() => {
    const s = sceneObjsRef.current;
    if (!s) return;

    s.prospectiveGroup.children.forEach((child) => {
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material)?.dispose();
    });
    s.prospectiveGroup.clear();
    s.prospectiveRecords = [];

    prospectiveQuadrants.forEach((q) => {
      if (Number.isNaN(q.lat) || Number.isNaN(q.lng)) return;

      // Tonos LED Azul diferenciados por nivel prospectivo, o distintivo cian-esmeralda si hizo match en vivo
      const ledColorHex = q.matchedLive
        ? 0x10b981 // Distintivo LED esmeralda para cálculo prospectivo confirmado en vivo
        : !q.inWindow
        ? 0x3b6ea5 // LED azul atenuado para cuadrante con último evento >24h
        : q.tier >= 4
        ? 0x00d4ff // LED azul cian eléctrico (≥ 6.0 Mw)
        : q.tier === 3
        ? 0x2563eb // LED azul cobalto intenso (umbral crítico TCDS)
        : q.tier === 2
        ? 0x38bdf8 // LED azul cielo (observación)
        : 0x60a5fa; // LED azul basal

      const ledOpacity = q.inWindow ? 0.96 : 0.45;
      const glowOpacity = q.inWindow ? 0.44 : 0.16;
      const coreRadius = q.inWindow ? (q.tier >= 3 ? 0.017 : 0.014) : 0.011;

      const pos = latLngToVector3(q.lat, q.lng, 1.022);
      const normal = pos.clone().normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

      // Núcleo geométrico LED Azul en rombo/octaedro (distinto a esferas sísmicas USGS, sin pulsación)
      const coreGeom = new THREE.OctahedronGeometry(coreRadius, 0);
      const coreMat = new THREE.MeshBasicMaterial({
        color: ledColorHex,
        transparent: true,
        opacity: ledOpacity,
        depthWrite: false
      });
      const coreMesh = new THREE.Mesh(coreGeom, coreMat);
      coreMesh.position.copy(pos);
      coreMesh.quaternion.copy(quat);
      coreMesh.renderOrder = 10;

      // Marco de cuadrante LED Azul cuadrado (4 segmentos, estático)
      const ledHaloGeom = new THREE.RingGeometry(coreRadius * 1.25, coreRadius * 1.75, 4);
      const ledHaloMat = new THREE.MeshBasicMaterial({
        color: ledColorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: glowOpacity,
        depthWrite: false
      });
      const ledHaloMesh = new THREE.Mesh(ledHaloGeom, ledHaloMat);
      ledHaloMesh.position.copy(pos);
      ledHaloMesh.quaternion.copy(quat);
      ledHaloMesh.renderOrder = 9;

      const hitGeom = new THREE.SphereGeometry(Math.max(0.034, coreRadius * 2.2), 10, 10);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeom, hitMat);
      hitMesh.position.copy(pos);
      hitMesh.userData = { quadrant: q };

      s.prospectiveGroup.add(coreMesh, ledHaloMesh, hitMesh);
      s.prospectiveRecords.push({ hitMesh });
    });
  }, [prospectiveQuadrants]);

  // --- Campo de Fragilidad: iluminación del área (radio RADIO_KM) por celda, sin alarma ---
  useEffect(() => {
    const s = sceneObjsRef.current;
    if (!s) return;
    s.fragilityGroup.children.forEach((child) => {
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material)?.dispose();
    });
    s.fragilityGroup.clear();

    fragilityCells.forEach((c) => {
      if (!Number.isFinite(c.lat) || !Number.isFinite(c.lng)) return;
      const fillOpacity =
        c.state === 'irreversible' ? 0.42 : c.state === 'acumulando' ? 0.1 + 0.22 * c.vft : 0.06;
      const fillColor = c.state === 'irreversible' ? 0x3d6bff : 0x5b8cff;
      const capMat = new THREE.MeshBasicMaterial({
        color: fillColor,
        transparent: true,
        opacity: fillOpacity,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const cap = new THREE.Mesh(buildGeoCapGeometry(c.lat, c.lng, FRAGILIDAD_CONFIG.RADIO_KM), capMat);
      cap.renderOrder = 6;
      const ringMat = new THREE.LineBasicMaterial({
        color: c.state === 'irreversible' ? 0x9db5ff : 0x7fa4ff,
        transparent: true,
        opacity: c.state === 'disipando' ? 0.25 : c.state === 'irreversible' ? 0.9 : 0.55,
        depthWrite: false
      });
      const ring = new THREE.LineSegments(
        buildGeoCircleGeometry(c.lat, c.lng, FRAGILIDAD_CONFIG.RADIO_KM, 1.012),
        ringMat
      );
      ring.renderOrder = 6;
      s.fragilityGroup.add(cap, ring);
    });
  }, [fragilityCells]);

  // --- Ventanas de fragilidad tectónica: borde de la celda (sin relleno, sin pulso) ---
  useEffect(() => {
    const s = sceneObjsRef.current;
    if (!s) return;
    s.ventanasGroup.children.forEach((child) => {
      const m = child as THREE.LineSegments;
      m.geometry?.dispose();
      (m.material as THREE.Material)?.dispose();
    });
    s.ventanasGroup.clear();
    const PASOS = 20;
    ventanas.forEach((v) => {
      const pts: THREE.Vector3[] = [];
      const borde: [number, number][] = [];
      for (let i = 0; i <= PASOS; i++) borde.push([v.latMin, v.lonMin + ((v.lonMax - v.lonMin) * i) / PASOS]);
      for (let i = 1; i <= PASOS; i++) borde.push([v.latMin + ((v.latMax - v.latMin) * i) / PASOS, v.lonMax]);
      for (let i = 1; i <= PASOS; i++) borde.push([v.latMax, v.lonMax - ((v.lonMax - v.lonMin) * i) / PASOS]);
      for (let i = 1; i <= PASOS; i++) borde.push([v.latMax - ((v.latMax - v.latMin) * i) / PASOS, v.lonMin]);
      for (let i = 0; i < borde.length - 1; i++) {
        pts.push(latLngToVector3(borde[i][0], borde[i][1], 1.013), latLngToVector3(borde[i + 1][0], borde[i + 1][1], 1.013));
      }
      const est = {
        abierta: { color: 0x5b8cff, borde: 1.0, relleno: 0.3, orden: 9 },
        freno: { color: 0x9fb0c8, borde: 0.55, relleno: 0.08, orden: 8 },
        vp: { color: 0x2bb3a3, borde: 0.4, relleno: 0.05, orden: 7 }
      }[v.estado];
      const geom = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: est.color, transparent: true, opacity: est.borde, depthWrite: false });
      const line = new THREE.LineSegments(geom, mat);
      line.renderOrder = est.orden;
      s.ventanasGroup.add(line);
      // relleno de la celda: malla sobre la esfera, sin centroide
      const N = 10;
      const verts: number[] = [];
      const P = (a: number, b: number) =>
        latLngToVector3(v.latMin + ((v.latMax - v.latMin) * a) / N, v.lonMin + ((v.lonMax - v.lonMin) * b) / N, 1.0125);
      for (let a = 0; a < N; a++) {
        for (let b = 0; b < N; b++) {
          const p00 = P(a, b), p01 = P(a, b + 1), p10 = P(a + 1, b), p11 = P(a + 1, b + 1);
          verts.push(p00.x, p00.y, p00.z, p10.x, p10.y, p10.z, p11.x, p11.y, p11.z);
          verts.push(p00.x, p00.y, p00.z, p11.x, p11.y, p11.z, p01.x, p01.y, p01.z);
        }
      }
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      const fm = new THREE.MeshBasicMaterial({
        color: est.color,
        transparent: true,
        opacity: est.relleno,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const fill = new THREE.Mesh(fg, fm);
      fill.renderOrder = est.orden - 1;
      s.ventanasGroup.add(fill);
    });
  }, [ventanas]);

  // --- Halo de Zona Seleccionada ---
  useEffect(() => {
    const s = sceneObjsRef.current;
    if (!s) return;

    if (
      selectedZone &&
      selectedZone.lat !== undefined &&
      selectedZone.lng !== undefined &&
      !Number.isNaN(selectedZone.lat) &&
      !Number.isNaN(selectedZone.lng)
    ) {
      const pos = latLngToVector3(selectedZone.lat, selectedZone.lng, 1.020);
      const normal = pos.clone().normalize();
      s.selectionRing.position.copy(pos);
      s.selectionRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      s.selectionRing.visible = true;
    } else {
      s.selectionRing.visible = false;
    }
  }, [selectedZone]);

  // --- Marcador de Ubicación del Usuario ---
  useEffect(() => {
    const s = sceneObjsRef.current;
    if (!s) return;

    s.userGroup.children.forEach((child) => {
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material)?.dispose();
    });
    s.userGroup.clear();

    if (userLoc) {
      const pos = latLngToVector3(userLoc[0], userLoc[1], 1.018);
      const normal = pos.clone().normalize();
      const pinGeom = new THREE.SphereGeometry(0.016, 14, 14);
      const pinMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
      const pinMesh = new THREE.Mesh(pinGeom, pinMat);
      pinMesh.position.copy(pos);
      pinMesh.renderOrder = 12;

      const haloGeom = new THREE.RingGeometry(0.022, 0.032, 24);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
        depthWrite: false
      });
      const haloMesh = new THREE.Mesh(haloGeom, haloMat);
      haloMesh.position.copy(pos);
      haloMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      haloMesh.renderOrder = 11;

      s.userGroup.add(pinMesh, haloMesh);
    }
  }, [userLoc]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Fondo radial sutil para resaltar el globo traslúcido */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 50% 48%, #0f1d33 0%, #070b12 68%, #04060a 100%)'
            : 'radial-gradient(circle at 50% 48%, #f8fbff 0%, #e6eef7 68%, #d8e3ef 100%)'
        }}
      />

      {/* Contenedor dedicado del Canvas WebGL (sin hijos React) */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full z-0" />

      {/* Leyenda mínima no invasiva (LED Prospectivo + Fallas Tectónicas + División Política) */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[900] hidden md:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[var(--panel)]/95 border border-[var(--border)] shadow-sm text-[10px] font-medium text-[var(--text-dim)]">
        <span className="flex items-center gap-1.5 whitespace-nowrap text-blue-500 font-semibold">
          <span className="w-2 h-2 rotate-45 bg-sky-400 shadow-[0_0_6px_#38bdf8] inline-block" /> Cálculo Prospectivo (LED)
        </span>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-3 h-0.5 bg-rose-500 inline-block rounded-full" /> Subducción
        </span>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-3 h-0.5 bg-cyan-500 inline-block rounded-full" /> Dorsal
        </span>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-3 h-0.5 bg-amber-500 inline-block rounded-full" /> Transformante
        </span>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-3 h-[1px] bg-[var(--text-dim)] inline-block" /> División Política
        </span>
      </div>

      {/* Tooltip flotante al pasar el cursor sobre marcadores 3D */}
      {hoveredInfo && (
        <div
          className="fixed z-[1500] pointer-events-none bg-[var(--panel)] border border-[var(--border)] rounded-lg shadow-xl px-3 py-2 text-xs min-w-[185px]"
          style={{
            left: Math.min(window.innerWidth - 220, hoveredInfo.x + 14),
            top: Math.max(60, hoveredInfo.y - 16)
          }}
        >
          {hoveredInfo.isFocal ? (
            <div>
              <div className="font-bold text-[var(--text-main)]">
                Zona Focal TCDS · Orizaba-Córdoba
              </div>
              <div className="font-mono text-[10px] text-[var(--text-dim)] mt-0.5">
                18.85°N, -97.10°W · Radio {OMNIKERNEL_CONFIG.ZONA_FOCAL_RADIO_KM} km
              </div>
              <div className="font-mono text-[10px] text-amber-500 font-semibold mt-1">
                {focalCount} detecciones en radio
              </div>
            </div>
          ) : hoveredInfo.quadrant ? (
            <div className="min-w-[230px]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rotate-45 shrink-0 ${
                      hoveredInfo.quadrant.matchedLive
                        ? 'bg-emerald-400 shadow-[0_0_6px_#10b981]'
                        : 'bg-sky-400 shadow-[0_0_6px_#38bdf8]'
                    }`}
                  />
                  <span className="font-bold text-blue-500 text-[10px] uppercase tracking-wide">
                    Cálculo Prospectivo · {hoveredInfo.quadrant.quadrantLabel}
                  </span>
                </div>
                {hoveredInfo.quadrant.matchedLive && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-500 font-bold text-[9px] uppercase">
                    ✓ Match En Vivo
                  </span>
                )}
              </div>
              <div className="font-bold text-[var(--text-main)] leading-snug">
                {hoveredInfo.quadrant.nombre}
              </div>
              <div className="font-mono text-[10px] text-sky-500 mt-0.5">
                {hoveredInfo.quadrant.riskLevel}
              </div>
              <div
                className={`mt-1.5 p-2 rounded-md border ${
                  hoveredInfo.quadrant.matchedLive
                    ? 'bg-emerald-500/10 border-emerald-500/35'
                    : 'bg-blue-500/10 border-blue-500/30'
                }`}
              >
                <div className="text-[9px] uppercase tracking-wide text-blue-500 font-semibold">
                  {hoveredInfo.quadrant.matchedLive
                    ? 'Proyección cumplida (confirmada)'
                    : hoveredInfo.quadrant.isRecalculatedCycle
                    ? 'Fecha probable (Próx. ciclo)'
                    : 'Fecha probable estimada'}
                </div>
                <div
                  className={`font-mono text-xs font-bold text-[var(--text-main)] ${
                    hoveredInfo.quadrant.matchedLive ? 'line-through opacity-70' : ''
                  }`}
                >
                  {hoveredInfo.quadrant.matchedLive?.priorFechaProbable || hoveredInfo.quadrant.fechaProbable}
                </div>
                {hoveredInfo.quadrant.matchedLive ? (
                  <div className="font-mono text-[10px] text-emerald-500 font-semibold mt-0.5">
                    En vivo: {hoveredInfo.quadrant.matchedLive.liveMag.toFixed(1)} Mw ·{' '}
                    {new Date(hoveredInfo.quadrant.matchedLive.liveTimestampIso).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                ) : (
                  <div className="font-mono text-[10px] text-[var(--text-dim)]">
                    Rango: {hoveredInfo.quadrant.rangoFechas} · {hoveredInfo.quadrant.horizonLabel}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] font-mono border-t border-[var(--border)] pt-1.5 mt-1.5">
                <span className="text-[var(--text-dim)]">M_proy: <strong className="text-blue-500">{hoveredInfo.quadrant.magProyectada}</strong></span>
                <span className="text-[var(--text-dim)]">VFT: <strong className="text-[var(--text-main)]">{Math.round(hoveredInfo.quadrant.vftLocal * 100)}%</strong></span>
                <span className="text-[var(--text-dim)]">Ψ: <strong className="text-[var(--text-main)]">{hoveredInfo.quadrant.psi !== undefined ? hoveredInfo.quadrant.psi.toFixed(2) : '—'}</strong></span>
                <span className="text-[var(--text-dim)]">b_loc: <strong className="text-[var(--text-main)]">{hoveredInfo.quadrant.bLocal.toFixed(2)}</strong></span>
              </div>
              {!hoveredInfo.quadrant.inWindow && (
                <div className="mt-1 text-[10px] font-mono text-[var(--text-dim)]">
                  Ancla USGS pasada (&gt;24h)
                </div>
              )}
            </div>
          ) : hoveredInfo.zone ? (
            <div className={hoveredInfo.inWindow === false ? 'opacity-75' : ''}>
              <div className="font-bold text-[var(--text-main)] mb-1">
                {hoveredInfo.zone.nombre}
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                <span
                  className={`font-semibold ${
                    hoveredInfo.inWindow === false
                      ? 'text-[var(--text-dim)]'
                      : hoveredInfo.zone.estado === 'Crítico'
                      ? 'text-[var(--accent-red)]'
                      : hoveredInfo.zone.estado === 'En Observación'
                      ? 'text-[var(--accent-yellow)]'
                      : 'text-[var(--accent-green)]'
                  }`}
                >
                  {hoveredInfo.zone.estado}
                  {hoveredInfo.inWindow === false ? ' (Pasado >24h)' : ''}
                </span>
                {hoveredInfo.zone.tcds_state && (
                  <span className="font-mono text-[10px] text-[var(--text-dim)]">
                    {hoveredInfo.zone.tcds_state}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] font-mono border-t border-[var(--border)] pt-1.5">
                <span className="text-[var(--text-dim)]">Mag: <strong className="text-[var(--text-main)]">{hoveredInfo.zone.mag_max.toFixed(1)} Mw</strong></span>
                <span className="text-[var(--text-dim)]">Prof: <strong className="text-blue-500">{hoveredInfo.zone.profundidad_media_km} km</strong></span>
                <span className="text-[var(--text-dim)]">TCDS: <strong className="text-[var(--text-main)]">{hoveredInfo.zone.score_tcds.toFixed(1)}/10</strong></span>
                <span className="text-[var(--text-dim)]">Ψ: <strong className="text-[var(--text-main)]">{hoveredInfo.zone.psi !== undefined ? hoveredInfo.zone.psi.toFixed(2) : '—'}</strong></span>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
});
