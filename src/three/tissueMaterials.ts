import * as THREE from 'three';
import type { TissueType, ViewMode } from '../types/anatomy';

interface TissueProfile {
  color: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen?: number;
  sheenColor?: string;
  transmission?: number;
  ior?: number;
  bumpScale: number;
  textureKind: 'muscle' | 'bone' | 'neural' | 'parenchyma' | 'iris' | 'smooth';
}

export const TISSUE_PROFILES: Record<TissueType, TissueProfile> = {
  myocardium: {
    color: '#9e2835',
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
    sheen: 0.25,
    sheenColor: '#f48a94',
    bumpScale: 0.018,
    textureKind: 'muscle',
  },
  arterial: {
    color: '#d9323e',
    roughness: 0.26,
    metalness: 0.04,
    clearcoat: 0.8,
    clearcoatRoughness: 0.18,
    bumpScale: 0.008,
    textureKind: 'smooth',
  },
  venous: {
    color: '#465ea8',
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.75,
    clearcoatRoughness: 0.2,
    bumpScale: 0.008,
    textureKind: 'smooth',
  },
  cortical_bone: {
    color: '#e8dec8',
    roughness: 0.68,
    metalness: 0.02,
    clearcoat: 0.06,
    clearcoatRoughness: 0.6,
    bumpScale: 0.014,
    textureKind: 'bone',
  },
  trabecular_bone: {
    color: '#c9a68b',
    roughness: 0.85,
    metalness: 0.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.8,
    bumpScale: 0.032,
    textureKind: 'bone',
  },
  cartilage: {
    color: '#cfe3ee',
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    bumpScale: 0.004,
    textureKind: 'smooth',
  },
  neural: {
    color: '#dfb5ae',
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.42,
    clearcoatRoughness: 0.35,
    bumpScale: 0.028,
    textureKind: 'neural',
  },
  parenchyma: {
    color: '#8e3836',
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.78,
    clearcoatRoughness: 0.2,
    bumpScale: 0.014,
    textureKind: 'parenchyma',
  },
  mucosa: {
    color: '#d67072',
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.82,
    clearcoatRoughness: 0.18,
    bumpScale: 0.022,
    textureKind: 'parenchyma',
  },
  tendon: {
    color: '#e4e8ec',
    roughness: 0.38,
    metalness: 0.06,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    sheen: 0.5,
    sheenColor: '#ffffff',
    bumpScale: 0.012,
    textureKind: 'muscle',
  },
  muscle: {
    color: '#a83640',
    roughness: 0.52,
    metalness: 0.02,
    clearcoat: 0.32,
    clearcoatRoughness: 0.35,
    bumpScale: 0.026,
    textureKind: 'muscle',
  },
  cornea_glass: {
    color: '#eef8ff',
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transmission: 0.9,
    ior: 1.38,
    bumpScale: 0.0,
    textureKind: 'smooth',
  },
  iris_pigment: {
    color: '#3c7a96',
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.15,
    bumpScale: 0.018,
    textureKind: 'iris',
  },
  enamel: {
    color: '#f5f2e9',
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    bumpScale: 0.002,
    textureKind: 'smooth',
  },
  bile_duct: {
    color: '#3f7d58',
    roughness: 0.32,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
    bumpScale: 0.01,
    textureKind: 'parenchyma',
  },
  lung_alveolar: {
    color: '#d98c93',
    roughness: 0.64,
    metalness: 0.0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.42,
    bumpScale: 0.024,
    textureKind: 'parenchyma',
  },
  adipose: {
    color: '#e5bd67',
    roughness: 0.46,
    metalness: 0.0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.3,
    bumpScale: 0.02,
    textureKind: 'parenchyma',
  },
};

export interface ProceduralTextureBank {
  muscleBump: THREE.CanvasTexture;
  boneBump: THREE.CanvasTexture;
  neuralBump: THREE.CanvasTexture;
  parenchymaBump: THREE.CanvasTexture;
  irisAlbedo: THREE.CanvasTexture;
  irisBump: THREE.CanvasTexture;
  dispose: () => void;
}

function createNoiseCanvas(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  isColor: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextureBank(maxAnisotropy: number): ProceduralTextureBank {
  // Striated muscle / myocardial fiber bump map
  const muscleBump = createNoiseCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 420; i++) {
        const y = Math.random() * s;
        const len = 30 + Math.random() * 90;
        const x = Math.random() * s;
        const shade = Math.floor(95 + Math.random() * 75);
        ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.45)`;
        ctx.lineWidth = 1 + Math.random() * 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + len * 0.3, y + 3, x + len * 0.6, y - 3, x + len, y);
        ctx.stroke();
      }
    },
    false,
    maxAnisotropy
  );
  muscleBump.repeat.set(2, 2);

  // Cortical bone grain & micro-pore bump map
  const boneBump = createNoiseCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const r = 0.6 + Math.random() * 1.8;
        const v = Math.floor(85 + Math.random() * 85);
        ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    false,
    maxAnisotropy
  );
  boneBump.repeat.set(2, 2);

  // Cerebral sulci & gyri winding fold map
  const neuralBump = createNoiseCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#b4b4b4';
      ctx.fillRect(0, 0, s, s);
      ctx.lineCap = 'round';
      for (let i = 0; i < 55; i++) {
        let x = Math.random() * s;
        let y = Math.random() * s;
        ctx.strokeStyle = 'rgba(42,42,42,0.42)';
        ctx.lineWidth = 3 + Math.random() * 4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let step = 0; step < 5; step++) {
          x += (Math.random() - 0.5) * 48;
          y += (Math.random() - 0.5) * 48;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    false,
    maxAnisotropy
  );
  neuralBump.repeat.set(2, 2);

  // Glandular / lobular parenchyma pattern
  const parenchymaBump = createNoiseCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 160; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const rad = 6 + Math.random() * 12;
        const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
        grad.addColorStop(0, 'rgba(210,210,210,0.4)');
        grad.addColorStop(1, 'rgba(65,65,65,0.2)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    false,
    maxAnisotropy
  );
  parenchymaBump.repeat.set(3, 3);

  // Radial ocular iris albedo & bump
  const irisAlbedo = createNoiseCanvas(
    512,
    (ctx, s) => {
      const cx = s / 2;
      const cy = s / 2;
      const grad = ctx.createRadialGradient(cx, cy, s * 0.12, cx, cy, s * 0.48);
      grad.addColorStop(0, '#c69342');
      grad.addColorStop(0.28, '#3b7b94');
      grad.addColorStop(0.75, '#25526d');
      grad.addColorStop(1, '#142c3e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      for (let a = 0; a < 320; a++) {
        const angle = (a / 320) * Math.PI * 2 + (Math.random() - 0.5) * 0.02;
        const inner = s * (0.14 + Math.random() * 0.04);
        const outer = s * (0.44 + Math.random() * 0.04);
        ctx.strokeStyle =
          a % 3 === 0 ? 'rgba(195, 228, 244, 0.28)' : 'rgba(26, 62, 84, 0.35)';
        ctx.lineWidth = 1.2 + Math.random() * 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
        ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
        ctx.stroke();
      }
    },
    true,
    maxAnisotropy
  );

  const irisBump = createNoiseCanvas(
    256,
    (ctx, s) => {
      const cx = s / 2;
      const cy = s / 2;
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let a = 0; a < 220; a++) {
        const angle = (a / 220) * Math.PI * 2;
        ctx.strokeStyle = a % 2 === 0 ? 'rgba(220,220,220,0.4)' : 'rgba(50,50,50,0.4)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * s * 0.14, cy + Math.sin(angle) * s * 0.14);
        ctx.lineTo(cx + Math.cos(angle) * s * 0.48, cy + Math.sin(angle) * s * 0.48);
        ctx.stroke();
      }
    },
    false,
    maxAnisotropy
  );

  return {
    muscleBump,
    boneBump,
    neuralBump,
    parenchymaBump,
    irisAlbedo,
    irisBump,
    dispose: () => {
      muscleBump.dispose();
      boneBump.dispose();
      neuralBump.dispose();
      parenchymaBump.dispose();
      irisAlbedo.dispose();
      irisBump.dispose();
    },
  };
}

export function createTissueMaterial(
  tissueType: TissueType,
  textures: ProceduralTextureBank,
  isSoftwareGl: boolean,
  options: {
    colorOverride?: string;
    translucentInNormalView?: boolean;
    viewMode: ViewMode;
  }
): THREE.MeshPhysicalMaterial {
  const profile = TISSUE_PROFILES[tissueType] ?? TISSUE_PROFILES.parenchyma;
  const color = new THREE.Color(options.colorOverride || profile.color);

  let bumpMap: THREE.Texture | null = null;
  let map: THREE.Texture | null = null;

  switch (profile.textureKind) {
    case 'muscle':
      bumpMap = textures.muscleBump;
      break;
    case 'bone':
      bumpMap = textures.boneBump;
      break;
    case 'neural':
      bumpMap = textures.neuralBump;
      break;
    case 'parenchyma':
      bumpMap = textures.parenchymaBump;
      break;
    case 'iris':
      map = textures.irisAlbedo;
      bumpMap = textures.irisBump;
      break;
    default:
      break;
  }

  const isCornea = tissueType === 'cornea_glass';
  const isXray = options.viewMode === 'xray';
  const isWireframe = options.viewMode === 'wireframe';

  const material = new THREE.MeshPhysicalMaterial({
    color: map ? new THREE.Color(0xffffff) : color,
    map,
    bumpMap,
    bumpScale: profile.bumpScale,
    roughness: profile.roughness,
    metalness: profile.metalness,
    clearcoat: profile.clearcoat,
    clearcoatRoughness: profile.clearcoatRoughness,
    sheen: profile.sheen ?? 0,
    sheenColor: profile.sheenColor ? new THREE.Color(profile.sheenColor) : new THREE.Color(0xffffff),
    wireframe: isWireframe,
    side: isXray ? THREE.DoubleSide : THREE.FrontSide,
  });

  if (isCornea) {
    material.transmission = isSoftwareGl ? 0 : profile.transmission ?? 0.9;
    material.ior = profile.ior ?? 1.38;
    material.thickness = 0.45;
    material.transparent = true;
    material.opacity = isSoftwareGl ? 0.38 : 1.0;
    material.depthWrite = false;
  } else if (isXray) {
    material.transparent = true;
    material.opacity = options.translucentInNormalView ? 0.18 : 0.34;
    material.depthWrite = false;
  } else if (options.translucentInNormalView) {
    material.transparent = true;
    material.opacity = 0.42;
    material.depthWrite = false;
  }

  return material;
}
