export type OpticsToolType =
  | 'laser'
  | 'multiBeam'
  | 'convexLens'
  | 'concaveLens'
  | 'planeMirror'
  | 'glassBlock'
  | 'prism'
  | 'protractor';

export interface OpticsItem {
  id: number;
  type: OpticsToolType;
  x: number;
  y: number;
  angle: number; // degrees
  label: string;
  focalLength?: number; // for lenses (px, e.g. 120 or -120)
  refractiveIndex?: number; // for glassBlock / prism (1.33 to 1.8)
  width?: number;
  height?: number;
  color?: string;
  raysCount?: number;
}

export interface RaySegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  intensity: number;
  info?: string;
}

export interface OpticsPreset {
  id: string;
  title: string;
  badge: string;
  description: string;
  items: OpticsItem[];
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

interface LineIntersection {
  t: number; // distance along ray
  x: number;
  y: number;
  nx: number;
  ny: number;
  item: OpticsItem;
}

function intersectRaySegment(
  rx: number,
  ry: number,
  dx: number,
  dy: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { t: number; x: number; y: number; nx: number; ny: number } | null {
  const vx = bx - ax;
  const vy = by - ay;
  const denom = dx * vy - dy * vx;
  if (Math.abs(denom) < 1e-7) return null;
  const t = ((ax - rx) * vy - (ay - ry) * vx) / denom;
  const u = ((ax - rx) * dy - (ay - ry) * dx) / denom;
  if (t > 1.5 && u >= 0 && u <= 1) {
    const len = Math.hypot(vx, vy) || 1;
    let nx = -vy / len;
    let ny = vx / len;
    if (nx * dx + ny * dy > 0) {
      nx = -nx;
      ny = -ny;
    }
    return { t, x: rx + t * dx, y: ry + t * dy, nx, ny };
  }
  return null;
}

function getPolygonVertices(it: OpticsItem): [number, number][] {
  const rad = it.angle * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rot = (lx: number, ly: number): [number, number] => [
    it.x + lx * cos - ly * sin,
    it.y + lx * sin + ly * cos,
  ];

  if (it.type === 'glassBlock') {
    const hw = (it.width || 160) / 2;
    const hh = (it.height || 90) / 2;
    return [rot(-hw, -hh), rot(hw, -hh), rot(hw, hh), rot(-hw, hh)];
  }
  if (it.type === 'prism') {
    const r = 75;
    return [rot(0, -r), rot(r * 0.866, r * 0.5), rot(-r * 0.866, r * 0.5)];
  }
  return [];
}

export function traceOpticsScene(items: OpticsItem[]): RaySegment[] {
  const segments: RaySegment[] = [];

  interface ActiveRay {
    x: number;
    y: number;
    dx: number;
    dy: number;
    color: string;
    intensity: number;
    depth: number;
    wavelengthFactor: number; // for prism dispersion
  }

  const queue: ActiveRay[] = [];

  items.forEach((it) => {
    if (it.type === 'laser') {
      const rad = it.angle * DEG2RAD;
      queue.push({
        x: it.x + Math.cos(rad) * 42,
        y: it.y + Math.sin(rad) * 42,
        dx: Math.cos(rad),
        dy: Math.sin(rad),
        color: it.color || '#ef4444',
        intensity: 1,
        depth: 0,
        wavelengthFactor: 1,
      });
    } else if (it.type === 'multiBeam') {
      const rad = it.angle * DEG2RAD;
      const px = -Math.sin(rad);
      const py = Math.cos(rad);
      const count = it.raysCount || 3;
      const spacing = 22;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * spacing;
        queue.push({
          x: it.x + Math.cos(rad) * 40 + px * offset,
          y: it.y + Math.sin(rad) * 40 + py * offset,
          dx: Math.cos(rad),
          dy: Math.sin(rad),
          color: it.color || '#38bdf8',
          intensity: 0.95,
          depth: 0,
          wavelengthFactor: 1,
        });
      }
    }
  });

  while (queue.length > 0) {
    const ray = queue.shift()!;
    if (ray.depth > 10 || ray.intensity < 0.08) continue;

    let closest: LineIntersection | null = null;

    for (const it of items) {
      if (it.type === 'planeMirror' || it.type === 'convexLens' || it.type === 'concaveLens') {
        const rad = (it.angle + 90) * DEG2RAD;
        const halfLen = (it.height || 150) / 2;
        const ax = it.x - Math.cos(rad) * halfLen;
        const ay = it.y - Math.sin(rad) * halfLen;
        const bx = it.x + Math.cos(rad) * halfLen;
        const by = it.y + Math.sin(rad) * halfLen;
        const hit = intersectRaySegment(ray.x, ray.y, ray.dx, ray.dy, ax, ay, bx, by);
        if (hit && (!closest || hit.t < closest.t)) {
          closest = { ...hit, item: it };
        }
      } else if (it.type === 'glassBlock' || it.type === 'prism') {
        const verts = getPolygonVertices(it);
        for (let i = 0; i < verts.length; i++) {
          const [ax, ay] = verts[i];
          const [bx, by] = verts[(i + 1) % verts.length];
          const hit = intersectRaySegment(ray.x, ray.y, ray.dx, ray.dy, ax, ay, bx, by);
          if (hit && (!closest || hit.t < closest.t)) {
            closest = { ...hit, item: it };
          }
        }
      }
    }

    if (!closest) {
      segments.push({
        x1: ray.x,
        y1: ray.y,
        x2: ray.x + ray.dx * 12000,
        y2: ray.y + ray.dy * 12000,
        color: ray.color,
        intensity: ray.intensity,
      });
      continue;
    }

    segments.push({
      x1: ray.x,
      y1: ray.y,
      x2: closest.x,
      y2: closest.y,
      color: ray.color,
      intensity: ray.intensity,
    });

    const hitItem = closest.item;

    if (hitItem.type === 'planeMirror') {
      const dot = ray.dx * closest.nx + ray.dy * closest.ny;
      const rdx = ray.dx - 2 * dot * closest.nx;
      const rdy = ray.dy - 2 * dot * closest.ny;
      queue.push({
        x: closest.x + rdx * 0.5,
        y: closest.y + rdy * 0.5,
        dx: rdx,
        dy: rdy,
        color: ray.color,
        intensity: ray.intensity * 0.92,
        depth: ray.depth + 1,
        wavelengthFactor: ray.wavelengthFactor,
      });
    } else if (hitItem.type === 'convexLens' || hitItem.type === 'concaveLens') {
      // Ideal thin lens deflection
      const f =
        hitItem.type === 'convexLens'
          ? Math.abs(hitItem.focalLength || 140)
          : -Math.abs(hitItem.focalLength || 140);
      const axisRad = hitItem.angle * DEG2RAD;
      const ux = Math.cos(axisRad);
      const uy = Math.sin(axisRad);
      const vx = -uy;
      const vy = ux;
      // Signed height from optical center along lens plane
      const h = (closest.x - hitItem.x) * vx + (closest.y - hitItem.y) * vy;
      // Incoming angle relative to optical axis
      const forward = ray.dx * ux + ray.dy * uy >= 0 ? 1 : -1;
      const inTan = (ray.dx * vx + ray.dy * vy) / ((ray.dx * ux + ray.dy * uy) || 1e-5);
      const outTan = inTan - (h / f) * forward;
      const ndx = forward * ux + outTan * forward * vx;
      const ndy = forward * uy + outTan * forward * vy;
      const len = Math.hypot(ndx, ndy) || 1;
      queue.push({
        x: closest.x + (ndx / len) * 0.8,
        y: closest.y + (ndy / len) * 0.8,
        dx: ndx / len,
        dy: ndy / len,
        color: ray.color,
        intensity: ray.intensity * 0.94,
        depth: ray.depth + 1,
        wavelengthFactor: ray.wavelengthFactor,
      });
    } else if (hitItem.type === 'glassBlock' || hitItem.type === 'prism') {
      // Check if ray is entering or exiting the polygon by testing midpoint slightly ahead of normal
      const verts = getPolygonVertices(hitItem);
      const testX = closest.x - closest.nx * 2;
      const testY = closest.y - closest.ny * 2;
      let inside = false;
      for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
        const xi = verts[i][0],
          yi = verts[i][1];
        const xj = verts[j][0],
          yj = verts[j][1];
        const intersect = yi > testY !== yj > testY && testX < ((xj - xi) * (testY - yi)) / (yj - yi) + xi;
        if (intersect) inside = !inside;
      }

      // Prism dispersion into 3 spectral bands on first entry if white/cyan/amber
      const baseN = (hitItem.refractiveIndex || 1.52) * ray.wavelengthFactor;
      const n1 = inside ? 1.0 : baseN;
      const n2 = inside ? baseN : 1.0;
      const eta = n1 / n2;
      const cosI = -(ray.dx * closest.nx + ray.dy * closest.ny);
      const sinT2 = eta * eta * (1 - cosI * cosI);

      if (sinT2 > 1.0) {
        // Total Internal Reflection (Phản xạ toàn phần)
        const rdx = ray.dx + 2 * cosI * closest.nx;
        const rdy = ray.dy + 2 * cosI * closest.ny;
        queue.push({
          x: closest.x + rdx * 0.6,
          y: closest.y + rdy * 0.6,
          dx: rdx,
          dy: rdy,
          color: ray.color,
          intensity: ray.intensity * 0.9,
          depth: ray.depth + 1,
          wavelengthFactor: ray.wavelengthFactor,
        });
      } else {
        const cosT = Math.sqrt(Math.max(0, 1 - sinT2));
        const tdx = eta * ray.dx + (eta * cosI - cosT) * closest.nx;
        const tdy = eta * ray.dy + (eta * cosI - cosT) * closest.ny;
        const len = Math.hypot(tdx, tdy) || 1;
        queue.push({
          x: closest.x + (tdx / len) * 0.6,
          y: closest.y + (tdy / len) * 0.6,
          dx: tdx / len,
          dy: tdy / len,
          color: ray.color,
          intensity: ray.intensity * 0.92,
          depth: ray.depth + 1,
          wavelengthFactor: ray.wavelengthFactor,
        });
      }
    }
  }

  return segments;
}

export const OPTICS_SANDBOX_PRESETS: OpticsPreset[] = [
  {
    id: 'optics-convex-focus',
    title: 'Hội Tụ Chùm Tia Song Song Qua Thấu Kính Hội Tụ',
    badge: 'Thấu kính mỏng',
    description: 'Chùm 5 tia sáng song song đi qua thấu kính hội tụ (f = 150 mm) hội tụ tại tiêu điểm chính F\' rồi giao nhau.',
    items: [
      { id: 1, type: 'multiBeam', x: 200, y: 260, angle: 0, label: 'Chùm sáng song song', raysCount: 5, color: '#38bdf8' },
      { id: 2, type: 'convexLens', x: 520, y: 260, angle: 0, label: 'Thấu kính hội tụ L₁', focalLength: 150, height: 180 },
      { id: 3, type: 'concaveLens', x: 820, y: 260, angle: 0, label: 'Thấu kính phân kỳ L₂', focalLength: 130, height: 170 },
    ],
  },
  {
    id: 'optics-snell-refraction',
    title: 'Khúc Xạ Ánh Sáng Qua Bản Mặt Song Song & Gương Phẳng',
    badge: 'Định luật Snell',
    description: 'Tia Laser đỏ đi qua bản thủy tinh (n = 1.55) bị khúc xạ lệch phương, sau đó phản xạ trên gương phẳng.',
    items: [
      { id: 1, type: 'laser', x: 180, y: 170, angle: 22, label: 'Nguồn Laser Đỏ', color: '#f43f5e' },
      { id: 2, type: 'glassBlock', x: 490, y: 270, angle: 0, label: 'Khối thủy tinh n=1,55', refractiveIndex: 1.55, width: 180, height: 110 },
      { id: 3, type: 'planeMirror', x: 820, y: 360, angle: -35, label: 'Gương phẳng M', height: 170 },
      { id: 4, type: 'protractor', x: 490, y: 270, angle: 0, label: 'Thước đo độ' },
    ],
  },
  {
    id: 'optics-prism-tir',
    title: 'Lăng Kính Khúc Xạ & Phản Xạ Toàn Phần',
    badge: 'Lăng kính & Phản xạ',
    description: 'Xoay góc tia Laser hoặc lăng kính để quan sát tia ló đổi hướng và hiện tượng phản xạ toàn phần.',
    items: [
      { id: 1, type: 'laser', x: 210, y: 310, angle: -12, label: 'Tia Laser Lục', color: '#10b981' },
      { id: 2, type: 'laser', x: 210, y: 245, angle: 4, label: 'Tia Laser Vàng', color: '#f59e0b' },
      { id: 3, type: 'prism', x: 520, y: 275, angle: 0, label: 'Lăng kính n=1,60', refractiveIndex: 1.6 },
      { id: 4, type: 'planeMirror', x: 830, y: 270, angle: 15, label: 'Gương phản xạ', height: 180 },
    ],
  },
];
