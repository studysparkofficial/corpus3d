import * as THREE from 'three';
import type { AnatomyPartSpec, AnatomySpecimen, ViewMode } from '../types/anatomy';
import { createTissueMaterial, type ProceduralTextureBank } from './tissueMaterials';

export interface BuiltPartRecord {
  id: string;
  spec: AnatomyPartSpec;
  object: THREE.Object3D;
  meshes: THREE.Mesh[];
  materials: THREE.MeshPhysicalMaterial[];
  basePosition: THREE.Vector3;
  explodeVector: THREE.Vector3;
  baseScale: THREE.Vector3;
}

export interface BuiltSpecimen {
  rootGroup: THREE.Group;
  parts: BuiltPartRecord[];
  dispose: () => void;
}

function applyOrganicNoise(geometry: THREE.BufferGeometry, amount: number, frequency: number): void {
  if (!amount || amount <= 0) return;
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * frequency + y * frequency * 0.7) * Math.cos(z * frequency * 0.9);
    const n2 = Math.sin(y * frequency * 1.4 - z * frequency * 1.1) * 0.5;
    const displacement = 1 + (n1 + n2) * amount;
    pos.setXYZ(i, x * displacement, y * displacement, z * displacement);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function buildTaperedTubeGeometry(
  points: Array<[number, number, number]>,
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 48,
  radialSegments = 16
): THREE.BufferGeometry {
  const vectors = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  if (vectors.length < 2) {
    vectors.push(new THREE.Vector3(0, 0.5, 0));
  }
  const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.45);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, P);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = THREE.MathUtils.lerp(radiusStart, radiusEnd, u);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = P.x + r * normal.x;
      vertex.y = P.y + r * normal.y;
      vertex.z = P.z + r * normal.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(u, j / radialSegments);
    }
  }

  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap both ends cleanly
  const startCenterIdx = positions.length / 3;
  const pStart = curve.getPointAt(0);
  const tStart = curve.getTangentAt(0).negate();
  positions.push(pStart.x, pStart.y, pStart.z);
  normals.push(tStart.x, tStart.y, tStart.z);
  uvs.push(0, 0.5);
  for (let i = 0; i < radialSegments; i++) {
    indices.push(startCenterIdx, i + 1, i);
  }

  const endCenterIdx = positions.length / 3;
  const pEnd = curve.getPointAt(1);
  const tEnd = curve.getTangentAt(1);
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  normals.push(tEnd.x, tEnd.y, tEnd.z);
  uvs.push(1, 0.5);
  const ringOffset = tubularSegments * (radialSegments + 1);
  for (let i = 0; i < radialSegments; i++) {
    indices.push(endCenterIdx, ringOffset + i, ringOffset + i + 1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function createGeometryForPart(spec: AnatomyPartSpec): THREE.BufferGeometry {
  const noise = spec.organicNoise ?? 0;
  const freq = spec.noiseFrequency ?? 5.0;

  switch (spec.geometryType) {
    case 'lathe': {
      const pts =
        spec.profilePoints && spec.profilePoints.length >= 3
          ? spec.profilePoints.map(([r, y]) => new THREE.Vector2(Math.max(0.005, r), y))
          : [
              new THREE.Vector2(0.01, -0.6),
              new THREE.Vector2(0.45, -0.35),
              new THREE.Vector2(0.55, 0.1),
              new THREE.Vector2(0.35, 0.55),
              new THREE.Vector2(0.01, 0.65),
            ];
      const geom = new THREE.LatheGeometry(pts, 44);
      geom.computeVertexNormals();
      applyOrganicNoise(geom, noise, freq);
      return geom;
    }

    case 'tube': {
      const pts: Array<[number, number, number]> =
        spec.curvePoints && spec.curvePoints.length >= 2
          ? spec.curvePoints
          : [
              [0, -0.6, 0],
              [0.2, 0, 0.1],
              [0, 0.6, 0],
            ];
      const rStart = spec.radius ?? 0.12;
      const rEnd = spec.radiusEnd ?? rStart;
      const geom = buildTaperedTubeGeometry(pts, rStart, rEnd, 52, 18);
      applyOrganicNoise(geom, noise, freq);
      return geom;
    }

    case 'extrude': {
      const pts =
        spec.shapePoints && spec.shapePoints.length >= 3
          ? spec.shapePoints
          : [
              [-0.4, -0.3],
              [0.4, -0.3],
              [0.5, 0.2],
              [0, 0.5],
              [-0.5, 0.2],
            ];
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        shape.lineTo(pts[i][0], pts[i][1]);
      }
      shape.closePath();
      const depth = spec.depth ?? 0.2;
      const geom = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: Math.min(0.06, depth * 0.25),
        bevelSize: Math.min(0.05, depth * 0.22),
        bevelSegments: 4,
        curveSegments: 16,
      });
      geom.translate(0, 0, -depth * 0.5);
      geom.computeVertexNormals();
      applyOrganicNoise(geom, noise, freq);
      return geom;
    }

    case 'capsule': {
      const r = spec.radius ?? 0.15;
      const len = spec.length ?? 0.65;
      const geom = new THREE.CapsuleGeometry(r, len, 12, 24);
      applyOrganicNoise(geom, noise, freq);
      return geom;
    }

    case 'torus': {
      const r = spec.radius ?? 0.5;
      const tubeR = spec.depth ?? 0.1;
      const arc = spec.arc ?? Math.PI * 2;
      const geom = new THREE.TorusGeometry(r, tubeR, 20, 48, arc);
      applyOrganicNoise(geom, noise, freq);
      return geom;
    }

    case 'ring_stack': {
      const r = spec.radius ?? 0.26;
      const tubeR = spec.depth ?? 0.045;
      const arc = spec.arc ?? Math.PI * 1.65;
      return new THREE.TorusGeometry(r, tubeR, 14, 32, arc);
    }

    case 'ellipsoid':
    default: {
      const geom = new THREE.SphereGeometry(spec.radius ?? 0.5, 44, 32);
      applyOrganicNoise(geom, noise, freq);
      return geom;
    }
  }
}

export function buildAnatomySpecimen(
  specimen: AnatomySpecimen,
  textures: ProceduralTextureBank,
  isSoftwareGl: boolean,
  viewMode: ViewMode
): BuiltSpecimen {
  const rootGroup = new THREE.Group();
  const assemblyGroup = new THREE.Group();
  rootGroup.add(assemblyGroup);

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const partRecords: BuiltPartRecord[] = [];

  for (const part of specimen.parts) {
    const geom = createGeometryForPart(part);
    geometriesToDispose.push(geom);

    const mat = createTissueMaterial(part.tissueType, textures, isSoftwareGl, {
      colorOverride: part.colorOverride,
      translucentInNormalView: part.translucentInNormalView,
      viewMode,
    });
    materialsToDispose.push(mat);

    const basePos = new THREE.Vector3(part.position[0] ?? 0, part.position[1] ?? 0, part.position[2] ?? 0);
    const explodeVec = new THREE.Vector3(
      part.explodeVector?.[0] ?? 0,
      part.explodeVector?.[1] ?? 0,
      part.explodeVector?.[2] ?? 0
    );
    const baseScale = new THREE.Vector3(part.scale[0] ?? 1, part.scale[1] ?? 1, part.scale[2] ?? 1);

    const meshes: THREE.Mesh[] = [];
    let partObject: THREE.Object3D;

    if (part.geometryType === 'ring_stack') {
      const count = Math.max(2, Math.min(24, Math.round(part.repeatCount ?? 8)));
      const spacing = part.repeatSpacing ?? 0.14;
      const instanced = new THREE.InstancedMesh(geom, mat, count);
      instanced.castShadow = !isSoftwareGl;
      instanced.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const totalSpan = (count - 1) * spacing;
      for (let i = 0; i < count; i++) {
        const yOffset = i * spacing - totalSpan * 0.5;
        const taper = 1 - Math.abs(i / Math.max(1, count - 1) - 0.5) * 0.14;
        dummy.position.set(0, yOffset, 0);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.set(taper, taper, taper);
        dummy.updateMatrix();
        instanced.setMatrixAt(i, dummy.matrix);
      }
      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingSphere();

      instanced.position.copy(basePos);
      instanced.rotation.set(part.rotation[0] ?? 0, part.rotation[1] ?? 0, part.rotation[2] ?? 0);
      instanced.scale.copy(baseScale);
      instanced.userData = { partId: part.id, partSpec: part };
      instanced.layers.enable(1);

      partObject = instanced;
      meshes.push(instanced);
    } else {
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.copy(basePos);
      mesh.rotation.set(part.rotation[0] ?? 0, part.rotation[1] ?? 0, part.rotation[2] ?? 0);
      mesh.scale.copy(baseScale);
      mesh.castShadow = !isSoftwareGl && !part.translucentInNormalView && part.tissueType !== 'cornea_glass';
      mesh.receiveShadow = true;
      mesh.renderOrder = part.translucentInNormalView || part.tissueType === 'cornea_glass' ? 5 : 1;
      mesh.userData = { partId: part.id, partSpec: part };
      mesh.layers.enable(1);

      partObject = mesh;
      meshes.push(mesh);
    }

    assemblyGroup.add(partObject);
    partRecords.push({
      id: part.id,
      spec: part,
      object: partObject,
      meshes,
      materials: [mat],
      basePosition: basePos,
      explodeVector: explodeVec,
      baseScale,
    });
  }

  // Normalize overall assembly size & center it cleanly above ground pedestal
  assemblyGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(assemblyGroup);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const targetSpan = 2.8;
  const normScale = targetSpan / maxDim;

  assemblyGroup.scale.setScalar(normScale);
  assemblyGroup.position.set(
    -center.x * normScale,
    -box.min.y * normScale + 0.35,
    -center.z * normScale
  );

  return {
    rootGroup,
    parts: partRecords,
    dispose: () => {
      for (const g of geometriesToDispose) g.dispose();
      for (const m of materialsToDispose) m.dispose();
    },
  };
}
