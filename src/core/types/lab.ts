export type PhysicsDomainId = 'electromagnetism' | 'optics' | 'mechanics' | 'thermodynamics' | 'waves';

export type LabMode = 'guided' | 'sandbox';

export type DeviceType =
  | 'pin'
  | 'bulb'
  | 'res'
  | 'sw'
  | 'amm'
  | 'vol'
  | 'dayR'
  | 'coil'
  | 'eCore'
  | 'uMag'
  | 'compass'
  | 'bar'
  | 'kit'
  | 'railMotor';

export interface TerminalSpec {
  k: string;
  x: number;
  y: number;
  col: 'red' | 'black';
  lab?: string;
}

export interface LabItem {
  id: number;
  type: DeviceType;
  x: number;
  y: number;
  angle?: number; // Rotation angle in degrees (-180 to 180)
  tag?: string;
  label?: string;
  R?: number;
  closed?: boolean;
  flip?: boolean;
  range?: number | null;
  pos?: number;
  core?: boolean;
  turns?: number;
  // Transient visual animation props
  nf?: number;
  ang?: number;
  dy?: number;
}

export interface LabWire {
  id: number;
  a: string; // `${itemId}:${terminalKey}`
  b: string;
  // Custom midpoint offset (dx, dy) relative to the natural chord midpoint for stretching/bending the wire
  cx?: number;
  cy?: number;
}

export interface PlannedWire {
  a: string;
  b: string;
  cap: string;
}

export interface SimDeviceResult {
  I?: number;
  I2?: number;
  P?: number;
  V_drop?: number;
  v?: number;
  rg?: number;
  max?: number | null;
  unit?: 'A' | 'V';
  over?: boolean;
}

export interface SimWarning {
  c: 'ok' | 'warn' | 'bad';
  t: string;
}

export interface SimulationOutput {
  res: Record<number, SimDeviceResult>;
  warn: SimWarning[];
  wired: Set<string>;
  nodeVoltages: Record<string, number>;
}

export interface CustomLabParams {
  voltage: number;
  r1: number;
  r2: number;
  wireR: number;
  wireLength: number;
  forceLength: number;
  turns: number;
  field: number;
}

export interface DataTableRow {
  cells: (string | number)[];
  key?: string | number;
}

export interface VerdictResult {
  ok: boolean;
  html: string;
}

export interface StepBuilderContext {
  add: (type: DeviceType, x: number, y: number, props?: Partial<LabItem>) => LabItem;
  wire: (a: LabItem, ka: string, b: LabItem, kb: string, cap: string) => void;
}

export interface ExperimentStep {
  t: string;
  d: string;
  build: ((ctx: StepBuilderContext) => void) | null;
  rec?: () => { err?: string; cells?: (string | number)[]; S?: Record<string, number>; key?: string | number; pt?: [number, number] };
  acts?: { label: string; fn: () => void }[];
}

export interface ExperimentConfig {
  id: string;
  name: string;
  source: string;
  prompt: string;
  analysis: string[];
  knowledge: string[];
  goal: string;
  cols: string[];
  sampleStep: number;
  rule?: string;
  steps: ExperimentStep[];
  verdict: (S: Record<string, number>, rows: (string | number)[][], pts: [number, number][]) => VerdictResult | null;
}

export interface SandboxPreset {
  id: string;
  title: string;
  badge: string;
  description: string;
  build: (ctx: StepBuilderContext) => void;
  autoCloseSwitches?: boolean;
}
