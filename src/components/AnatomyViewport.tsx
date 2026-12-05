import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { AnatomySpecimen, CameraPreset, ViewMode } from '../types/anatomy';
import { buildAnatomySpecimen, type BuiltSpecimen } from '../three/anatomyBuilder';
import { createProceduralTextureBank, type ProceduralTextureBank } from '../three/tissueMaterials';
import {
  createContactShadowTexture,
  createPedestalGridTexture,
  detectSoftwareWebGL,
} from '../three/studioEnvironment';

interface AnatomyViewportProps {
  specimen: AnatomySpecimen;
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
  explodeAmount: number;
  viewMode: ViewMode;
  autoRotate: boolean;
  vitalMotion: boolean;
  cameraPresetRequest: { preset: CameraPreset; nonce: number } | null;
  onRegisterSnapshot: (fn: () => string | null) => void;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _scratchTargetPos = new THREE.Vector3();
const _scratchCamPos = new THREE.Vector3();
const _scratchLookAt = new THREE.Vector3(0, 1.4, 0);
const _scratchEmissive = new THREE.Color();
const _highlightColor = new THREE.Color('#0284c7');
const _hoverColor = new THREE.Color('#38bdf8');
const _zeroColor = new THREE.Color('#000000');

function getPresetCameraPosition(preset: CameraPreset, dist: number, out: THREE.Vector3): THREE.Vector3 {
  const centerY = 1.45;
  switch (preset) {
    case 'anterior':
      return out.set(0, centerY, dist);
    case 'lateral':
      return out.set(dist, centerY, 0);
    case 'superior':
      return out.set(0, centerY + dist * 0.96, 0.35);
    case 'isometric':
    default:
      return out.set(dist * 0.65, centerY + dist * 0.32, dist * 0.78);
  }
}

export default function AnatomyViewport({
  specimen,
  selectedPartId,
  onSelectPart,
  explodeAmount,
  viewMode,
  autoRotate,
  vitalMotion,
  cameraPresetRequest,
  onRegisterSnapshot,
}: AnatomyViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mutable refs so React UI updates never tear down the WebGL renderer
  const propsRef = useRef({
    selectedPartId,
    explodeAmount,
    autoRotate,
    vitalMotion,
    onSelectPart,
  });
  propsRef.current = {
    selectedPartId,
    explodeAmount,
    autoRotate,
    vitalMotion,
    onSelectPart,
  };

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    textures: ProceduralTextureBank;
    isSoftwareGl: boolean;
    built: BuiltSpecimen | null;
    currentExplode: number;
    hoveredPartId: string | null;
    camTransitionActive: boolean;
    camTargetPos: THREE.Vector3;
    camTargetLook: THREE.Vector3;
    requestRender: () => void;
    syncBuild: (spec: AnatomySpecimen, mode: ViewMode, resetCam: boolean) => void;
  } | null>(null);

  // Initialize Three.js WebGL stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color('#0b0f15');
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0x0b0f15, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    getPresetCameraPosition('isometric', specimen.defaultCameraDistance || 5.2, camera.position);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.2;
    controls.maxDistance = 12.0;
    controls.maxPolarAngle = Math.PI * 0.86;
    controls.target.set(0, 1.45, 0);
    controls.update();

    // Three-point warm/cool studio lighting rig
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.35);
    keyLight.position.set(4.5, 6.8, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 20.0;
    keyLight.shadow.camera.left = -3.8;
    keyLight.shadow.camera.right = 3.8;
    keyLight.shadow.camera.top = 3.8;
    keyLight.shadow.camera.bottom = -3.8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiFill = new THREE.HemisphereLight(0xc2dcf5, 0x161d26, 0.95);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight(0x7cc4fa, 1.4);
    rimLight.position.set(-4.5, 4.2, -5.0);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxLeft = new THREE.RectAreaLight(0xfff7ed, 2.4, 3.2, 4.0);
      softboxLeft.position.set(-4.2, 3.0, 2.6);
      softboxLeft.lookAt(0, 1.4, 0);
      scene.add(softboxLeft);

      const softboxRight = new THREE.RectAreaLight(0xdbeafe, 1.8, 3.2, 4.0);
      softboxRight.position.set(4.4, 2.6, -1.8);
      softboxRight.lookAt(0, 1.4, 0);
      scene.add(softboxRight);
    }

    // Studio imaging plinth & soft radial contact shadow
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextureBank(maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    const reticleTex = createPedestalGridTexture(maxAnisotropy);

    const floorGeo = new THREE.CircleGeometry(14, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0f151e,
      roughness: 0.88,
      metalness: 0.08,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactGeo = new THREE.PlaneGeometry(3.8, 3.8);
    const contactMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.015;
    scene.add(contactPlane);

    const reticleGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const reticleMat = new THREE.MeshBasicMaterial({
      map: reticleTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const reticlePlane = new THREE.Mesh(reticleGeo, reticleMat);
    reticlePlane.rotation.x = -Math.PI / 2;
    reticlePlane.position.y = 0.02;
    scene.add(reticlePlane);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let vitalElapsed = 0;

    const localState = {
      scene,
      camera,
      renderer,
      controls,
      textures,
      isSoftwareGl,
      built: null as BuiltSpecimen | null,
      currentExplode: 0,
      hoveredPartId: null as string | null,
      camTransitionActive: false,
      camTargetPos: camera.position.clone(),
      camTargetLook: new THREE.Vector3(0, 1.45, 0),
      requestRender: () => {},
      syncBuild: (_spec: AnatomySpecimen, _mode: ViewMode, _resetCam: boolean) => {},
    };
    sceneRefs.current = localState;

    const syncBuild = (spec: AnatomySpecimen, mode: ViewMode, resetCam: boolean) => {
      if (localState.built) {
        scene.remove(localState.built.rootGroup);
        localState.built.dispose();
        localState.built = null;
      }
      const built = buildAnatomySpecimen(spec, textures, isSoftwareGl, mode);
      scene.add(built.rootGroup);
      localState.built = built;
      localState.hoveredPartId = null;

      if (resetCam) {
        getPresetCameraPosition('isometric', spec.defaultCameraDistance || 5.2, localState.camTargetPos);
        localState.camTargetLook.set(0, 1.45, 0);
        localState.camTransitionActive = true;
      }
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    };
    localState.syncBuild = syncBuild;

    // Initial specimen build
    syncBuild(specimen, viewMode, false);

    // Register snapshot export handler
    onRegisterSnapshot(() => {
      if (disposed) return null;
      renderer.render(scene, camera);
      return canvas.toDataURL('image/png');
    });

    // Cancel camera preset transitions immediately when user interacts
    const onControlsStart = () => {
      localState.camTransitionActive = false;
    };
    controls.addEventListener('start', onControlsStart);

    // Raycasting for sub-part hover & click selection
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let lastHoverCheck = 0;
    let downX = 0;
    let downY = 0;

    const updateNdc = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickPartId = (): string | null => {
      if (!localState.built) return null;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(localState.built.rootGroup, true);
      for (const hit of hits) {
        const partId = hit.object?.userData?.partId as string | undefined;
        if (partId) return partId;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;
      updateNdc(e);
      const hitId = pickPartId();
      localState.hoveredPartId = hitId;
      canvas.style.cursor = hitId ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      updateNdc(e);
      const hitId = pickPartId();
      propsRef.current.onSelectPart(hitId);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    // Software WebGL afterDraw sync pacing
    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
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

    function updateSceneState(dt: number) {
      const { selectedPartId: selId, explodeAmount: targetExplode, autoRotate: autoRot, vitalMotion: vital } =
        propsRef.current;

      controls.autoRotate = !isSoftwareGl && autoRot;
      controls.autoRotateSpeed = 1.15;

      // Damped camera preset transition
      if (localState.camTransitionActive) {
        const camAlpha = 1 - Math.exp(-6.5 * dt);
        camera.position.lerp(localState.camTargetPos, camAlpha);
        controls.target.lerp(localState.camTargetLook, camAlpha);
        if (
          camera.position.distanceTo(localState.camTargetPos) < 0.015 &&
          controls.target.distanceTo(localState.camTargetLook) < 0.015
        ) {
          camera.position.copy(localState.camTargetPos);
          controls.target.copy(localState.camTargetLook);
          localState.camTransitionActive = false;
        }
      }

      controls.update();

      // Damped exploded view + vital physiological motion
      const expAlpha = 1 - Math.exp(-8.0 * dt);
      localState.currentExplode += (targetExplode - localState.currentExplode) * expAlpha;

      if (vital) {
        vitalElapsed += dt;
      }

      const built = localState.built;
      if (built) {
        const lubDub =
          Math.pow(Math.max(0, Math.sin(vitalElapsed * 4.4)), 6) * 0.065 +
          Math.pow(Math.max(0, Math.sin(vitalElapsed * 4.4 - 0.85)), 6) * 0.04;
        const breatheWave = Math.sin(vitalElapsed * 1.45) * 0.045;
        const vesselWave = Math.sin(vitalElapsed * 4.4 - 0.5) * 0.03;
        const peristalsisWave = Math.sin(vitalElapsed * 2.1) * 0.025;

        for (const p of built.parts) {
          // Exploded offset
          _scratchTargetPos
            .copy(p.basePosition)
            .addScaledVector(p.explodeVector, localState.currentExplode);
          p.object.position.copy(_scratchTargetPos);

          // Physiological vital motion
          let scaleMult = 1;
          if (vital && p.spec.animationMode) {
            switch (p.spec.animationMode) {
              case 'heartbeat':
                scaleMult = 1 + lubDub;
                break;
              case 'breathe':
                scaleMult = 1 + breatheWave;
                break;
              case 'vascular_pulse':
                scaleMult = 1 + vesselWave;
                break;
              case 'peristalsis':
                scaleMult = 1 + peristalsisWave;
                break;
              default:
                break;
            }
          }
          p.object.scale.copy(p.baseScale).multiplyScalar(scaleMult);

          // Selection & hover emissive feedback
          const isSelected = selId === p.id;
          const isHovered = localState.hoveredPartId === p.id;
          for (const mat of p.materials) {
            if (isSelected) {
              _scratchEmissive.copy(_highlightColor).multiplyScalar(0.55);
            } else if (isHovered) {
              _scratchEmissive.copy(_hoverColor).multiplyScalar(0.28);
            } else if (vital && p.spec.animationMode === 'neural_shimmer') {
              const pulse = 0.08 + 0.07 * Math.sin(vitalElapsed * 3.2);
              _scratchEmissive.set('#38bdf8').multiplyScalar(pulse);
            } else {
              _scratchEmissive.copy(_zeroColor);
            }
            mat.emissive.copy(_scratchEmissive);
          }
        }
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      updateSceneState(dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      updateSceneState(0.016);
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlsStart);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      if (localState.built) {
        scene.remove(localState.built.rootGroup);
        localState.built.dispose();
      }
      textures.dispose();
      shadowTex.dispose();
      reticleTex.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      reticleGeo.dispose();
      reticleMat.dispose();
      controls.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  // Rebuild specimen geometry/materials when specimen or viewMode changes
  const prevSpecimenIdRef = useRef<string>(specimen.id);
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const isNewSpecimen = prevSpecimenIdRef.current !== specimen.id;
    prevSpecimenIdRef.current = specimen.id;
    refs.syncBuild(specimen, viewMode, isNewSpecimen);
  }, [specimen, viewMode]);

  // Trigger camera preset transition when requested
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !cameraPresetRequest) return;
    const dist = specimen.defaultCameraDistance || 5.2;
    getPresetCameraPosition(cameraPresetRequest.preset, dist, _scratchCamPos);
    refs.camTargetPos.copy(_scratchCamPos);
    refs.camTargetLook.copy(_scratchLookAt);
    refs.camTransitionActive = true;
  }, [cameraPresetRequest, specimen.defaultCameraDistance]);

  return (
    <div className="relative w-full h-full bg-[#0b0f15]">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0f15] text-slate-200 z-30">
          <div className="max-w-sm text-center px-6 py-5 rounded-xl border border-white/10 bg-[#111722]">
            <p className="text-base font-semibold">3D Graphics Context Suspended</p>
            <p className="text-sm text-slate-400 mt-1.5">
              Your browser temporarily reclaimed WebGL resources. Reload or wait a moment for restoration.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
