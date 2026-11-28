import { describe, expect, it } from 'vitest';
import { solveCircuit } from '../src/modules/electromagnetism/engine/NodalSolver';
import { traceOpticsScene } from '../src/modules/optics/engine/RayTracer2D';
import { createInitialMechanicsState, stepMechanicsRK4 } from '../src/modules/mechanics/engine/MechanicsEngine';
import { CustomLabParams, LabItem, LabWire } from '../src/core/types/lab';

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

describe('Physics Engine Verification', () => {
  it('solves DC series circuit accurately (2 pins of 9V + R1=8Ω + R2=12Ω)', () => {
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
    // Total voltage = 18V, R_total = 8 + 12 + 0.3*2 (internal pin resistance) = 20.6 Ω
    const expectedI = 18 / 20.6;
    expect(sim.res[4].I).toBeCloseTo(expectedI, 2);
    expect(sim.res[5].I).toBeCloseTo(expectedI, 2);
  });

  it('traces rays through a convex lens to converge toward the optical axis', () => {
    const segments = traceOpticsScene([
      { id: 1, type: 'laser', x: 100, y: 200, angle: 0, label: 'Laser' },
      { id: 2, type: 'convexLens', x: 400, y: 260, angle: 0, label: 'Lens', focalLength: 150, height: 180 },
    ]);
    expect(segments.length).toBe(2);
    // Second segment must bend downward toward y = 260
    expect(segments[1].y2).toBeGreaterThan(segments[1].y1);
  });

  it('integrates simple pendulum motion with RK4 conserving mechanical energy', () => {
    const p = {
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
    let st = createInitialMechanicsState('pendulum', p);
    const e0 = st.ke + st.pe;
    for (let i = 0; i < 50; i++) {
      st = stepMechanicsRK4('pendulum', st, p, 0.01);
    }
    const e1 = st.ke + st.pe;
    expect(Math.abs(e1 - e0)).toBeLessThan(0.05);
  });
});
