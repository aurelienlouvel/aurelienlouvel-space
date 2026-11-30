"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  DoubleSide,
  ShaderMaterial,
  Vector2,
  type Mesh,
} from "three";
import {
  CARD_TILT_GLSL,
  CORNER_SMOOTHING,
  GLSL_SQUIRCLE,
  clampRadius,
} from "./rounded-frame";
import type {
  PlayDebugRef,
  PlayRuntimeRef,
  SelectOverlayParams,
  WaveDirection,
} from "./PlayCanvas";
import type { LayoutTile } from "./layout-types";
import { pointRestRotation } from "./rest-rotation";

const OVERLAY_Z = 0.5;

export function getDirectionCode(dir: WaveDirection): number {
  switch (dir) {
    case "top-to-bottom":
      return 1;
    case "left-to-right":
      return 2;
    case "right-to-left":
      return 3;
    case "bl-to-tr":
      return 4;
    case "tl-to-br":
      return 5;
    case "bottom-to-top":
    default:
      return 0;
  }
}

const PROGRESS_VERTEX_SHADER = /* glsl */ `
${CARD_TILT_GLSL}

varying vec2 vUv;

void main() {
  vUv = uv;
  // Même bascule locale que le média (cf. rounded-frame.ts) : l'overlay doit
  // rester collé dessus comme une seule carte physique, pas un calque qui
  // reste à plat pendant que la photo bascule sous lui.
  vec3 tilted = applyCardTilt(position, uCardTilt);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(tilted, 1.0);
}
`;

const PROGRESS_FRAGMENT_SHADER = /* glsl */ `
uniform vec2 uSize;
uniform float uRadius;
uniform float uProgress;
uniform float uExitProgress;
uniform float uTime;
uniform float uCrestSoftness;
uniform float uWaveAmplitude;
uniform float uWaveFrequency;
uniform float uWaveSpeed;
uniform float uIridescence;
uniform float uBaseOpacity;
uniform float uGlowIntensity;
uniform int uDirection;

varying vec2 vUv;

// Distance signée à un rectangle aux coins arrondis (lissés, cf. rounded-frame)
${GLSL_SQUIRCLE}

// Largeur d'un pixel en espace repère pour un antialiasing net
float pixelWidth(vec2 p) {
  return length(vec2(dFdx(p.x), dFdy(p.y)));
}

// Palette irisée nacrée style sticker iOS (Lift subject / Foil Sheen)
vec3 holographicColor(float t, float irid) {
  vec3 silveryBase = vec3(0.94, 0.95, 0.97);
  vec3 spectrum = 0.5 + 0.5 * cos(6.28318 * (vec3(1.0) * t + vec3(0.00, 0.33, 0.67)));
  vec3 pastelHolo = mix(silveryBase, spectrum, 0.45);
  return mix(silveryBase, pastelHolo, clamp(irid, 0.0, 1.0));
}

void main() {
  if (uProgress <= 0.001 || uExitProgress >= 1.0) {
    discard;
  }

  vec2 framePoint = (vUv - 0.5) * uSize;
  float edge = pixelWidth(framePoint) * 0.5;
  float cornerDist = sdRoundedRect(framePoint, uSize * 0.5, uRadius);

  // Masquage strict sur les coins arrondis avec antialiasing
  float alphaCorner = 1.0 - smoothstep(-edge, edge, cornerDist);
  if (alphaCorner <= 0.001) {
    discard;
  }

  // 1. Orientation selon la direction choisie
  float coordAlong = vUv.y;
  float coordAcross = vUv.x;

  if (uDirection == 1) {
    // Top to bottom
    coordAlong = 1.0 - vUv.y;
    coordAcross = vUv.x;
  } else if (uDirection == 2) {
    // Left to right
    coordAlong = vUv.x;
    coordAcross = vUv.y;
  } else if (uDirection == 3) {
    // Right to left
    coordAlong = 1.0 - vUv.x;
    coordAcross = vUv.y;
  } else if (uDirection == 4) {
    // Bottom-Left to Top-Right
    coordAlong = (vUv.x + vUv.y) * 0.5;
    coordAcross = (vUv.x - vUv.y + 1.0) * 0.5;
  } else if (uDirection == 5) {
    // Top-Left to Bottom-Right
    coordAlong = (vUv.x + (1.0 - vUv.y)) * 0.5;
    coordAcross = (vUv.x - (1.0 - vUv.y) + 1.0) * 0.5;
  }

  // Onde de progression fluide (ondulation transversale organique)
  float wave = sin(coordAcross * uWaveFrequency * 1.5) * uWaveAmplitude
             + cos(coordAcross * (uWaveFrequency * 2.7)) * (uWaveAmplitude * 0.35);

  // L'élévation de la crête progresse doucement le long de l'axe choisi
  float margin = max(0.06, uCrestSoftness * 1.5 + uWaveAmplitude * 1.5);
  float crestPos = mix(-margin, 1.0 + margin + uCrestSoftness * 2.0, uProgress + uExitProgress * 0.4) + wave;
  float deltaCrest = crestPos - coordAlong;

  // En avant de la crête : non dessiné
  if (deltaCrest < -uCrestSoftness * 2.0) {
    discard;
  }

  // 2. Queue de la vague (évacuation / terminaison pendant le lock)
  float tailPos = mix(-margin - uCrestSoftness * 2.0, 1.0 + margin + uCrestSoftness * 2.0, uExitProgress) + wave;
  float deltaTail = coordAlong - tailPos;

  // En arrière de la queue : la vague a fini de passer
  if (deltaTail < -uCrestSoftness * 2.0) {
    discard;
  }

  // Facteur de crête
  float crestFactor = smoothstep(-uCrestSoftness, uCrestSoftness, deltaCrest);

  // Facteur de queue
  float tailFactor = smoothstep(-uCrestSoftness, uCrestSoftness, deltaTail);

  // Masque actif de la vague entre la queue et la crête
  float waveMask = crestFactor * tailFactor;
  if (waveMask <= 0.001) {
    discard;
  }

  // Lueur optique diffuse en cloche gaussienne autour de la crête
  float glowWidth = max(uCrestSoftness * 1.4, 0.01);
  float crestGlow = exp(-pow(deltaCrest / glowWidth, 2.0)) * uGlowIntensity;

  // 3. Corps du dégradé holographique nacré (iOS Sticker Sheen)
  float holoPhase = coordAlong * 2.0 + deltaCrest * 1.4 + (coordAcross - 0.5) * 0.25;
  vec3 holo = holographicColor(holoPhase, uIridescence);

  // Voile translucide s'atténuant délicatement vers la queue
  float fillAlpha = waveMask * uBaseOpacity * mix(1.15, 0.75, clamp(deltaCrest * 1.2, 0.0, 1.0));

  // Éclat nacré doux qui se fond avec la crête
  float sheen = exp(-max(0.0, deltaCrest) / max(uCrestSoftness * 0.9, 0.01)) * 0.35;

  vec3 color = mix(holo, vec3(1.0), sheen);

  // Fondu de sortie délicat à la fin du délai
  float exitFade = 1.0 - smoothstep(0.6, 1.0, uExitProgress);

  float totalAlpha = (fillAlpha + crestGlow * 0.4 * tailFactor) * alphaCorner * exitFade;

  if (totalAlpha <= 0.001) {
    discard;
  }

  gl_FragColor = vec4(color, clamp(totalAlpha, 0.0, 1.0));
}
`;

function applyOverlayFrame(
  mesh: Mesh,
  material: ShaderMaterial,
  pos: { x: number; y: number },
  w: number,
  h: number,
  radius: number,
  progress: number,
  exitProgress: number,
  time: number,
  overlay: SelectOverlayParams,
  tilt: { x: number; y: number },
  roll: number,
) {
  mesh.visible = true;
  mesh.position.set(pos.x, pos.y, OVERLAY_Z);
  mesh.scale.set(w, h, 1);
  mesh.rotation.z = roll;

  const u = material.uniforms;
  u.uSize.value.set(w, h);
  u.uRadius.value = radius;
  u.uProgress.value = progress;
  u.uExitProgress.value = exitProgress;
  u.uTime.value = time;
  u.uCrestSoftness.value = overlay.crestSoftness;
  u.uWaveAmplitude.value = overlay.waveAmplitude;
  u.uWaveFrequency.value = overlay.waveFrequency;
  u.uWaveSpeed.value = overlay.waveSpeed;
  u.uIridescence.value = overlay.iridescence;
  u.uBaseOpacity.value = overlay.baseOpacity;
  u.uGlowIntensity.value = overlay.glowIntensity;
  u.uDirection.value = getDirectionCode(overlay.direction);
  u.uCardTilt.value.set(tilt.x, tilt.y);
}

/**
 * Overlay shader de progression de sélection :
 * - Positionné à Z = 0.5 sur l'artifact en cours de sélection.
 * - Forme d'onde liquide douce (fondu organique sans ligne définie).
 * - Dégradé holographique nacré/irisé inspiré de la création de stickers sur iOS.
 * - S'élève pendant le hold de sélection, puis s'évacue vers le haut et se termine pendant la pause du délai.
 * - Paramétrable en temps réel via Tweakpane.
 */
export function SelectProgressOverlay({
  debug,
  runtime,
  tile,
}: {
  debug: PlayDebugRef;
  runtime: PlayRuntimeRef;
  tile: LayoutTile;
}) {
  const meshRef = useRef<Mesh | null>(null);
  const materialRef = useRef<ShaderMaterial | null>(null);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: PROGRESS_VERTEX_SHADER,
        fragmentShader: PROGRESS_FRAGMENT_SHADER,
        uniforms: {
          uSize: { value: new Vector2(1, 1) },
          uRadius: { value: 0 },
          uCornerSmooth: CORNER_SMOOTHING,
          uProgress: { value: 0 },
          uExitProgress: { value: 0 },
          uTime: { value: 0 },
          uCrestSoftness: { value: 0.12 },
          uWaveAmplitude: { value: 0.012 },
          uWaveFrequency: { value: 3.5 },
          uWaveSpeed: { value: 2.0 },
          uIridescence: { value: 0.45 },
          uBaseOpacity: { value: 0.28 },
          uGlowIntensity: { value: 0.45 },
          uDirection: { value: 0 },
          uCardTilt: { value: new Vector2(0, 0) },
        },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    [],
  );

  useFrame((state) => {
    const mesh = meshRef.current;
    const mat = materialRef.current;
    if (!mesh || !mat) return;

    const rc = runtime.current;
    const progress = rc.transition.selectProgress;

    if (
      progress <= 0.001 ||
      rc.transition.phase !== "playing"
    ) {
      mesh.visible = false;
      return;
    }

    // L'évacuation de la vague est une piste de la timeline : la vague se vide
    // pendant que le reste démarre, au lieu d'attendre son tour.
    const exitProgress = rc.transition.frame.overlayExit;
    if (exitProgress >= 0.999) {
      mesh.visible = false;
      return;
    }

    const selIndex = rc.transition.targetIndex >= 0 ? rc.transition.targetIndex : rc.selected;
    const point = tile.points[selIndex];
    if (!point) {
      mesh.visible = false;
      return;
    }

    // Synchronisation position et dimensions avec l'artifact sélectionné
    // (tient compte du déplacement physique et du scale d'expansion + punch)
    const scaleFactor = rc.transition.frame.tileScale;

    const w = point.width * scaleFactor;
    const h = point.height * scaleFactor;
    const radius = clampRadius(debug.current.plane.radius * scaleFactor, w, h);
    applyOverlayFrame(
      mesh,
      mat,
      { x: rc.indicatorTarget.x, y: rc.indicatorTarget.y },
      w,
      h,
      radius,
      progress,
      exitProgress,
      state.clock.getElapsedTime(),
      debug.current.overlay,
      { x: rc.transition.frame.tileTiltX, y: rc.transition.frame.tileTiltY },
      rc.transition.frame.tileRoll +
        pointRestRotation(point, selIndex, debug.current.plane.rotationRange) * rc.transition.frame.rest,
    );
  });

  return (
    // renderOrder 20 : au-dessus de la tuile qui s'ouvre (10), qui ne passe plus
    // par le depth buffer ; le deck (≥ 70) reste au-dessus de la vague.
    <mesh ref={meshRef} visible={false} renderOrder={20} raycast={() => null}>
      <planeGeometry args={[1, 1]} />
      <primitive ref={materialRef} object={material} attach="material" />
    </mesh>
  );
}
