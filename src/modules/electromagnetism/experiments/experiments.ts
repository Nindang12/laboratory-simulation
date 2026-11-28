import {
  CustomLabParams,
  DeviceType,
  ExperimentConfig,
  LabItem,
  SandboxPreset,
  SimDeviceResult,
  StepBuilderContext,
} from '../../../core/types/lab';
import {
  barInteraction,
  DEVICE_SPECS,
  fmtNum,
  railMotorState,
} from '../engine/NodalSolver';

export interface ExperimentRuntimeAccess {
  getItems: () => LabItem[];
  getSimRes: (id: number) => SimDeviceResult | undefined;
  getSimOutput: () => any;
  getParams: () => CustomLabParams;
  updateItem: (id: number, patch: Partial<LabItem>) => void;
  reverseAllPinsAndAmmeters: () => void;
}

export function createElectromagnetismExperiments(runtime: ExperimentRuntimeAccess): ExperimentConfig[] {
  const byTag = (tag: string) => runtime.getItems().find((it) => it.tag === tag);
  const rd = (tag: string) => {
    const it = byTag(tag);
    return it ? runtime.getSimRes(it.id) : undefined;
  };
  const rnd = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;
  const totalVoltage = () => {
    const p = runtime.getParams();
    const pins = runtime.getItems().filter((it) => it.type === 'pin').length;
    return p.voltage * Math.max(1, pins);
  };

  function chk(...ms: (SimDeviceResult | undefined)[]): string | null {
    for (const m of ms) {
      if (!m || m.rg == null || m.rg < 0 || m.v === undefined) {
        return 'Dụng cụ đo chưa được nối vào mạch (dùng nút "Nối dây" hoặc tự kéo dây).';
      }
      if (m.v < -0.004) {
        return 'Có dụng cụ đo bị mắc ngược cực. Hãy đảo hai đầu dây trên đồng hồ.';
      }
      if (m.over) {
        return `Dụng cụ đo quá thang đang chọn: số đo ${fmtNum(Math.abs(m.v), m.unit === 'A' ? 2 : 1)} ${
          m.unit
        } vượt thang ${fmtNum(m.max, 0)} ${m.unit}. Hãy chuyển sang chốt thang cao hơn.`;
      }
    }
    const a = ms.find((m) => m && m.unit === 'A');
    if (a && a.v !== undefined && Math.abs(a.v) < 0.004) {
      return 'Chưa có dòng điện: hãy đóng công tắc K (bấm trực tiếp vào công tắc trên bàn).';
    }
    return null;
  }

  const recR = (label: string, key: string, Ut: string, It: string) => () => {
    const u = rd(Ut);
    const i = rd(It);
    const e = chk(u, i);
    if (e) return { err: e };
    const U = rnd(u!.v!, 2);
    const I = rnd(i!.v!, 3);
    const R = U / I;
    return {
      cells: [label, fmtNum(U, 2), fmtNum(I, 3), fmtNum(R, 2)],
      S: { [key]: R },
    };
  };

  function mk(c: StepBuilderContext, o: { A?: [number, number]; V?: [number, number]; At?: string } = {}) {
    const p1 = c.add('pin', 40, 590);
    const p2 = c.add('pin', 230, 590);
    const sw = c.add('sw', 430, 596, { tag: 'K' });
    const A = o.A ? c.add('amm', o.A[0], o.A[1], { tag: o.At || 'A' }) : undefined;
    const V = o.V ? c.add('vol', o.V[0], o.V[1], { tag: 'V' }) : undefined;
    return { p1, p2, sw, A, V };
  }

  function pw(c: StepBuilderContext, s: ReturnType<typeof mk>) {
    const p = runtime.getParams();
    c.wire(s.p1, 'r', s.p2, 'l', `Nối tiếp hai pin ${fmtNum(p.voltage, 1)} V mỗi pin: tổng ${fmtNum(p.voltage * 2, 1)} V`);
    c.wire(s.p2, 'r', s.sw, 'a', 'Cực (+) bộ pin → chốt trái công tắc K');
  }

  function single(c: StepBuilderContext, tag: string, R: number) {
    const s = mk(c, { A: [560, 440], V: [800, 350] });
    const D = c.add('bulb', 800, 590, { tag, R });
    pw(c, s);
    c.wire(s.sw, 'b', s.A!, 'p1', 'Công tắc K → chốt dương của ampe kế (chọn thang phù hợp)');
    c.wire(s.A!, 'n', D, 'a', 'Chốt (−) ampe kế → một đầu đèn');
    c.wire(D, 'b', s.p1, 'l', 'Đầu kia của đèn → cực (−) bộ pin (mạch kín)');
    c.wire(s.V!, 'p1', D, 'a', 'Chốt dương vôn kế (chọn thang phù hợp) → đầu đèn phía dương');
    c.wire(s.V!, 'n', D, 'b', 'Chốt (−) vôn kế → đầu còn lại của đèn');
  }

  function serial(c: StepBuilderContext) {
    const p = runtime.getParams();
    const s = mk(c, { A: [560, 440], V: [800, 350] });
    const D1 = c.add('bulb', 780, 590, { tag: 'Đ1', R: p.r1 });
    const D2 = c.add('bulb', 930, 590, { tag: 'Đ2', R: p.r2 });
    pw(c, s);
    c.wire(s.sw, 'b', s.A!, 'p1', 'Công tắc K → chốt dương ampe kế (chọn thang phù hợp)');
    c.wire(s.A!, 'n', D1, 'a', 'Ampe kế → đèn Đ1');
    c.wire(D1, 'b', D2, 'a', 'Đ1 → Đ2 (nối tiếp, chung một dòng điện)');
    c.wire(D2, 'b', s.p1, 'l', 'Đ2 → cực (−) bộ pin');
    c.wire(s.V!, 'p1', D1, 'a', 'Vôn kế (chốt dương) → đầu vào của Đ1');
    c.wire(s.V!, 'n', D2, 'b', 'Vôn kế (−) → đầu ra của Đ2: đo hiệu điện thế cả hai đèn');
  }

  function parallel(c: StepBuilderContext) {
    const p = runtime.getParams();
    const s = mk(c, { A: [560, 440], V: [900, 250] });
    const D1 = c.add('bulb', 800, 520, { tag: 'Đ1', R: p.r1 });
    const D2 = c.add('bulb', 800, 625, { tag: 'Đ2', R: p.r2 });
    pw(c, s);
    c.wire(s.sw, 'b', s.A!, 'p1', 'Công tắc K → chốt dương ampe kế (đo dòng mạch chính)');
    c.wire(s.A!, 'n', D1, 'a', 'Ampe kế → đầu vào Đ1');
    c.wire(s.A!, 'n', D2, 'a', 'Ampe kế → đầu vào Đ2 (hai đèn song song)');
    c.wire(D1, 'b', s.p1, 'l', 'Đầu ra Đ1 → cực (−) bộ pin');
    c.wire(D2, 'b', s.p1, 'l', 'Đầu ra Đ2 → cực (−) bộ pin');
    c.wire(s.V!, 'p1', D1, 'a', 'Vôn kế (chốt dương) → đầu vào nhánh song song');
    c.wire(s.V!, 'n', D1, 'b', 'Vôn kế (−) → đầu ra nhánh song song');
  }

  function kirch(c: StepBuilderContext) {
    const p = runtime.getParams();
    const s = mk(c, { A: [560, 430] });
    const A1 = c.add('amm', 790, 290, { tag: 'A1' });
    const A2 = c.add('amm', 790, 500, { tag: 'A2' });
    const D1 = c.add('bulb', 980, 330, { tag: 'Đ1', R: p.r1 });
    const D2 = c.add('bulb', 980, 560, { tag: 'Đ2', R: p.r2 });
    pw(c, s);
    c.wire(s.sw, 'b', s.A!, 'p1', 'Công tắc K → ampe kế A (đo dòng mạch chính I)');
    c.wire(s.A!, 'n', A1, 'p1', 'Ampe kế A → ampe kế A1 (nhánh 1)');
    c.wire(s.A!, 'n', A2, 'p1', 'Ampe kế A → ampe kế A2 (nhánh 2)');
    c.wire(A1, 'n', D1, 'a', 'A1 → Đ1');
    c.wire(A2, 'n', D2, 'a', 'A2 → Đ2');
    c.wire(D1, 'b', s.p1, 'l', 'Đ1 → cực (−) bộ pin');
    c.wire(D2, 'b', s.p1, 'l', 'Đ2 → cực (−) bộ pin');
  }

  function vser(c: StepBuilderContext, which: '1' | '2' | '12') {
    const p = runtime.getParams();
    const s = mk(c, { V: [800, 350] });
    const D1 = c.add('bulb', 780, 590, { tag: 'Đ1', R: p.r1 });
    const D2 = c.add('bulb', 930, 590, { tag: 'Đ2', R: p.r2 });
    pw(c, s);
    c.wire(s.sw, 'b', D1, 'a', 'Công tắc K → đèn Đ1');
    c.wire(D1, 'b', D2, 'a', 'Đ1 → Đ2 (nối tiếp)');
    c.wire(D2, 'b', s.p1, 'l', 'Đ2 → cực (−) bộ pin');
    const a: [LabItem, string] = which === '2' ? [D2, 'a'] : [D1, 'a'];
    const b: [LabItem, string] = which === '1' ? [D1, 'b'] : [D2, 'b'];
    c.wire(s.V!, 'p1', a[0], a[1], 'Vôn kế (chốt dương) → đầu phía dương của đoạn cần đo');
    c.wire(s.V!, 'n', b[0], b[1], 'Vôn kế (−) → đầu còn lại của đoạn cần đo');
  }

  function vrec(label: string, key: string) {
    const u = rd('V');
    const e = chk(u);
    if (e) return { err: e };
    if (Math.abs(u!.v!) < 0.03) return { err: 'Chưa có dòng điện: hãy đóng công tắc K.' };
    const U = rnd(u!.v!, 2);
    return { cells: [label, fmtNum(U, 2)], S: { [key]: U }, key: label };
  }

  function wireExp(c: StepBuilderContext) {
    const s = mk(c, { A: [500, 430], V: [760, 250] });
    const W = c.add('dayR', 720, 470, { tag: 'Dây' });
    pw(c, s);
    c.wire(s.sw, 'b', s.A!, 'p1', 'Công tắc K → chốt dương ampe kế');
    c.wire(s.A!, 'n', W, 'a', 'Ampe kế → đầu A của dây điện trở');
    c.wire(W, 'c', s.p1, 'l', 'Con chạy C → cực (−) bộ pin (đoạn AC có dòng điện chạy qua)');
    c.wire(s.V!, 'p1', W, 'a', 'Vôn kế (chốt dương) → đầu A');
    c.wire(s.V!, 'n', W, 'c', 'Vôn kế (−) → con chạy C: đo hiệu điện thế trên đoạn AC');
  }

  function coilExp(c: StepBuilderContext) {
    const s = mk(c);
    const co = c.add('coil', 520, 430, { turns: runtime.getParams().turns });
    pw(c, s);
    c.add('compass', 455, 443, { tag: 'L1' });
    c.add('bar', 770, 438, { tag: 'Nam châm', flip: true });
    c.wire(s.sw, 'b', co, 'a', 'Công tắc K → đầu A của cuộn dây');
    c.wire(co, 'b', s.p1, 'l', 'Đầu B của cuộn dây → cực (−) bộ pin');
  }

  function coilRec() {
    const items = runtime.getItems();
    const co = items.find((i) => i.type === 'coil');
    if (!co) return { err: 'Chưa có cuộn dây trên bàn.' };
    const r = runtime.getSimRes(co.id);
    const I = r?.I || 0;
    if (Math.abs(I) < 0.05) return { err: 'Chưa có dòng điện: hãy nối mạch kín và đóng công tắc K.' };

    const cx = co.x + 105;
    const cy = co.y + 42;
    let N: string | null = null;
    items
      .filter((i) => i.type === 'compass')
      .forEach((c) => {
        const px = c.x + 30;
        const py = c.y + 30;
        const tx = cx - px;
        const ty = cy - py;
        const ang = c.ang ?? -Math.PI / 2;
        const dot = Math.cos(ang) * tx + Math.sin(ang) * ty;
        if (dot < 0) {
          N = px < cx ? 'A' : 'B';
        }
      });

    const pred = I > 0 ? 'B' : 'A';
    const bar = items.find((i) => i.type === 'bar');
    const interaction = bar && barInteraction(bar, items, runtime.getSimOutput());
    return {
      cells: [
        I > 0 ? 'A → B' : 'B → A',
        N ? `Đầu ${N}` : 'Đầu ' + pred,
        `Đầu ${pred}`,
        (N || pred) === pred ? '✓' : '✗',
        interaction ? (interaction.attract ? 'Hút ←' : 'Đẩy →') : 'Đưa nam châm gần hơn',
      ],
      key: `${I > 0 ? 'AB' : 'BA'}_${bar?.flip ? 'F' : 'N'}`,
    };
  }

  function railMotorBench(c: StepBuilderContext) {
    mk(c, { A: [370, 380] });
    c.add('railMotor', 560, 340, { tag: 'Thanh sắt' });
  }

  function railMotorExp(c: StepBuilderContext) {
    const s = mk(c, { A: [370, 380] });
    const m = c.add('railMotor', 560, 340, { tag: 'Thanh sắt' });
    pw(c, s);
    c.wire(s.sw, 'b', s.A!, 'p2', 'Công tắc K → chốt 10 A của ampe kế');
    c.wire(s.A!, 'n', m, 'a', 'Ampe kế → đầu A của ray nhôm phía trên');
    c.wire(m, 'b', s.p1, 'l', 'Đầu B của ray phía dưới → cực (−) bộ pin');
  }

  function railMotorRec() {
    const items = runtime.getItems();
    const m = items.find((i) => i.type === 'railMotor');
    const r = m && runtime.getSimRes(m.id);
    const state = m && railMotorState(m, runtime.getSimOutput());
    if (!m) return { err: 'Chưa lắp thanh dẫn trượt và nam châm chữ U.' };
    if (!r || !r.I || Math.abs(r.I) < 0.05 || !state) {
      return { err: 'Chưa có dòng điện: hãy nối kín mạch và đóng khóa K.' };
    }
    const current = r.I > 0 ? 'trên → dưới' : 'dưới → trên';
    const field = m.flip ? '⊗ vào mặt giấy' : '⊙ ra khỏi mặt giấy';
    const force = state.toward ? '← về phía nam châm' : '→ ra xa nam châm';
    return {
      cells: [current, field, force, force],
      key: `${r.I > 0 ? 'down' : 'up'}_${Boolean(m.flip)}`,
    };
  }

  return [
    {
      id: 'exp-series-r',
      name: 'Điện trở tương đương – Mắc nối tiếp',
      source: 'Đề 1',
      prompt:
        'Thiết lập và tiến hành thí nghiệm kiểm chứng công thức tính điện trở tương đương khi mắc nối tiếp các điện trở. Gợi ý: Trước tiên xác định giá trị từng điện trở (ví dụ bóng đèn).',
      analysis: [
        'Đo riêng từng điện trở bằng R = U/I: ampe kế mắc nối tiếp, vôn kế mắc song song với phần tử.',
        'Mắc hai điện trở nối tiếp, đo U toàn đoạn và I; tính R_tđ đo = U/I.',
        'So sánh R_tđ đo với R₁ + R₂; giữ nguyên cấu hình và nguồn khi đo.',
      ],
      knowledge: [
        'Định luật Ôm: R = U/I.',
        'Mạch nối tiếp có cùng cường độ dòng điện; điện trở tương đương là R_tđ = R₁ + R₂.',
        'Ampe kế mắc nối tiếp, vôn kế mắc song song; chọn chốt/thang đo phù hợp.',
      ],
      goal: 'Kiểm chứng công thức R_tđ = R₁ + R₂ của đoạn mạch nối tiếp. Trước hết đo R của từng bóng đèn bằng R = U/I.',
      cols: ['Phép đo', 'U (V)', 'I (A)', 'R = U/I (Ω)'],
      sampleStep: 3,
      steps: [
        {
          t: 'Chuẩn bị dụng cụ',
          d: 'Nguồn pin, công tắc K, ampe kế, vôn kế, bóng đèn Đ1, Đ2 và dây nối. Chỉnh điện áp mỗi pin ở mục Thông số thí nghiệm.',
          build: (c) => {
            const p = runtime.getParams();
            mk(c, { A: [560, 440], V: [800, 350] });
            c.add('bulb', 800, 590, { tag: 'Đ1', R: p.r1 });
            c.add('bulb', 940, 590, { tag: 'Đ2', R: p.r2 });
          },
        },
        {
          t: 'Đo R₁ của đèn Đ1',
          d: 'Mắc ampe kế nối tiếp, vôn kế song song với đèn Đ1. Đóng K, đọc U và I rồi bấm "Ghi số liệu".',
          build: (c) => single(c, 'Đ1', runtime.getParams().r1),
          rec: recR('R₁ (đèn Đ1)', 'R1', 'V', 'A'),
        },
        {
          t: 'Đo R₂ của đèn Đ2',
          d: 'Thay Đ1 bằng Đ2, đóng công tắc K và ghi số liệu tương tự.',
          build: (c) => single(c, 'Đ2', runtime.getParams().r2),
          rec: recR('R₂ (đèn Đ2)', 'R2', 'V', 'A'),
        },
        {
          t: 'Mắc Đ1 nối tiếp Đ2',
          d: 'Mắc hai đèn nối tiếp, vôn kế đo cả hai đèn. Đóng K, ghi U, I rồi tính R_tđ = U/I.',
          build: serial,
          rec: recR('R_tđ (Đ1 nt Đ2)', 'Rs', 'V', 'A'),
        },
        {
          t: 'Kết luận',
          d: 'So sánh R_tđ đo được với tổng R₁ + R₂ trên bảng kết luận tự động.',
          build: null,
        },
      ],
      verdict: (S) => {
        if (S.R1 == null || S.R2 == null || S.Rs == null) return null;
        const sum = S.R1 + S.R2;
        const d = (Math.abs(S.Rs - sum) / sum) * 100;
        return {
          ok: d < 5,
          html: `R₁ + R₂ = ${fmtNum(S.R1)} + ${fmtNum(S.R2)} = <b>${fmtNum(sum)} Ω</b><br/>R_tđ (đo) = <b>${fmtNum(
            S.Rs
          )} Ω</b> · Sai lệch ${fmtNum(d, 1)}%<br/>${
            d < 5
              ? 'Trong giới hạn sai số cho phép, công thức <b>R_tđ = R₁ + R₂</b> đã được kiểm chứng.'
              : 'Độ lệch còn lớn, hãy kiểm tra và đo lại cẩn thận.'
          }`,
        };
      },
    },
    {
      id: 'exp-parallel-r',
      name: 'Điện trở tương đương – Mắc song song',
      source: 'Đề 2',
      prompt:
        'Thiết lập và tiến hành thí nghiệm kiểm chứng công thức tính điện trở tương đương khi mắc song song các điện trở.',
      analysis: [
        'Đo riêng R₁ và R₂ từ U/I trước khi ghép mạch.',
        'Mắc các điện trở vào cùng hai nút; đo U hai đầu cụm song song và I tổng mạch.',
        'Tính R_tđ = U/I, so sánh với R₁R₂/(R₁ + R₂).',
      ],
      knowledge: [
        'Mạch song song có cùng hiệu điện thế trên mỗi nhánh.',
        '1/R_tđ = 1/R₁ + 1/R₂; với hai nhánh, R_tđ = R₁R₂/(R₁ + R₂).',
        'Ampe kế đo dòng tổng phải mắc ở nhánh chính; vôn kế mắc song song với cụm tải.',
      ],
      goal: 'Kiểm chứng công thức 1/R_tđ = 1/R₁ + 1/R₂ của đoạn mạch mắc song song.',
      cols: ['Phép đo', 'U (V)', 'I (A)', 'R = U/I (Ω)'],
      sampleStep: 3,
      steps: [
        {
          t: 'Chuẩn bị dụng cụ',
          d: 'Nguồn pin, công tắc, ampe kế, vôn kế, đèn Đ1, Đ2.',
          build: (c) => {
            const p = runtime.getParams();
            mk(c, { A: [560, 440], V: [800, 350] });
            c.add('bulb', 800, 590, { tag: 'Đ1', R: p.r1 });
            c.add('bulb', 940, 590, { tag: 'Đ2', R: p.r2 });
          },
        },
        {
          t: 'Đo R₁ của đèn Đ1',
          d: 'Đóng K, ghi U, I của đèn Đ1.',
          build: (c) => single(c, 'Đ1', runtime.getParams().r1),
          rec: recR('R₁ (đèn Đ1)', 'R1', 'V', 'A'),
        },
        {
          t: 'Đo R₂ của đèn Đ2',
          d: 'Thay bằng đèn Đ2, đóng K và ghi U, I.',
          build: (c) => single(c, 'Đ2', runtime.getParams().r2),
          rec: recR('R₂ (đèn Đ2)', 'R2', 'V', 'A'),
        },
        {
          t: 'Mắc Đ1 song song Đ2',
          d: 'Ampe kế ở mạch chính, vôn kế song song hai đèn. Đóng K, ghi U và I rồi tính R_tđ = U/I.',
          build: parallel,
          rec: recR('R_tđ (Đ1 // Đ2)', 'Rp', 'V', 'A'),
        },
        {
          t: 'Kết luận',
          d: 'So sánh R_tđ đo được với R₁R₂/(R₁+R₂).',
          build: null,
        },
      ],
      verdict: (S) => {
        if (S.R1 == null || S.R2 == null || S.Rp == null) return null;
        const th = (S.R1 * S.R2) / (S.R1 + S.R2);
        const d = (Math.abs(S.Rp - th) / th) * 100;
        return {
          ok: d < 5,
          html: `1/R₁ + 1/R₂ = 1/${fmtNum(S.R1)} + 1/${fmtNum(S.R2)} ⇒ R_tđ (lý thuyết) = <b>${fmtNum(
            th
          )} Ω</b><br/>R_tđ (thực nghiệm) = <b>${fmtNum(S.Rp)} Ω</b> · Sai lệch ${fmtNum(d, 1)}%<br/>${
            d < 5
              ? 'Trong sai số cho phép, công thức <b>1/R_tđ = 1/R₁ + 1/R₂</b> đã được kiểm chứng.'
              : 'Lệch hơi lớn, hãy đo lại cẩn thận.'
          }`,
        };
      },
    },
    {
      id: 'exp-kirchhoff-1',
      name: 'Định luật Kirchhoff I (Định luật nút mạng)',
      source: 'Đề 3',
      prompt: 'Thiết lập và tiến hành thí nghiệm kiểm chứng định luật Kirchhoff I (định luật nút): I = I₁ + I₂.',
      analysis: [
        'Tạo một nút chia thành hai nhánh tải song song.',
        'Đặt ampe kế A ở mạch chính; A₁, A₂ lần lượt nối tiếp với tải từng nhánh.',
        'Đo đồng thời I, I₁, I₂ trong cùng điều kiện rồi đối chiếu I với I₁ + I₂.',
      ],
      knowledge: [
        'Định luật nút Kirchhoff: tổng dòng điện đi vào nút bằng tổng dòng điện đi ra khỏi nút (I = I₁ + I₂).',
        'Ampe kế luôn mắc nối tiếp với nhánh cần đo dòng điện.',
      ],
      goal: 'Kiểm chứng I = I₁ + I₂: dòng điện mạch chính bằng tổng dòng điện hai nhánh rẽ.',
      cols: ['I (A)', 'I₁ (A)', 'I₂ (A)', 'I₁ + I₂ (A)'],
      sampleStep: 1,
      steps: [
        {
          t: 'Chuẩn bị dụng cụ',
          d: 'Nguồn pin, công tắc, 3 ampe kế (A, A₁, A₂), 2 bóng đèn Đ1, Đ2.',
          build: (c) => {
            const p = runtime.getParams();
            mk(c, { A: [560, 430] });
            c.add('amm', 790, 290, { tag: 'A1' });
            c.add('amm', 790, 500, { tag: 'A2' });
            c.add('bulb', 980, 330, { tag: 'Đ1', R: p.r1 });
            c.add('bulb', 980, 560, { tag: 'Đ2', R: p.r2 });
          },
        },
        {
          t: 'Mắc mạch rẽ nhánh & Đo dòng',
          d: 'Ampe kế A ở mạch chính, A₁ nối tiếp Đ1, A₂ nối tiếp Đ2. Đóng K rồi bấm "Ghi số liệu" để thu thập I, I₁, I₂.',
          build: kirch,
          rec: () => {
            const a = rd('A');
            const a1 = rd('A1');
            const a2 = rd('A2');
            const e = chk(a, a1, a2);
            if (e) return { err: e };
            const I = rnd(a!.v!, 3);
            const i1 = rnd(a1!.v!, 3);
            const i2 = rnd(a2!.v!, 3);
            return {
              cells: [fmtNum(I, 3), fmtNum(i1, 3), fmtNum(i2, 3), fmtNum(i1 + i2, 3)],
              S: { I, i1, i2 },
            };
          },
        },
        {
          t: 'Kết luận',
          d: 'So sánh cường độ dòng điện mạch chính I với tổng I₁ + I₂.',
          build: null,
        },
      ],
      verdict: (S) => {
        if (S.I == null) return null;
        const d = Math.abs(S.I - S.i1 - S.i2);
        return {
          ok: d < 0.025,
          html: `I = <b>${fmtNum(S.I, 3)} A</b>; I₁ + I₂ = ${fmtNum(S.i1, 3)} + ${fmtNum(S.i2, 3)} = <b>${fmtNum(
            S.i1 + S.i2,
            3
          )} A</b><br/>Chênh lệch ${fmtNum(d, 3)} A. Vậy định luật nút <b>I = I₁ + I₂</b> được nghiệm đúng.`,
        };
      },
    },
    {
      id: 'exp-series-voltage',
      name: 'Hiệu điện thế trong đoạn mạch nối tiếp',
      source: 'Đề 4',
      prompt: 'Thiết lập và tiến hành thí nghiệm kiểm chứng công thức hiệu điện thế trong đoạn mạch nối tiếp: U = U₁ + U₂.',
      analysis: [
        'Mắc hai bóng đèn nối tiếp và giữ nguyên mạch chính trong suốt các phép đo.',
        'Dùng vôn kế đo lần lượt điện áp U₁ trên Đ1, U₂ trên Đ2 và U trên toàn đoạn mạch.',
        'So sánh U với U₁ + U₂.',
      ],
      knowledge: [
        'Định luật Kirchhoff II cho đoạn mạch nối tiếp: tổng hiệu điện thế trên các phần tử bằng hiệu điện thế toàn đoạn.',
        'Vôn kế mắc song song với đoạn mạch cần đo.',
      ],
      goal: 'Kiểm chứng U = U₁ + U₂ trong đoạn mạch nối tiếp bằng cách di chuyển hai đầu đo vôn kế.',
      cols: ['Phép đo', 'U (V)'],
      sampleStep: 1,
      steps: [
        {
          t: 'Chuẩn bị dụng cụ',
          d: 'Nguồn pin, công tắc, vôn kế, đèn Đ1, Đ2.',
          build: (c) => {
            const p = runtime.getParams();
            mk(c, { V: [800, 350] });
            c.add('bulb', 780, 590, { tag: 'Đ1', R: p.r1 });
            c.add('bulb', 930, 590, { tag: 'Đ2', R: p.r2 });
          },
        },
        {
          t: 'Đo U₁ trên đèn Đ1',
          d: 'Mắc Đ1 nối tiếp Đ2; vôn kế mắc song song với Đ1. Đóng K, ghi U₁.',
          build: (c) => vser(c, '1'),
          rec: () => vrec('U₁ (trên Đ1)', 'U1'),
        },
        {
          t: 'Đo U₂ trên đèn Đ2',
          d: 'Chuyển vôn kế sang mắc song song với Đ2. Đóng K, ghi U₂.',
          build: (c) => vser(c, '2'),
          rec: () => vrec('U₂ (trên Đ2)', 'U2'),
        },
        {
          t: 'Đo U trên cả hai đèn',
          d: 'Vôn kế mắc vào hai đầu cả đoạn mạch Đ1 nối tiếp Đ2. Đóng K, ghi U.',
          build: (c) => vser(c, '12'),
          rec: () => vrec('U (cả hai đèn)', 'U'),
        },
        {
          t: 'Kết luận',
          d: 'So sánh U với tổng U₁ + U₂.',
          build: null,
        },
      ],
      verdict: (S) => {
        if (S.U1 == null || S.U2 == null || S.U == null) return null;
        const d = Math.abs(S.U - S.U1 - S.U2);
        return {
          ok: d < 0.15,
          html: `U₁ + U₂ = ${fmtNum(S.U1)} + ${fmtNum(S.U2)} = <b>${fmtNum(S.U1 + S.U2)} V</b>; U toàn mạch = <b>${fmtNum(
            S.U
          )} V</b><br/>Chênh lệch ${fmtNum(d)} V. Vậy <b>U = U₁ + U₂</b> được kiểm chứng.`,
        };
      },
    },
    {
      id: 'exp-wire-length',
      name: 'Điện trở dây dẫn phụ thuộc vào chiều dài',
      source: 'Đề 5',
      prompt: 'Thiết lập và tiến hành thí nghiệm khảo sát sự phụ thuộc của điện trở vào chiều dài dây dẫn (R = ρL/S).',
      analysis: [
        'Dùng cùng một dây điện trở hợp kim để giữ vật liệu (ρ) và tiết diện (S) không đổi; dịch chuyển con chạy C để thay đổi chiều dài đoạn AC.',
        'Ở mỗi chiều dài L, đo U và I rồi tính R = U/I; ghi ít nhất 3–5 cặp số liệu.',
        'So sánh tỉ số R/L và quan sát đồ thị hồi quy tuyến tính R theo L.',
      ],
      knowledge: [
        'Công thức điện trở: R = ρ·L/S. Khi ρ và S không đổi, R tỉ lệ thuận với L.',
        'Đồ thị R theo L là một đường thẳng đi qua gốc tọa độ.',
      ],
      goal: 'Khảo sát R theo chiều dài L của dây dẫn: kéo con chạy C để đổi L = AC (20, 40, 60, 80, 100 cm), đo U và I rồi tính R = U/I.',
      cols: ['L (cm)', 'U (V)', 'I (A)', 'R = U/I (Ω)', 'R/L (Ω/cm)'],
      sampleStep: 1,
      steps: [
        {
          t: 'Chuẩn bị dụng cụ',
          d: 'Nguồn pin, công tắc, ampe kế, vôn kế, thước dây điện trở dài 100 cm có con chạy C.',
          build: (c) => {
            mk(c, { A: [500, 430], V: [760, 250] });
            c.add('dayR', 720, 470, { tag: 'Dây' });
          },
        },
        {
          t: 'Mắc mạch khảo sát',
          d: 'Dòng điện chạy qua đoạn AC; vôn kế đo hiệu điện thế giữa A và C.',
          build: wireExp,
        },
        {
          t: 'Đo với nhiều chiều dài L',
          d: 'Đóng K. Kéo con chạy (hoặc bấm các nút L = 20..100 cm bên dưới). Ở mỗi vị trí hãy bấm "Ghi số liệu" (thu thập ít nhất 3 điểm để vẽ đồ thị).',
          build: null,
          rec: () => {
            const W = byTag('Dây');
            const u = rd('V');
            const i = rd('A');
            const e = chk(u, i);
            if (!W) return { err: 'Chưa có dây điện trở trên bàn.' };
            const pos = W.pos ?? 20;
            if (pos < 5) return { err: 'Hãy kéo con chạy C tới chiều dài L ≥ 10 cm.' };
            if (e) return { err: e };
            const U = rnd(u!.v!, 2);
            const I = rnd(i!.v!, 3);
            const R = U / I;
            return {
              cells: [pos, fmtNum(U, 2), fmtNum(I, 3), fmtNum(R, 2), fmtNum(R / pos, 3)],
              key: pos,
              pt: [pos, R],
            };
          },
          acts: [20, 40, 60, 80, 100].map((L) => ({
            label: `L = ${L} cm`,
            fn: () => {
              const W = byTag('Dây');
              if (W) runtime.updateItem(W.id, { pos: L });
            },
          })),
        },
        {
          t: 'Kết luận & Đồ thị',
          d: 'Quan sát đồ thị R theo L và hệ số tỉ lệ R/L.',
          build: null,
        },
      ],
      verdict: (_S, _rows, pts) => {
        if (pts.length < 3) return null;
        const rs = pts.map((a) => a[1] / a[0]);
        const m = rs.reduce((a, b) => a + b, 0) / rs.length;
        const sp = (Math.max(...rs) - Math.min(...rs)) / m;
        return {
          ok: sp < 0.08,
          html: `Tỉ số R/L gần như không đổi (≈ <b>${fmtNum(
            m,
            3
          )} Ω/cm</b>), các điểm đo nằm sát trên đường thẳng hồi quy đi qua gốc tọa độ.<br/>Vậy <b>điện trở của dây dẫn tỉ lệ thuận với chiều dài L</b> (R = ρ·L/S).`,
        };
      },
    },
    {
      id: 'exp-coil-polarity',
      name: 'Cực từ của ống dây – Quy tắc nắm tay phải',
      source: 'Đề 1 & Đề 3',
      prompt:
        'Nối pin, khóa K và cuộn dây; đưa nam châm thẳng có bánh xe và la bàn lại gần cuộn dây. Xác định cực cuộn dây theo quy tắc nắm tay phải, dự đoán nam châm hút hay đẩy; đảo chiều dòng điện và kiểm tra lại.',
      analysis: [
        'Đóng K để có dòng điện qua cuộn dây, xác định chiều dòng điện quy ước từ A đến B.',
        'Dùng quy tắc nắm tay phải để tìm cực Bắc/Nam ở hai đầu cuộn; quan sát kim la bàn và chuyển động của xe nam châm.',
        'Đảo chiều dòng điện và kiểm tra hai cực từ của ống dây đổi chỗ.',
      ],
      knowledge: [
        'Quy tắc nắm tay phải: bốn ngón tay hướng theo chiều dòng điện qua các vòng dây, ngón cái choãi ra chỉ chiều đường sức từ trong lòng ống dây (hướng về cực Bắc N).',
        'Hai cực cùng tên (N–N hoặc S–S) đẩy nhau; hai cực khác tên (N–S) hút nhau.',
      ],
      goal: 'Dùng la bàn và xe nam châm để kiểm chứng cực từ của ống dây mang dòng điện theo quy tắc nắm tay phải.',
      cols: ['Chiều dòng I', 'Cực Bắc (La bàn)', 'Cực Bắc (Quy tắc)', 'Khớp', 'Tương tác Nam châm'],
      sampleStep: 1,
      rule: '<b>Quy tắc nắm tay phải:</b> Nắm ống dây bằng bàn tay phải sao cho bốn ngón hướng theo chiều dòng điện chạy qua các vòng dây; ngón cái choãi ra chỉ hướng cực Bắc (N). Trong ống dây mô phỏng này, khi dòng điện đi từ A → B thì đầu B là cực Bắc (N).',
      steps: [
        {
          t: 'Chuẩn bị dụng cụ',
          d: 'Nguồn hai pin nối tiếp, khóa K, ống dây, la bàn L1 và xe nam châm thẳng.',
          build: (c) => {
            mk(c);
            c.add('coil', 520, 430, { turns: runtime.getParams().turns });
            c.add('compass', 455, 443, { tag: 'L1' });
            c.add('bar', 770, 438, { tag: 'Nam châm', flip: true });
          },
        },
        {
          t: 'Nối mạch, đóng K và thử hút/đẩy',
          d: 'Nối pin → K → ống dây; đóng K. Quan sát kim la bàn, cực N/S trên ống dây và xe nam châm bị hút hay đẩy. Bấm "Ghi số liệu".',
          build: coilExp,
          rec: coilRec,
        },
        {
          t: 'Đảo chiều dòng điện',
          d: 'Bấm "Đảo dòng điện". Cực N/S của ống dây đổi chỗ, làm xe nam châm chuyển từ hút sang đẩy (hoặc ngược lại). Bấm "Ghi số liệu" lần 2.',
          build: null,
          rec: coilRec,
          acts: [
            {
              label: '⇄ Đảo dòng điện',
              fn: () => {
                runtime
                  .getItems()
                  .filter((i) => i.type === 'pin')
                  .forEach((p) => runtime.updateItem(p.id, { flip: !p.flip }));
              },
            },
          ],
        },
        {
          t: 'Đổi chiều thanh nam châm',
          d: 'Bấm "Đổi cực nam châm" để đảo đầu N/S của xe nam châm và quan sát lực tương tác.',
          build: null,
          rec: coilRec,
          acts: [
            {
              label: '⇄ Đổi cực nam châm',
              fn: () => {
                const b = runtime.getItems().find((i) => i.type === 'bar');
                if (b) runtime.updateItem(b.id, { flip: !b.flip });
              },
            },
          ],
        },
        {
          t: 'Kết luận',
          d: 'Đối chiếu kết quả hai chiều dòng điện với quy tắc nắm tay phải.',
          build: null,
        },
      ],
      verdict: (_S, rows) => {
        const ds = new Set(rows.map((r) => r[0]));
        if (ds.size < 2) return null;
        const ok = rows.every((r) => r[3] === '✓');
        return {
          ok,
          html: `Ở cả hai chiều dòng điện (A → B và B → A), cực Bắc xác định bằng la bàn và tương tác hút/đẩy với xe nam châm đều hoàn toàn khớp với <b>Quy tắc nắm tay phải</b>.`,
        };
      },
    },
    {
      id: 'exp-laplace-rail',
      name: 'Lực từ Laplace làm thanh dẫn trượt trên ray',
      source: 'Đề 2, Đề 4 & Đề 5',
      prompt:
        'Đặt một thanh dẫn điện bắc ngang hai ray nhôm trong khe từ trường của nam châm chữ U. Khi đóng khóa K, khảo sát chiều lực từ làm thanh trượt dọc theo ray.',
      analysis: [
        'Lắp hai ray nhôm song song, thanh dẫn đặt vuông góc với đường sức từ của nam châm chữ U.',
        'Đóng khóa K: dòng điện chạy qua thanh ngang, lực từ F = B·I·L tác dụng làm thanh trượt trên ray.',
        'Lần lượt đảo chiều dòng điện I và đổi chiều từ trường B để kiểm chứng quy tắc bàn tay trái.',
      ],
      knowledge: [
        'Độ lớn lực từ: F = B·I·L·sin(θ).',
        'Quy tắc bàn tay trái: Đặt bàn tay trái hứng các đường sức từ xuyên vào lòng bàn tay, chiều từ cổ tay đến ngón tay chỉ chiều dòng điện I, ngón cái choãi ra 90° chỉ chiều lực từ F.',
      ],
      goal: 'Khảo sát lực từ tác dụng lên thanh dẫn mang dòng điện trượt trên hai ray nhôm giữa hai cực nam châm chữ U.',
      cols: ['Chiều I qua thanh', 'Chiều từ trường B', 'Chiều lực từ F', 'Chuyển động thanh'],
      sampleStep: 1,
      rule: '<b>Quy tắc bàn tay trái:</b> Đường sức từ hướng vào lòng bàn tay, chiều từ cổ tay đến các ngón tay là chiều dòng điện I; ngón cái choãi ra 90° chỉ chiều lực từ F. Đảo riêng I hoặc B thì F đổi chiều; đảo đồng thời cả I và B thì F giữ nguyên chiều cũ.',
      steps: [
        {
          t: 'Lắp đặt bộ khung ray và nam châm chữ U',
          d: 'Đặt bộ ray nhôm có thanh dẫn bắc ngang nằm trong khe từ trường của nam châm chữ U.',
          build: railMotorBench,
        },
        {
          t: 'Nối mạch điện qua thanh trượt',
          d: 'Nối nguồn pin, khóa K, ampe kế (thang 10 A) vào hai đầu ray nhôm.',
          build: railMotorExp,
        },
        {
          t: 'Đóng K và ghi nhận chiều chuyển động',
          d: 'Đóng khóa K trên bàn, quan sát chiều dòng điện I, chiều B và hướng trượt của thanh dẫn rồi bấm "Ghi số liệu".',
          build: null,
          rec: railMotorRec,
        },
        {
          t: 'Đảo chiều dòng điện I',
          d: 'Bấm "Đảo dòng điện". Quan sát sự đổi chiều của lực từ F và bấm "Ghi số liệu".',
          build: null,
          rec: railMotorRec,
          acts: [
            {
              label: '⇄ Đảo dòng điện',
              fn: () => runtime.reverseAllPinsAndAmmeters(),
            },
          ],
        },
        {
          t: 'Đổi chiều từ trường B',
          d: 'Bấm "Đổi chiều từ trường" để lật cực N/S của nam châm chữ U và bấm "Ghi số liệu".',
          build: null,
          rec: railMotorRec,
          acts: [
            {
              label: '⇄ Đổi chiều từ trường B',
              fn: () => {
                const m = runtime.getItems().find((i) => i.type === 'railMotor');
                if (m) runtime.updateItem(m.id, { flip: !m.flip });
              },
            },
          ],
        },
        {
          t: 'Kết luận',
          d: 'Tổng kết quy tắc xác định chiều lực từ khi đảo I và B.',
          build: null,
        },
      ],
      verdict: (_S, rows) => {
        if (rows.length < 2) return null;
        const ok = rows.every((r) => {
          const toward = (r[0] === 'trên → dưới') === String(r[1]).startsWith('⊙');
          return String(r[2]).startsWith('←') === toward && r[3] === r[2];
        });
        return {
          ok,
          html: `Đã khảo sát ${rows.length} trường hợp. ${
            ok
              ? 'Kết quả hoàn toàn khớp với <b>Quy tắc bàn tay trái</b>: đảo riêng chiều dòng điện I hoặc chiều từ trường B làm lực từ F đổi chiều; đảo cả hai thì lực từ F giữ nguyên hướng.'
              : 'Có trường hợp chưa khớp, hãy kiểm tra lại bảng số liệu.'
          }`,
        };
      },
    },
  ];
}

export const ELECTROMAGNETISM_SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'preset-series-bulbs',
    title: 'Mạch 2 Đèn Nối Tiếp + Đo U, I',
    badge: 'Điện DC cơ bản',
    description: 'Hai bóng đèn Đ1 (8Ω) và Đ2 (12Ω) mắc nối tiếp kèm Ampe kế và Vôn kế.',
    autoCloseSwitches: true,
    build: (c) => {
      const p1 = c.add('pin', 50, 580);
      const p2 = c.add('pin', 235, 580);
      const sw = c.add('sw', 430, 585, { tag: 'K', closed: true });
      const A = c.add('amm', 560, 420, { tag: 'A', range: 1 });
      const V = c.add('vol', 810, 320, { tag: 'V', range: 1 });
      const D1 = c.add('bulb', 760, 580, { tag: 'Đ1', R: 8 });
      const D2 = c.add('bulb', 920, 580, { tag: 'Đ2', R: 12 });
      c.wire(p1, 'r', p2, 'l', '');
      c.wire(p2, 'r', sw, 'a', '');
      c.wire(sw, 'b', A, 'p2', '');
      c.wire(A, 'n', D1, 'a', '');
      c.wire(D1, 'b', D2, 'a', '');
      c.wire(D2, 'b', p1, 'l', '');
      c.wire(V, 'p2', D1, 'a', '');
      c.wire(V, 'n', D2, 'b', '');
    },
  },
  {
    id: 'preset-parallel-kirchhoff',
    title: 'Mạch Phân Nhánh Song Song (3 Ampe kế)',
    badge: 'Định luật Kirchhoff',
    description: 'Khảo sát sự phân chia dòng điện tại nút mạch chính vào 2 nhánh tải.',
    autoCloseSwitches: true,
    build: (c) => {
      const p1 = c.add('pin', 45, 580);
      const p2 = c.add('pin', 230, 580);
      const sw = c.add('sw', 425, 585, { tag: 'K', closed: true });
      const A = c.add('amm', 555, 420, { tag: 'A', range: 1 });
      const A1 = c.add('amm', 775, 275, { tag: 'A1', range: 1 });
      const A2 = c.add('amm', 775, 495, { tag: 'A2', range: 1 });
      const D1 = c.add('bulb', 965, 315, { tag: 'Đ1', R: 8 });
      const D2 = c.add('bulb', 965, 545, { tag: 'Đ2', R: 12 });
      c.wire(p1, 'r', p2, 'l', '');
      c.wire(p2, 'r', sw, 'a', '');
      c.wire(sw, 'b', A, 'p2', '');
      c.wire(A, 'n', A1, 'p2', '');
      c.wire(A, 'n', A2, 'p2', '');
      c.wire(A1, 'n', D1, 'a', '');
      c.wire(A2, 'n', D2, 'a', '');
      c.wire(D1, 'b', p1, 'l', '');
      c.wire(D2, 'b', p1, 'l', '');
    },
  },
  {
    id: 'preset-rheostat-dimmer',
    title: 'Biến Trở Con Chạy Điều Chỉnh Độ Sáng Đèn',
    badge: 'Biến trở & Công suất',
    description: 'Kéo con chạy C trên dây điện trở 100cm để điều chỉnh dòng điện và độ sáng bóng đèn.',
    autoCloseSwitches: true,
    build: (c) => {
      const p1 = c.add('pin', 50, 590);
      const p2 = c.add('pin', 235, 590);
      const sw = c.add('sw', 425, 595, { tag: 'K', closed: true });
      const A = c.add('amm', 485, 390, { tag: 'A', range: 1 });
      const W = c.add('dayR', 680, 440, { tag: 'Biến trở', pos: 35 });
      const D = c.add('bulb', 890, 590, { tag: 'Đèn', R: 8 });
      const V = c.add('vol', 880, 310, { tag: 'V', range: 1 });
      c.wire(p1, 'r', p2, 'l', '');
      c.wire(p2, 'r', sw, 'a', '');
      c.wire(sw, 'b', A, 'p2', '');
      c.wire(A, 'n', W, 'a', '');
      c.wire(W, 'c', D, 'a', '');
      c.wire(D, 'b', p1, 'l', '');
      c.wire(V, 'p2', D, 'a', '');
      c.wire(V, 'n', D, 'b', '');
    },
  },
  {
    id: 'preset-electromagnet-car',
    title: 'Tương Tác Từ Trường: Ống Dây & Xe Nam Châm',
    badge: 'Điện từ trường',
    description: 'Ống dây có lõi sắt tương tác hút/đẩy với xe nam châm và làm quay kim la bàn xung quanh.',
    autoCloseSwitches: true,
    build: (c) => {
      const p1 = c.add('pin', 50, 600);
      const p2 = c.add('pin', 235, 600);
      const sw = c.add('sw', 430, 605, { tag: 'K', closed: true });
      const co = c.add('coil', 520, 420, { tag: 'Ống dây', core: true, turns: 10 });
      c.add('compass', 440, 435, { tag: 'L1' });
      c.add('compass', 595, 330, { tag: 'L2' });
      c.add('bar', 775, 428, { tag: 'Xe Nam châm', flip: true });
      c.wire(p1, 'r', p2, 'l', '');
      c.wire(p2, 'r', sw, 'a', '');
      c.wire(sw, 'b', co, 'a', '');
      c.wire(co, 'b', p1, 'l', '');
    },
  },
  {
    id: 'preset-laplace-motor',
    title: 'Động Cơ Thanh Trượt Trong Từ Trường Đều',
    badge: 'Lực từ Laplace',
    description: 'Thanh dẫn mang dòng điện trượt dọc trên hai ray nhôm trong từ trường của nam châm chữ U.',
    autoCloseSwitches: true,
    build: (c) => {
      const p1 = c.add('pin', 50, 595);
      const p2 = c.add('pin', 235, 595);
      const sw = c.add('sw', 430, 600, { tag: 'K', closed: true });
      const A = c.add('amm', 370, 380, { tag: 'A', range: 1 });
      const m = c.add('railMotor', 560, 340, { tag: 'Thanh trượt' });
      c.wire(p1, 'r', p2, 'l', '');
      c.wire(p2, 'r', sw, 'a', '');
      c.wire(sw, 'b', A, 'p2', '');
      c.wire(A, 'n', m, 'a', '');
      c.wire(m, 'b', p1, 'l', '');
    },
  },
];
