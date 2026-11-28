import assert from 'node:assert/strict';
import { solveCircuit } from '../src/modules/electromagnetism/engine/NodalSolver.ts';
import { traceOpticsScene } from '../src/modules/optics/engine/RayTracer2D.ts';
import { createInitialMechanicsState, stepMechanicsRK4 } from '../src/modules/mechanics/engine/MechanicsEngine.ts';
import type { CustomLabParams, LabItem, LabWire } from '../src/core/types/lab.ts';

const defaultParams: CustomLabParams = {
  voltage: 9,
  r1: 8,
  r2: 12,
  wireR: 0.25,
  wireLength: 100,
  forceLength: 0.2,
  turns: 8,
  field: 0.5,
};

// 1. Test DC Nodal Solver
const items: LabItem[] = [
  { id: 1, type: 'pin', x: 0, y: 0 },
  { id: 2, type: 'pin', x: 100, y: 0 },
  { id: 3, type: 'sw', x: 200, y: 0, closed: true },
  { id: 4, type: 'bulb', x: 300, y: 0, R: 8 },
  { id: 5, type: 'bulb', x: 400, y: 0, R: 12 },
];
const wires: LabWire[] = [
  { id: 10, a: '1:r', b: '2:l' },
  { id: 11, a: '2:r', b: '3:a' },
  { id: 12, a: '3:b', b: '4:a' },
  { id: 13, a: '4:b', b: '5:a' },
  { id: 14, a: '5:b', b: '1:l' },
];
const sim = solveCircuit(items, wires, defaultParams, false);
const expectedI = 18 / 20.6;
assert.ok(Math.abs((sim.res[4].I || 0) - expectedI) < 1e-4, 'Series bulb 1 current matches Ohm law');
assert.ok(Math.abs((sim.res[5].I || 0) - expectedI) < 1e-4, 'Series bulb 2 current matches Ohm law');
console.log('✓ [PASS] Electromagnetism NodalSolver: DC Series & Internal Resistance verified');

// 2. Test 2D Optics Ray-Tracer
const segments = traceOpticsScene([
  { id: 1, type: 'laser', x: 100, y: 200, angle: 0, label: 'Laser' },
  { id: 2, type: 'convexLens', x: 400, y: 260, angle: 0, label: 'Lens', focalLength: 150, height: 180 },
]);
assert.equal(segments.length, 2, 'Laser ray splits into 2 segments across convex lens');
assert.ok(segments[1].y2 > segments[1].y1, 'Convex lens refracts off-axis parallel ray toward focal point');
console.log('✓ [PASS] Optics RayTracer2D: Thin lens convergence & refraction verified');

// 3. Test Mechanics RK4 Solver
const mechParams = {
  lengthM: 1.5,
  initAngleDeg: 30,
  damping: 0,
  v0: 20,
  launchAngleDeg: 45,
  inclineAngleDeg: 30,
  frictionMu: 0,
  massKg: 1.0,
  gravity: 9.81,
};
let st = createInitialMechanicsState('pendulum', mechParams);
const e0 = st.ke + st.pe;
for (let i = 0; i < 60; i++) {
  st = stepMechanicsRK4('pendulum', st, mechParams, 0.01);
}
const e1 = st.ke + st.pe;
assert.ok(Math.abs(e1 - e0) < 0.02, 'RK4 Pendulum conserves total mechanical energy');
console.log('✓ [PASS] Mechanics RK4 Engine: Energy conservation verified');
