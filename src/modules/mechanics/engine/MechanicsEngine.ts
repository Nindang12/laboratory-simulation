export type MechanicsScenarioId = 'pendulum' | 'projectile' | 'incline';

export interface MechanicsParams {
  // Pendulum
  lengthM: number; // 0.5 to 2.5 m
  initAngleDeg: number; // 5 to 60 deg
  damping: number; // 0 to 0.15
  // Projectile
  v0: number; // 10 to 35 m/s
  launchAngleDeg: number; // 15 to 80 deg
  // Incline
  inclineAngleDeg: number; // 10 to 50 deg
  frictionMu: number; // 0 to 0.5
  massKg: number; // 0.5 to 5 kg
  // Universal
  gravity: number; // 9.81 m/s^2
}

export interface MechanicsState {
  t: number;
  // Pendulum
  theta: number; // rad
  omega: number; // rad/s
  // Projectile
  px: number;
  py: number;
  vx: number;
  vy: number;
  trail: [number, number][];
  // Incline
  s: number; // displacement along slope (m)
  vSlope: number; // m/s
  aSlope: number; // m/s^2
  // Energies
  ke: number;
  pe: number;
}

export function createInitialMechanicsState(scenario: MechanicsScenarioId, p: MechanicsParams): MechanicsState {
  const rad = (p.initAngleDeg * Math.PI) / 180;
  const launchRad = (p.launchAngleDeg * Math.PI) / 180;
  const incRad = (p.inclineAngleDeg * Math.PI) / 180;
  const aNet = Math.max(0, p.gravity * (Math.sin(incRad) - p.frictionMu * Math.cos(incRad)));

  if (scenario === 'pendulum') {
    const h = p.lengthM * (1 - Math.cos(rad));
    return {
      t: 0,
      theta: rad,
      omega: 0,
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      trail: [],
      s: 0,
      vSlope: 0,
      aSlope: 0,
      ke: 0,
      pe: p.massKg * p.gravity * h,
    };
  }
  if (scenario === 'projectile') {
    const vx = p.v0 * Math.cos(launchRad);
    const vy = p.v0 * Math.sin(launchRad);
    return {
      t: 0,
      theta: 0,
      omega: 0,
      px: 0,
      py: 0,
      vx,
      vy,
      trail: [[0, 0]],
      s: 0,
      vSlope: 0,
      aSlope: 0,
      ke: 0.5 * p.massKg * p.v0 * p.v0,
      pe: 0,
    };
  }
  const hMax = 4.0 * Math.sin(incRad);
  return {
    t: 0,
    theta: 0,
    omega: 0,
    px: 0,
    py: 0,
    vx: 0,
    vy: 0,
    trail: [],
    s: 0,
    vSlope: 0,
    aSlope: aNet,
    ke: 0,
    pe: p.massKg * p.gravity * hMax,
  };
}

export function stepMechanicsRK4(
  scenario: MechanicsScenarioId,
  state: MechanicsState,
  p: MechanicsParams,
  dt: number
): MechanicsState {
  const t = state.t + dt;

  if (scenario === 'pendulum') {
    // RK4 for d(theta)/dt = omega, d(omega)/dt = -(g/L)*sin(theta) - b*omega
    const accel = (th: number, om: number) => -(p.gravity / p.lengthM) * Math.sin(th) - p.damping * om;

    const k1_th = state.omega;
    const k1_om = accel(state.theta, state.omega);

    const k2_th = state.omega + 0.5 * dt * k1_om;
    const k2_om = accel(state.theta + 0.5 * dt * k1_th, state.omega + 0.5 * dt * k1_om);

    const k3_th = state.omega + 0.5 * dt * k2_om;
    const k3_om = accel(state.theta + 0.5 * dt * k2_th, state.omega + 0.5 * dt * k2_om);

    const k4_th = state.omega + dt * k3_om;
    const k4_om = accel(state.theta + dt * k3_th, state.omega + dt * k3_om);

    const theta = state.theta + (dt / 6) * (k1_th + 2 * k2_th + 2 * k3_th + k4_th);
    const omega = state.omega + (dt / 6) * (k1_om + 2 * k2_om + 2 * k3_om + k4_om);

    const v = Math.abs(omega * p.lengthM);
    const h = p.lengthM * (1 - Math.cos(theta));
    return {
      ...state,
      t,
      theta,
      omega,
      ke: 0.5 * p.massKg * v * v,
      pe: p.massKg * p.gravity * h,
    };
  }

  if (scenario === 'projectile') {
    if (state.py < 0 && state.t > 0.05) {
      return state; // landed
    }
    const px = state.px + state.vx * dt;
    let py = state.py + state.vy * dt - 0.5 * p.gravity * dt * dt;
    let vy = state.vy - p.gravity * dt;
    let vx = state.vx;
    if (py <= 0 && t > 0.05) {
      py = 0;
      vx = 0;
      vy = 0;
    }
    const vSq = vx * vx + vy * vy;
    const trail =
      state.trail.length === 0 || Math.hypot(px - state.trail[state.trail.length - 1][0], py - state.trail[state.trail.length - 1][1]) > 1.2
        ? [...state.trail.slice(-140), [px, py] as [number, number]]
        : state.trail;

    return {
      ...state,
      t,
      px,
      py,
      vx,
      vy,
      trail,
      ke: 0.5 * p.massKg * vSq,
      pe: p.massKg * p.gravity * Math.max(0, py),
    };
  }

  // Incline
  const incRad = (p.inclineAngleDeg * Math.PI) / 180;
  const aNet = Math.max(0, p.gravity * (Math.sin(incRad) - p.frictionMu * Math.cos(incRad)));
  const maxS = 4.0; // 4 meters ramp
  if (state.s >= maxS) {
    return { ...state, aSlope: aNet };
  }
  const vSlope = state.vSlope + aNet * dt;
  const s = Math.min(maxS, state.s + state.vSlope * dt + 0.5 * aNet * dt * dt);
  const h = (maxS - s) * Math.sin(incRad);
  return {
    ...state,
    t,
    s,
    vSlope: s >= maxS ? 0 : vSlope,
    aSlope: aNet,
    ke: 0.5 * p.massKg * vSlope * vSlope,
    pe: p.massKg * p.gravity * Math.max(0, h),
  };
}
