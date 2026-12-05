export type AnatomySystem =
  | 'Cardiovascular'
  | 'Nervous'
  | 'Skeletal'
  | 'Respiratory'
  | 'Digestive'
  | 'Sensory'
  | 'Renal & Endocrine'
  | 'Musculoskeletal'
  | 'Custom';

export type TissueType =
  | 'myocardium'
  | 'arterial'
  | 'venous'
  | 'cortical_bone'
  | 'trabecular_bone'
  | 'cartilage'
  | 'neural'
  | 'parenchyma'
  | 'mucosa'
  | 'tendon'
  | 'muscle'
  | 'cornea_glass'
  | 'iris_pigment'
  | 'enamel'
  | 'bile_duct'
  | 'lung_alveolar'
  | 'adipose';

export type GeometryType =
  | 'lathe'
  | 'tube'
  | 'ellipsoid'
  | 'extrude'
  | 'capsule'
  | 'torus'
  | 'ring_stack';

export type AnimationMode =
  | 'none'
  | 'heartbeat'
  | 'breathe'
  | 'vascular_pulse'
  | 'neural_shimmer'
  | 'peristalsis';

export interface AnatomyPartSpec {
  id: string;
  name: string;
  latinName: string;
  role: 'primary' | 'secondary' | 'accent';
  description: string;
  tissueType: TissueType;
  colorOverride?: string;
  geometryType: GeometryType;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  explodeVector: [number, number, number];
  profilePoints?: Array<[number, number]>;
  curvePoints?: Array<[number, number, number]>;
  shapePoints?: Array<[number, number]>;
  radius?: number;
  radiusEnd?: number;
  length?: number;
  arc?: number;
  depth?: number;
  repeatCount?: number;
  repeatSpacing?: number;
  organicNoise?: number;
  noiseFrequency?: number;
  animationMode?: AnimationMode;
  translucentInNormalView?: boolean;
}

export interface AnatomySpecimen {
  id: string;
  name: string;
  latinName: string;
  system: AnatomySystem;
  summary: string;
  dimensions: {
    lengthCm: string;
    massGrams: string;
    vascularity: string;
  };
  clinicalFacts: string[];
  defaultCameraDistance: number;
  parts: AnatomyPartSpec[];
  source: 'library' | 'prompt';
  promptText?: string;
  createdAt?: number;
}

export type ViewMode = 'standard' | 'xray' | 'wireframe';
export type CameraPreset = 'anterior' | 'lateral' | 'superior' | 'isometric';
