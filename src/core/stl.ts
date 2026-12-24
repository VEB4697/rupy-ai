export interface ParsedStl {
  format: 'binary' | 'ascii';
  triangleCount: number;
  positions: Float32Array;
  normals: Float32Array;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    sizeX: number;
    sizeY: number;
    sizeZ: number;
  };
  estimatedVolumeCm3: number;
}

type Tri = [[number, number, number], [number, number, number], [number, number, number]];

function computeNormal(a: [number, number, number], b: [number, number, number], c: [number, number, number]): [number, number, number] {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

function finalizeStl(format: 'binary' | 'ascii', positions: Float32Array, normals: Float32Array): ParsedStl {
  const triangleCount = Math.floor(positions.length / 9);
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let signedVolumeMm3 = 0;

  for (let i = 0; i < triangleCount; i++) {
    const o = i * 9;
    const ax = positions[o], ay = positions[o + 1], az = positions[o + 2];
    const bx = positions[o + 3], by = positions[o + 4], bz = positions[o + 5];
    const cx = positions[o + 6], cy = positions[o + 7], cz = positions[o + 8];

    minX = Math.min(minX, ax, bx, cx);
    maxX = Math.max(maxX, ax, bx, cx);
    minY = Math.min(minY, ay, by, cy);
    maxY = Math.max(maxY, ay, by, cy);
    minZ = Math.min(minZ, az, bz, cz);
    maxZ = Math.max(maxZ, az, bz, cz);

    signedVolumeMm3 +=
      (ax * (by * cz - bz * cy) +
        ay * (bz * cx - bx * cz) +
        az * (bx * cy - by * cx)) / 6;
  }

  if (triangleCount === 0) {
    minX = maxX = minY = maxY = minZ = maxZ = 0;
  }

  return {
    format,
    triangleCount,
    positions,
    normals,
    bounds: {
      minX: Number(minX.toFixed(2)),
      maxX: Number(maxX.toFixed(2)),
      minY: Number(minY.toFixed(2)),
      maxY: Number(maxY.toFixed(2)),
      minZ: Number(minZ.toFixed(2)),
      maxZ: Number(maxZ.toFixed(2)),
      sizeX: Number((maxX - minX).toFixed(2)),
      sizeY: Number((maxY - minY).toFixed(2)),
      sizeZ: Number((maxZ - minZ).toFixed(2)),
    },
    estimatedVolumeCm3: Number((Math.abs(signedVolumeMm3) / 1000).toFixed(2)),
  };
}

export function isBinaryStl(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 84) return false;
  const view = new DataView(buffer);
  const triCount = view.getUint32(80, true);
  const expectedLength = 84 + triCount * 50;
  if (expectedLength === buffer.byteLength) return true;
  // Also guard ASCII headers that start with "solid "
  const headerBytes = new Uint8Array(buffer, 0, Math.min(80, buffer.byteLength));
  let header = '';
  for (let i = 0; i < headerBytes.length; i++) header += String.fromCharCode(headerBytes[i]);
  return !header.trimStart().startsWith('solid');
}

export function parseStl(buffer: ArrayBuffer): ParsedStl {
  if (isBinaryStl(buffer)) {
    const view = new DataView(buffer);
    const triCount = view.getUint32(80, true);
    const positions = new Float32Array(triCount * 9);
    const normals = new Float32Array(triCount * 9);
    let offset = 84;
    for (let i = 0; i < triCount; i++) {
      const nx = view.getFloat32(offset, true);
      const ny = view.getFloat32(offset + 4, true);
      const nz = view.getFloat32(offset + 8, true);
      offset += 12;
      const o = i * 9;
      for (let v = 0; v < 3; v++) {
        positions[o + v * 3] = view.getFloat32(offset, true);
        positions[o + v * 3 + 1] = view.getFloat32(offset + 4, true);
        positions[o + v * 3 + 2] = view.getFloat32(offset + 8, true);
        normals[o + v * 3] = nx;
        normals[o + v * 3 + 1] = ny;
        normals[o + v * 3 + 2] = nz;
        offset += 12;
      }
      offset += 2; // attribute byte count
    }
    return finalizeStl('binary', positions, normals);
  }

  const decoder = new TextDecoder('utf-8');
  const text = decoder.decode(buffer);
  const posArr: number[] = [];
  const normArr: number[] = [];
  const vertexRegex = /vertex\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
  const vertices: [number, number, number][] = [];
  let match: RegExpExecArray | null;
  while ((match = vertexRegex.exec(text)) !== null) {
    vertices.push([parseFloat(match[1]), parseFloat(match[2]), parseFloat(match[3])]);
    if (vertices.length === 3) {
      const [a, b, c] = vertices;
      const n = computeNormal(a, b, c);
      posArr.push(...a, ...b, ...c);
      normArr.push(...n, ...n, ...n);
      vertices.length = 0;
    }
  }
  return finalizeStl('ascii', new Float32Array(posArr), new Float32Array(normArr));
}

export function encodeBinaryStl(triangles: Tri[], headerText = 'Rupy.AI Procedural STL'): ArrayBuffer {
  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const header = headerText.slice(0, 80);
  for (let i = 0; i < header.length; i++) {
    bytes[i] = header.charCodeAt(i);
  }
  view.setUint32(80, triangles.length, true);
  let offset = 84;
  for (const [a, b, c] of triangles) {
    const n = computeNormal(a, b, c);
    view.setFloat32(offset, n[0], true);
    view.setFloat32(offset + 4, n[1], true);
    view.setFloat32(offset + 8, n[2], true);
    offset += 12;
    for (const v of [a, b, c]) {
      view.setFloat32(offset, v[0], true);
      view.setFloat32(offset + 4, v[1], true);
      view.setFloat32(offset + 8, v[2], true);
      offset += 12;
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return buffer;
}

function addBox(
  tris: Tri[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
): void {
  const x0 = cx - sx / 2, x1 = cx + sx / 2;
  const y0 = cy - sy / 2, y1 = cy + sy / 2;
  const z0 = cz - sz / 2, z1 = cz + sz / 2;
  const p = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ] as [number, number, number][];
  const quads: [number, number, number, number][] = [
    [0, 3, 2, 1], // back
    [4, 5, 6, 7], // front
    [0, 1, 5, 4], // bottom
    [3, 7, 6, 2], // top
    [0, 4, 7, 3], // left
    [1, 2, 6, 5], // right
  ];
  for (const [a, b, c, d] of quads) {
    tris.push([p[a], p[b], p[c]], [p[a], p[c], p[d]]);
  }
}

function addHollowVerticalPlate(
  tris: Tri[],
  outerWidth: number,
  outerHeight: number,
  thickness: number,
  boreDiameter: number,
  centerY: number,
  zOffset: number,
  segments = 32,
): void {
  const r = Math.min(boreDiameter / 2, Math.min(outerWidth, outerHeight) / 2 - 2);
  const hw = outerWidth / 2;
  const hh = outerHeight / 2;
  const z0 = zOffset;
  const z1 = zOffset + thickness;

  const squareRadiusAtAngle = (theta: number): [number, number] => {
    const dx = Math.cos(theta);
    const dy = Math.sin(theta);
    const tx = Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity;
    const ty = Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity;
    const t = Math.min(tx, ty);
    return [dx * t, centerY + dy * t];
  };

  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const [ix0, iy0] = [Math.cos(a0) * r, centerY + Math.sin(a0) * r];
    const [ix1, iy1] = [Math.cos(a1) * r, centerY + Math.sin(a1) * r];
    const [ox0, oy0] = squareRadiusAtAngle(a0);
    const [ox1, oy1] = squareRadiusAtAngle(a1);

    // Front face (z1)
    tris.push([[ix0, iy0, z1], [ox0, oy0, z1], [ox1, oy1, z1]]);
    tris.push([[ix0, iy0, z1], [ox1, oy1, z1], [ix1, iy1, z1]]);

    // Back face (z0)
    tris.push([[ix0, iy0, z0], [ox1, oy1, z0], [ox0, oy0, z0]]);
    tris.push([[ix0, iy0, z0], [ix1, iy1, z0], [ox1, oy1, z0]]);

    // Inner bore wall (normals facing inward)
    tris.push([[ix0, iy0, z0], [ix0, iy0, z1], [ix1, iy1, z1]]);
    tris.push([[ix0, iy0, z0], [ix1, iy1, z1], [ix1, iy1, z0]]);

    // Outer perimeter wall
    tris.push([[ox0, oy0, z0], [ox1, oy1, z1], [ox0, oy0, z1]]);
    tris.push([[ox0, oy0, z0], [ox1, oy1, z0], [ox1, oy1, z1]]);
  }
}

/**
 * Generates an accurate L-shaped motor bracket binary STL with exact shaft bore diameter.
 * Used for Rev A (5.0 mm bore) vs Rev B (6.0 mm bore) real side-by-side 3D inspection.
 */
export function generateMotorBracketStl(options: {
  label: string;
  boreDiameterMm: number;
  baseLengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  thicknessMm?: number;
}): ArrayBuffer {
  const width = options.widthMm ?? 42;
  const height = options.heightMm ?? 38;
  const baseLength = options.baseLengthMm ?? 34;
  const t = options.thicknessMm ?? 5;
  const tris: Tri[] = [];

  // Horizontal base flange
  addBox(tris, 0, t / 2, baseLength / 2, width, t, baseLength);
  // Two subtle stiffening gussets on left/right edges
  addBox(tris, -width / 2 + t / 2, t + 6, t + 8, t * 0.8, 12, 16);
  addBox(tris, width / 2 - t / 2, t + 6, t + 8, t * 0.8, 12, 16);
  // Vertical motor faceplate with circular bore hole
  addHollowVerticalPlate(tris, width, height, t, options.boreDiameterMm, height / 2, 0, 32);

  return encodeBinaryStl(tris, `Rupy.AI ${options.label} bore=${options.boreDiameterMm}mm`);
}

export function generateTestCouponStl(boreDiameterMm: number): ArrayBuffer {
  const tris: Tri[] = [];
  // Compact 18x18x4 mm calibration coupon for checking hole clearance before full bracket print
  addHollowVerticalPlate(tris, 18, 18, 4, boreDiameterMm, 9, 0, 28);
  return encodeBinaryStl(tris, `Rupy.AI Tolerance Coupon bore=${boreDiameterMm}mm`);
}
