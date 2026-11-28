import { CustomLabParams, LabItem, LabWire, PlannedWire } from '../../../core/types/lab';
import { DEVICE_SPECS, fmtNum, getLabelOf, getTermList } from './NodalSolver';

interface SchematicEdge {
  id: string;
  it: LabItem;
  symbolType: string;
  label: string;
  name: string;
  value: string;
  aKey: string;
  bKey: string;
  positiveKey: string | null;
  nodeA: string;
  nodeB: string;
}

interface GraphComponent {
  edges: SchematicEdge[];
  nodes: string[];
  adjacency: Map<string, SchematicEdge[]>;
}

const escapeHTML = (s: string) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));

function schematicGlyph(
  edge: SchematicEdge,
  cx: number,
  cy: number,
  reverse = false,
  leftPlanned = false,
  rightPlanned = false
) {
  const type = edge.symbolType;
  const it = edge.it;
  const title = escapeHTML(edge.label);
  const leftKey = reverse ? edge.bKey : edge.aKey;
  const leftPositive = edge.positiveKey === leftKey;
  const lead = (side: 'left' | 'right', d: string) =>
    `<path class="diagram-line${(side === 'left' ? leftPlanned : rightPlanned) ? ' diagram-planned' : ''}" d="${d}"/>`;

  let half = 38;
  let shape = '';

  if (type === 'pin') {
    half = 28;
    const longX = leftPositive ? cx - 5 : cx + 5;
    const shortX = leftPositive ? cx + 7 : cx - 7;
    shape = `${lead('left', `M${cx - half} ${cy}H${leftPositive ? longX : shortX}`)}${lead(
      'right',
      `M${leftPositive ? shortX : longX} ${cy}H${cx + half}`
    )}<path class="diagram-line" d="M${longX} ${cy - 19}V${cy + 19}M${shortX} ${cy - 12}V${cy + 12}"/>
    <text class="diagram-small" x="${leftPositive ? longX : shortX}" y="${cy - 23}" text-anchor="middle">${
      leftPositive ? '+' : '−'
    }</text><text class="diagram-small" x="${leftPositive ? shortX : longX}" y="${cy - 23}" text-anchor="middle">${
      leftPositive ? '−' : '+'
    }</text>`;
  } else if (type === 'bulb') {
    half = 42;
    shape = `${lead('left', `M${cx - half} ${cy}H${cx - 21}`)}${lead(
      'right',
      `M${cx + 21} ${cy}H${cx + half}`
    )}<circle class="diagram-symbol" cx="${cx}" cy="${cy}" r="21"/><path class="diagram-line" d="m${cx - 12} ${
      cy - 12
    } 24 24m0-24-24 24"/>`;
  } else if (type === 'res') {
    half = 42;
    shape = `${lead('left', `M${cx - half} ${cy}H${cx - 21}`)}${lead(
      'right',
      `M${cx + 21} ${cy}H${cx + half}`
    )}<rect class="diagram-symbol" x="${cx - 21}" y="${cy - 13}" width="42" height="26" rx="2"/>`;
  } else if (type === 'sw') {
    half = 36;
    shape = `${lead('left', `M${cx - half} ${cy}H${cx - 20}`)}${lead(
      'right',
      `M${cx + 20} ${cy}H${cx + half}`
    )}<circle cx="${cx - 20}" cy="${cy}" r="3.5" fill="currentColor"/><circle cx="${
      cx + 20
    }" cy="${cy}" r="3.5" fill="currentColor"/><path class="diagram-line" d="M${cx - 20} ${cy}L${cx + 18} ${
      it.closed ? cy : cy - 20
    }"/>`;
  } else if (type === 'amm' || type === 'vol') {
    half = 34;
    const mark = type === 'amm' ? 'A' : 'V';
    shape = `${lead('left', `M${cx - half} ${cy}H${cx - 18}`)}${lead(
      'right',
      `M${cx + 18} ${cy}H${cx + half}`
    )}<circle class="diagram-symbol" cx="${cx}" cy="${cy}" r="18"/><text class="diagram-meter" x="${cx}" y="${
      cy + 6
    }" text-anchor="middle">${mark}</text>
    <text class="diagram-small" x="${cx - half + 3}" y="${cy - 11}" text-anchor="middle">${
      leftPositive ? '−' : '+'
    }</text><text class="diagram-small" x="${cx + half - 3}" y="${cy - 11}" text-anchor="middle">${
      leftPositive ? '+' : '−'
    }</text>`;
  } else if (type === 'coil' || type === 'eCore') {
    half = 43;
    shape = `${lead('left', `M${cx - half} ${cy}H${cx - 35}`)}${lead(
      'right',
      `M${cx + 35} ${cy}H${cx + half}`
    )}<path class="diagram-line" d="M${cx - 35} ${cy}c0-19 12-19 12 0s12 19 12 0 12-19 12 0 12 19 12 0 12-19 12 0"/>`;
  } else {
    half = 40;
    const mark = type === 'railMotor' ? 'D' : type === 'kit' ? 'I' : 'R';
    shape = `${lead('left', `M${cx - half} ${cy}H${cx - 22}`)}${lead(
      'right',
      `M${cx + 22} ${cy}H${cx + half}`
    )}<rect class="diagram-symbol" x="${cx - 22}" y="${cy - 14}" width="44" height="28" rx="3"/><text class="diagram-meter" x="${cx}" y="${
      cy + 6
    }" text-anchor="middle">${mark}</text>`;
  }

  const value = !edge.value
    ? ''
    : `<text class="diagram-small" x="${cx}" y="${cy + 31}" text-anchor="middle">${escapeHTML(edge.value)}</text>`;
  return {
    half,
    html: `<g class="diagram-device"><text class="diagram-label" x="${cx}" y="${
      cy - 30
    }" text-anchor="middle">${title}</text>${shape}${value}</g>`,
  };
}

function schematicWire(x1: number, y1: number, x2: number, y2: number, planned = false) {
  return `<path class="diagram-line${planned ? ' diagram-planned' : ''}" d="M${x1} ${y1}L${x2} ${y2}"/>`;
}

function drawSchematicEdge(
  edge: SchematicEdge,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  reverse: boolean,
  plannedKeys: Set<string>
) {
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const leftKey = reverse ? edge.bKey : edge.aKey;
  const rightKey = reverse ? edge.aKey : edge.bKey;
  const leftPlan = plannedKeys.has(leftKey);
  const rightPlan = plannedKeys.has(rightKey);
  const symbol = schematicGlyph(edge, cx, cy, reverse, leftPlan, rightPlan);
  return (
    schematicWire(x1, y1, cx - symbol.half, cy, leftPlan) +
    symbol.html +
    schematicWire(cx + symbol.half, cy, x2, y2, rightPlan)
  );
}

function orderedPath(start: string, finish: string, adjacency: Map<string, SchematicEdge[]>) {
  const paths: { edge: SchematicEdge; reverse: boolean }[][] = [];
  const used = new Set<string>();
  (adjacency.get(start) || []).forEach((first) => {
    if (used.has(first.id)) return;
    const path: { edge: SchematicEdge; reverse: boolean }[] = [];
    let edge: SchematicEdge | undefined = first;
    let node = start;
    let guard = 0;
    while (edge && guard++ < 100) {
      if (used.has(edge.id)) break;
      used.add(edge.id);
      path.push({ edge, reverse: node === edge.nodeB });
      node = node === edge.nodeA ? edge.nodeB : edge.nodeA;
      if (node === finish) {
        paths.push(path);
        break;
      }
      const next = (adjacency.get(node) || []).filter((e) => e.id !== edge!.id && !used.has(e.id));
      if (next.length !== 1) break;
      edge = next[0];
    }
  });
  return paths;
}

function layoutCircuit(component: GraphComponent, baseY: number, width: number, plannedKeys: Set<string>) {
  const { edges, nodes, adjacency } = component;
  const degree = new Map(nodes.map((n) => [n, (adjacency.get(n) || []).length]));
  const junctions = nodes.filter((n) => (degree.get(n) || 0) >= 3);
  const parts: string[] = [];
  const isCycle = edges.length === nodes.length && nodes.every((n) => degree.get(n) === 2);

  if (isCycle && edges.length > 0) {
    const order: { edge: SchematicEdge; reverse: boolean }[] = [];
    const used = new Set<string>();
    let node = edges[0].nodeA;
    const start = node;
    let edge: SchematicEdge | undefined = edges[0];
    let guard = 0;
    while (edge && guard++ <= edges.length) {
      if (used.has(edge.id)) break;
      const reverse = node === edge.nodeB;
      order.push({ edge, reverse });
      used.add(edge.id);
      node = reverse ? edge.nodeA : edge.nodeB;
      if (node === start) break;
      edge = (adjacency.get(node) || []).find((e) => !used.has(e.id));
    }
    if (order.length === edges.length) {
      const y = baseY + 64;
      const x0 = 110;
      const x1 = width - 110;
      const step = (x1 - x0) / order.length;
      order.forEach((p, i) =>
        parts.push(drawSchematicEdge(p.edge, x0 + i * step, y, x0 + (i + 1) * step, y, p.reverse, plannedKeys))
      );
      const first = order[0];
      const last = order[order.length - 1];
      const returnPlanned =
        plannedKeys.has(first.reverse ? first.edge.bKey : first.edge.aKey) ||
        plannedKeys.has(last.reverse ? last.edge.aKey : last.edge.bKey);
      parts.push(`<path class="diagram-line${returnPlanned ? ' diagram-planned' : ''}" d="M${x1} ${y}V${y + 76}H${x0}V${y}"/>`);
      return { html: parts.join(''), height: 170 };
    }
  }

  if (junctions.length === 2) {
    const paths = orderedPath(junctions[0], junctions[1], adjacency);
    if (paths.length >= 2 && paths.reduce((sum, p) => sum + p.length, 0) === edges.length) {
      const x0 = 105;
      const x1 = width - 105;
      const top = baseY + 60;
      const row = 118;
      const bottom = top + (paths.length - 1) * row;
      const plannedAt = (node: string) =>
        edges.some((e) => (e.nodeA === node && plannedKeys.has(e.aKey)) || (e.nodeB === node && plannedKeys.has(e.bKey)));
      parts.push(
        `<path class="diagram-line${plannedAt(junctions[0]) ? ' diagram-planned' : ''}" d="M${x0} ${top}V${bottom}"/><path class="diagram-line${
          plannedAt(junctions[1]) ? ' diagram-planned' : ''
        }" d="M${x1} ${top}V${bottom}"/>`
      );
      paths.forEach((path, ri) => {
        const y = top + ri * row;
        const step = (x1 - x0) / path.length;
        path.forEach((p, i) =>
          parts.push(drawSchematicEdge(p.edge, x0 + i * step, y, x0 + (i + 1) * step, y, p.reverse, plannedKeys))
        );
        parts.push(
          `<circle class="diagram-node" cx="${x0}" cy="${y}" r="5"/><circle class="diagram-node" cx="${x1}" cy="${y}" r="5"/>`
        );
      });
      parts.push(
        `<text class="diagram-small" x="${x0}" y="${top - 18}" text-anchor="middle">a</text><text class="diagram-small" x="${x1}" y="${
          top - 18
        }" text-anchor="middle">b</text>`
      );
      return { html: parts.join(''), height: Math.max(150, bottom - baseY + 80) };
    }
  }

  if (!junctions.length) {
    const start = nodes.find((n) => degree.get(n) === 1);
    if (start) {
      const order: { edge: SchematicEdge; reverse: boolean }[] = [];
      const used = new Set<string>();
      let node = start;
      let edge = (adjacency.get(node) || [])[0];
      let guard = 0;
      while (edge && guard++ <= edges.length && !used.has(edge.id)) {
        const reverse = node === edge.nodeB;
        order.push({ edge, reverse });
        used.add(edge.id);
        node = reverse ? edge.nodeA : edge.nodeB;
        edge = (adjacency.get(node) || []).find((e) => !used.has(e.id))!;
      }
      if (order.length === edges.length) {
        const y = baseY + 64;
        const x0 = 110;
        const x1 = width - 110;
        const step = (x1 - x0) / order.length;
        order.forEach((p, i) =>
          parts.push(drawSchematicEdge(p.edge, x0 + i * step, y, x0 + (i + 1) * step, y, p.reverse, plannedKeys))
        );
        parts.push(
          `<circle class="diagram-open" cx="${x0}" cy="${y}" r="5"/><circle class="diagram-open" cx="${x1}" cy="${y}" r="5"/>`
        );
        return { html: parts.join(''), height: 150 };
      }
    }
  }

  const root =
    nodes.find((n) => degree.get(n) === 1) ||
    nodes.reduce((best, n) => ((degree.get(n) || 0) > (degree.get(best) || 0) ? n : best), nodes[0]);
  const levels = new Map<string, number>([[root, 0]]);
  const queue = [root];
  while (queue.length) {
    const node = queue.shift()!;
    (adjacency.get(node) || []).forEach((edge) => {
      const next = node === edge.nodeA ? edge.nodeB : edge.nodeA;
      if (!levels.has(next)) {
        levels.set(next, (levels.get(node) || 0) + 1);
        queue.push(next);
      }
    });
  }
  const maxLevel = Math.max(1, ...levels.values());
  const layers = new Map<number, string[]>();
  nodes.forEach((n) => {
    const level = levels.get(n) || 0;
    if (!layers.has(level)) layers.set(level, []);
    layers.get(level)!.push(n);
  });
  const rowGap = 115;
  const height = Math.max(200, ...Array.from(layers.values(), (layer) => layer.length * rowGap)) + 60;
  const x0 = 95;
  const x1 = width - 95;
  const cx0 = baseY + height / 2;
  const loc = new Map<string, { x: number; y: number }>();
  layers.forEach((layer, level) => {
    const stepX = (x1 - x0) / maxLevel;
    const x = x0 + stepX * level;
    layer.forEach((node, i) => loc.set(node, { x, y: cx0 + (i - (layer.length - 1) / 2) * rowGap }));
  });
  const groups = new Map<string, SchematicEdge[]>();
  edges.forEach((edge) => {
    const key = [edge.nodeA, edge.nodeB].sort().join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(edge);
  });
  groups.forEach((group) =>
    group.forEach((edge, i) => {
      const a = loc.get(edge.nodeA)!;
      const b = loc.get(edge.nodeB)!;
      if (edge.nodeA === edge.nodeB) return;
      const reverse = a.x > b.x;
      const left = reverse ? b : a;
      const right = reverse ? a : b;
      const leftKey = reverse ? edge.bKey : edge.aKey;
      const rightKey = reverse ? edge.aKey : edge.bKey;
      const centerX = (left.x + right.x) / 2;
      const offset = (i - (group.length - 1) / 2) * 42;
      const cy = (left.y + right.y) / 2 + offset;
      const leftPlan = plannedKeys.has(leftKey);
      const rightPlan = plannedKeys.has(rightKey);
      const glyph = schematicGlyph(edge, centerX, cy, reverse, leftPlan, rightPlan);
      const leftPort = centerX - glyph.half;
      const rightPort = centerX + glyph.half;
      parts.push(
        `<path class="diagram-line${plannedKeys.has(leftKey) ? ' diagram-planned' : ''}" d="M${left.x} ${left.y}H${leftPort}V${cy}"/>`
      );
      parts.push(glyph.html);
      parts.push(
        `<path class="diagram-line${plannedKeys.has(rightKey) ? ' diagram-planned' : ''}" d="M${rightPort} ${cy}V${right.y}H${right.x}"/>`
      );
    })
  );
  nodes.forEach((node, i) => {
    const p = loc.get(node)!;
    const junction = (degree.get(node) || 0) > 2;
    parts.push(
      `<circle class="${junction ? 'diagram-node' : 'diagram-open'}" cx="${p.x}" cy="${p.y}" r="${junction ? 5 : 4}"/>${
        junction
          ? `<text class="diagram-small" x="${p.x}" y="${p.y - 9}" text-anchor="middle">${String.fromCharCode(
              97 + i
            )}</text>`
          : ''
      }`
    );
  });
  return { html: parts.join(''), height: height + 25 };
}

export function buildSchematicSVG(
  items: LabItem[],
  wires: LabWire[],
  queue: PlannedWire[],
  isGuided: boolean,
  params: CustomLabParams
): { svgHtml: string | null; noteText: string; width: number; height: number } {
  const electrical = items.filter((it) => getTermList(it).length > 0);
  const otherCount = items.length - electrical.length;
  const actual = wires.map((w) => ({ a: w.a, b: w.b, planned: false }));
  const hasWire = (a: string, b: string) => actual.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
  const planned: { a: string; b: string; planned: boolean }[] = [];

  if (isGuided) {
    queue.forEach((q) => {
      if (!hasWire(q.a, q.b)) planned.push({ a: q.a, b: q.b, planned: true });
    });
  }

  const total = actual.length + planned.length;
  const noteText =
    (total
      ? `${actual.length} kết nối đã mắc${planned.length ? ` · ${planned.length} kết nối gợi ý nét đứt` : ''}${
          otherCount ? ` · ${otherCount} dụng cụ quan sát từ trường` : ''
        }`
      : `${
          electrical.length
            ? 'Chưa có dây nối. Các dụng cụ đang hiển thị với hai đầu cực mở.'
            : 'Chưa có dụng cụ điện trên bàn thí nghiệm.'
        }${otherCount ? ` Có thêm ${otherCount} dụng cụ quan sát.` : ''}`) +
    ' (Nét liền: dây đã nối · Nét đứt cam: gợi ý nối dây)';

  if (!electrical.length) {
    return { svgHtml: null, noteText, width: 1000, height: 150 };
  }

  const plannedKeys = new Set(planned.flatMap((w) => [w.a, w.b]));
  const allTerms = new Set<string>();
  electrical.forEach((it) => getTermList(it).forEach((t) => allTerms.add(`${it.id}:${t.k}`)));
  const parent = new Map(Array.from(allTerms, (key) => [key, key]));
  const find = (key: string): string => {
    let root = key;
    while (parent.get(root) !== root) root = parent.get(root)!;
    while (parent.get(key) !== key) {
      const next = parent.get(key)!;
      parent.set(key, root);
      key = next;
    }
    return root;
  };
  const union = (a: string, b: string) => {
    if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b));
  };

  const positiveMeters = new Map<number, string>();
  electrical.forEach((it) => {
    if (it.type === 'amm' || it.type === 'vol') {
      const prefix = `${it.id}:`;
      const connected = [...actual, ...planned].flatMap((w) => [w.a, w.b]).filter((k) => k.startsWith(prefix));
      const positive =
        connected.find((k) => k === `${prefix}p2`) ||
        connected.find((k) => k === `${prefix}p1`) ||
        `${prefix}${it.range === 1 ? 'p2' : 'p1'}`;
      positiveMeters.set(it.id, positive.slice(prefix.length));
      union(`${prefix}p1`, `${prefix}p2`);
    }
  });

  [...actual, ...planned].forEach((w) => union(w.a, w.b));

  const R0 = params.wireR || 0.25;
  const edges: SchematicEdge[] = [];
  electrical.forEach((it) => {
    const terms = getTermList(it);
    const make = (a: string, b: string, symbolType: string = it.type, label = getLabelOf(it), value = '') => {
      const redTerm = terms.find((t) => t.col === 'red');
      const positiveKey =
        it.type === 'pin' && redTerm
          ? `${it.id}:${redTerm.k}`
          : it.type === 'amm' || it.type === 'vol'
          ? `${it.id}:${positiveMeters.get(it.id)}`
          : null;
      edges.push({
        id: `${it.id}-${edges.length}`,
        it,
        symbolType,
        label,
        name: DEVICE_SPECS[it.type].name,
        value,
        aKey: `${it.id}:${a}`,
        bKey: `${it.id}:${b}`,
        positiveKey,
        nodeA: find(`${it.id}:${a}`),
        nodeB: find(`${it.id}:${b}`),
      });
    };

    if (it.type === 'dayR') {
      const pos = it.pos ?? 20;
      make('a', 'c', 'res', `${getLabelOf(it)} · AC`, `${fmtNum(R0 * pos, 1)} Ω`);
      make('c', 'b', 'res', `${getLabelOf(it)} · CB`, `${fmtNum(R0 * (100 - pos), 1)} Ω`);
    } else if (it.type === 'amm' || it.type === 'vol') {
      make('n', positiveMeters.get(it.id) || 'p1');
    } else if (terms.length >= 2) {
      make(terms[0].k, terms[terms.length - 1].k, undefined, undefined, it.type === 'res' ? `${fmtNum(it.R, 1)} Ω` : '');
    }
  });

  const adjacency = new Map<string, SchematicEdge[]>();
  const add = (node: string, edge: SchematicEdge) => {
    if (!adjacency.has(node)) adjacency.set(node, []);
    adjacency.get(node)!.push(edge);
  };
  edges.forEach((edge) => {
    add(edge.nodeA, edge);
    add(edge.nodeB, edge);
  });

  const components: GraphComponent[] = [];
  const seen = new Set<string>();
  edges.forEach((edge) => {
    if (seen.has(edge.id)) return;
    const q = [edge.nodeA];
    const nodes = new Set<string>();
    const partEdges = new Map<string, SchematicEdge>();
    while (q.length) {
      const node = q.pop()!;
      if (nodes.has(node)) continue;
      nodes.add(node);
      (adjacency.get(node) || []).forEach((e) => {
        partEdges.set(e.id, e);
        if (!nodes.has(e.nodeA)) q.push(e.nodeA);
        if (!nodes.has(e.nodeB)) q.push(e.nodeB);
      });
    }
    partEdges.forEach((e) => seen.add(e.id));
    components.push({ edges: [...partEdges.values()], nodes: [...nodes], adjacency });
  });

  const maxPath = Math.max(1, ...components.map((c) => c.edges.length));
  const width = Math.max(1000, maxPath * 105 + 250);
  let y = 30;
  let html = '';
  components.forEach((component) => {
    const layout = layoutCircuit(component, y, width, plannedKeys);
    html += layout.html;
    y += layout.height + 28;
  });
  const height = Math.max(150, y);

  return { svgHtml: html, noteText, width, height };
}
