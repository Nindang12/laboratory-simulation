# Kế hoạch Phát triển Nền tảng Thí nghiệm Vật lý Ảo (Virtual Physics Lab)

## 1. Tổng quan Dự án

### 1.1. Đánh giá bản mẫu hiện tại
File tham khảo `PhongThiNghiemDienTu(new).html` đã xây dựng thành công các nền tảng cốt lõi về trải nghiệm người dùng (UX) cho một phòng thí nghiệm ảo:
* **Hai chế độ tương tác:** *Làm theo bài* (hướng dẫn từng bước, gợi ý nối dây, tự động kiểm tra kết luận) và *Xây dựng tự do* (Sandbox).
* **Bàn thí nghiệm trực quan:** Hỗ trợ kéo thả dụng cụ, nối dây giữa các đầu cực, lia vùng nhìn (pan), menu chuột phải chỉnh nhanh thông số.
* **Mô phỏng thời gian thực:** Giải mạch điện một chiều bằng phương pháp điện thế nút (Nodal Analysis), tự động sinh sơ đồ nguyên lý từ mạch lắp ráp thực tế.
* **Hệ thống thu thập dữ liệu:** Ghi nhận số liệu vào bảng, vẽ đồ thị cơ bản và đối chiếu sai số tự động.

### 1.2. Vấn đề cần giải quyết khi mở rộng
Hiện tại toàn bộ mã nguồn (HTML, CSS, Logic vật lý, Dữ liệu bài học) nằm trong một file duy nhất. Để mở rộng sang nhiều lĩnh vực vật lý khác (Cơ học, Quang học, Nhiệt học, Sóng...), hệ thống cần chuyển đổi sang **Kiến trúc hướng Module (Modular Architecture)**, tách bạch hoàn toàn giữa khung giao diện dùng chung và các bộ giải vật lý chuyên biệt.

### 1.3. Mục tiêu sản phẩm
Xây dựng một ứng dụng web tương tác đa lĩnh vực Vật lý, chạy mượt trên máy tính và máy tính bảng, đáp ứng nhu cầu tự học, giảng dạy trực quan và làm báo cáo thí nghiệm thực hành.

---

## 2. Kiến trúc Hệ thống & Công nghệ

### 2.1. Tech Stack đề xuất
* **Package Manager:** `pnpm` (quản lý dependencies tốc độ cao, cấu trúc `node_modules` chặt chẽ, sẵn sàng mở rộng `pnpm-workspace`).
* **Frontend Framework:** React 19 + TypeScript (đảm bảo an toàn kiểu dữ liệu cho các công thức và trạng thái vật lý phức tạp).
* **Build Tool & Offline PWA:** Vite + `vite-plugin-pwa` (tốc độ build nhanh, hỗ trợ code-splitting theo từng module vật lý, đóng gói sẵn font `Be Vietnam Pro` & `KaTeX` để chạy Offline 100% tại phòng máy trường học).
* **State Management:** Zustand + `zundo` (tách biệt hoàn toàn `DesignState` phục vụ Undo/Redo/Share URL và `TransientState` chạy ở 60fps để chống re-render làm lag React).
* **Styling & Icons:** Tailwind CSS + `lucide-react` + `clsx` / `tailwind-merge` (hỗ trợ Dark/Light mode linh hoạt, giao diện chuẩn phòng thí nghiệm hiện đại).
* **Đồ thị & Toán học:** Chart.js / Plotly.js (vẽ đồ thị tương tác, hồi quy tuyến tính), KaTeX (hiển thị công thức vật lý sắc nét).
* **Xuất Báo cáo:** Kết hợp SVG-to-Canvas (kết xuất ảnh bàn thí nghiệm/sơ đồ mạch độ phân giải cao) + CSS `@media print` (`print:*` trong Tailwind) để xuất PDF vector sắc nét, không bị vỡ công thức toán hay lỗi biến CSS, kèm tiện ích xuất CSV thuần.

### 2.2. Kiến trúc 4 tầng (Layered Architecture)

```text
+-------------------------------------------------------------------+
|                     Tầng 4: Experiment & Sandbox                  |
|   (Bài học từng bước JSON/TS + Phòng Thí nghiệm Tự do & Presets)  |
+-------------------------------------------------------------------+
|                      Tầng 1: Core Lab Shell                       |
|  (Header, Mode Switch, SimClock, DataTable, Inspector, Undo/Redo) |
+---------------------------------+---------------------------------+
|   Tầng 2: Physics Engine Layer  |     Tầng 3: Renderer Layer      |
|  - CircuitSolver (DC/AC)        |  - Tactile SVG 2.5D (Đổ bóng,   |
|  - MechanicsEngine (RK4/2D)     |    Gradient kim loại/thủy tinh) |
|  - OpticsRayTracer (2D Rays)    |  - Canvas 2D (Cơ, Sóng, Nhiệt)  |
|  - Wave & Thermo Solvers        |  - Schematic Orthogonal Layout  |
+---------------------------------+---------------------------------+
```

1. **Core Lab Shell (Dùng chung):**
   * Quản lý chuyển đổi giữa 2 chế độ ở **mọi phân nhánh vật lý**: **Làm theo bài (Guided Lab)** và **Phòng thí nghiệm tự do (Free Sandbox)**.
   * Tích hợp **Simulation Clock Controller** (`Play / Pause / Step Δt / Slow-motion 0.25x-2x / Reset`) dùng chung cho cả hệ Tĩnh (Điện DC, Quang hình) và hệ Động liên tục 60fps (Cơ học, Sóng, Điện xoay chiều AC).
   * Quản lý bảng số liệu, thanh kho dụng cụ phân nhóm (Categorized Toolbox), khung điều chỉnh thông số (Inspector), hệ thống cảnh báo và lưu/tải trạng thái thí nghiệm.
2. **Physics Engine Layer (Thuần toán học):** Chỉ nhận đầu vào là `(DesignState, TransientState, dt)` và trả về `SimulationResult`. Tuyệt đối không chứa mã nguồn thao tác DOM.
3. **Renderer Layer (Hiển thị & Mỹ thuật Thiết bị 2.5D):** Chịu trách nhiệm vẽ dụng cụ theo phong cách **Tactile Skeuomorphic 2.5D**, hiệu ứng vật lý thời gian thực và xử lý sự kiện chuột/cảm ứng (Pan, Wheel Zoom, Pinch-to-Zoom).
4. **Experiment & Sandbox Config (Data-Driven):** Định nghĩa các bài thí nghiệm có hướng dẫn VÀ các mẫu khởi tạo nhanh (Quick Presets) cho Phòng thí nghiệm tự do theo từng chủ đề.

---

## 2.3. Thiết kế Phòng Thí nghiệm Tự do (Theme-based Free Sandbox) & Nâng cấp Đồ họa Thiết bị

### A. Phòng Thí nghiệm Tự do (Free Sandbox) cho Từng Chủ đề Vật lý
Ở mỗi phân nhánh (Điện từ học, Quang học, Cơ học, Nhiệt học, Sóng), người dùng có thể chuyển sang tab **"Phòng thí nghiệm tự do"** để thoải mái sáng tạo không giới hạn:
* **Kho dụng cụ phân nhóm (Categorized Component Dock):** Thay vì một hàng nút phẳng, thanh dụng cụ được chia theo nhóm trực quan (ví dụ trong Điện từ: *Nguồn & Điều khiển*, *Tải tiêu thụ*, *Đồng hồ đo*, *Từ trường & Cuộn dây*; trong Quang học: *Nguồn sáng Laser/Chùm sáng*, *Gương & Thấu kính*, *Lăng kính & Khe giao thoa*, *Thước đo & Màn hứng*).
* **Mẫu mạch / Thí nghiệm dựng sẵn (Sandbox Quick Presets):** Cung cấp menu *"Tải mẫu khám phá nhanh"* (ví dụ: Mạch cầu Wheatstone, Mạch phân áp, Hệ kính thiên văn, Hệ 2 thấu kính ghép, Va chạm con lắc Newton...) để người dùng có điểm bắt đầu thú vị rồi tự tháo lắp, biến tấu thông số.
* **Que đo nhanh / Đầu dò di động (Floating Probe):** Trong chế độ tự do, người dùng chỉ cần rê que đo vào bất kỳ nút điện, dây dẫn, tia sáng hay vật chuyển động nào để xem ngay thông số tức thời ($V, I, P$, góc tới $i$, góc khúc xạ $r$, vận tốc $\vec{v}$, động năng $W_đ$) mà không bắt buộc phải mắc đồng hồ cồng kềnh.
* **Bàn thí nghiệm mở rộng & Bảng điều khiển tự do:** Cho phép tự định nghĩa các cột trong Bảng số liệu tự chọn để ghi chép và vẽ đồ thị cho bất kỳ đại lượng nào người dùng đang tự khảo sát.

### B. Tiêu chuẩn Thiết kế Đồ họa Thiết bị (Tactile 2.5D Lab Aesthetics)
Khắc phục giao diện hình khối phẳng đơn điệu của bản mẫu cũ (`#47c92e`), toàn bộ dụng cụ trên bàn thí nghiệm sẽ được thiết kế lại theo ngôn ngữ **Modern Tactile 2.5D SVG**:
* **Hệ thống Vật liệu & Đổ bóng (SVG Defs & Filters):**
  * **Đế dụng cụ & Chốt cắm:** Có bóng đổ mềm xuống mặt bàn (`feDropShadow`), vát cạnh 3D nhẹ (bevel highlight), chân cắm đồng/mạ vàng có chiều sâu.
  * **Bóng đèn & Quang cụ:** Bầu thủy tinh trong suốt (`radialGradient` + lớp phản quang kính), dây tóc tungsten phát sáng rực rỡ theo công suất thực với hiệu ứng hào quang nhiều lớp (`feGaussianBlur` bloom glow). Thấu kính và lăng kính có hiệu ứng khúc xạ thủy tinh xanh nhạt và viền phản chiếu.
  * **Đồng hồ đo (Ampe kế, Vôn kế, Dao động ký):** Khung vỏ nhựa kỹ thuật cao cấp (xám đá / xanh cổ vịt đậm), mặt kính đồng hồ có bóng lóa nhẹ (glass reflection), kim chỉ thị có bóng đổ, màn hình LCD phụ hiển thị font chữ số điện tử sắc nét kèm đèn nền dịu mắt.
  * **Pin, Điện trở, Cuộn dây & Nam châm:** Pin có cực đồng ánh kim rõ nét; điện trở hiển thị đúng các vòng màu chuẩn quốc tế (4 vòng màu tự động đổi màu theo giá trị $\Omega$ người dùng chỉnh!); cuộn dây đồng có hiệu ứng xoắn 3D lớp trước/lớp sau; nam châm sơn 2 cực Đỏ - Xanh chuyển sắc kèm ký hiệu khắc nổi.
  * **Dây dẫn mềm (Realistic Bezier Wires):** Dây nối có lớp vỏ bóng nhẹ, đầu phích cắm (banana plug) ăn khớp vào chốt cực, kèm tùy chọn hiển thị dòng hạt electron/dòng điện chạy dọc theo dây với tốc độ tỉ lệ thuận với cường độ dòng điện $I$.

---

## 3. Cấu trúc Thư mục Dự án

```text
virtual-physics-lab/
├── public/                     # Tài nguyên tĩnh (icons, âm thanh tương tác)
├── src/
│   ├── core/                   # Tầng 1: Khung phòng thí nghiệm dùng chung
│   │   ├── types/              # Interface chuẩn (ILabModule, IExperiment, ITool)
│   │   ├── store/              # Zustand store (state, undo/redo, persistence)
│   │   ├── components/         # WorkbenchShell, StepGuide, DataTable, Inspector
│   │   └── utils/              # Export CSV/PDF, URL State Compressor, Regression
│   ├── modules/                # Các phân nhánh Vật lý độc lập (Plug-and-play)
│   │   ├── electromagnetism/   # Module 1: Điện từ học (Refactor từ bản mẫu)
│   │   │   ├── engine/         # NodalSolver.ts, MagneticField.ts
│   │   │   ├── renderer/       # BenchSVG.tsx, SchematicSVG.tsx
│   │   │   ├── devices/        # Pin, Bulb, Resistor, Meter, Coil, Magnet...
│   │   │   └── experiments/    # exp01_series.ts, exp02_parallel.ts...
│   │   ├── optics/             # Module 2: Quang học
│   │   │   ├── engine/         # RayTracer2D.ts, SnellLaw.ts
│   │   │   ├── renderer/       # OpticsCanvasSVG.tsx
│   │   │   └── experiments/    # Thấu kính, Lăng kính, Giao thoa...
│   │   ├── mechanics/          # Module 3: Cơ học
│   │   ├── thermodynamics/     # Module 4: Nhiệt học & Chất lưu
│   │   └── waves/              # Module 5: Sóng & Dao động
│   ├── shared/                 # UI components dùng chung (Modal, Button, Chart)
│   └── App.tsx                 # Routing & Lazy loading từng module
└── tests/                      # Unit tests kiểm chứng độ chính xác vật lý
```

---

## 4. Quy hoạch các Phân nhánh Vật lý (Modules)

### 4.1. Module 1: Điện từ học (Nâng cấp từ bản mẫu)
* **Nội dung hiện có:** Mạch nối tiếp ($R_{td} = R_1 + R_2$), mạch song song ($\frac{1}{R_{td}} = \frac{1}{R_1} + \frac{1}{R_2}$), định luật Kirchhoff I ($I = I_1 + I_2$), hiệu điện thế nối tiếp ($U = U_1 + U_2$), điện trở phụ thuộc chiều dài dây ($R = \rho \frac{L}{S}$), cực từ cuộn dây ($B \approx \mu_0 \frac{N I}{l}$), lực từ ($F = B I L \sin\theta$).
* **Nâng cấp mục tiêu:**
  * Mở rộng bộ giải nút sang **số phức** để hỗ trợ mạch xoay chiều RLC ($Z = \sqrt{R^2 + (Z_L - Z_C)^2}$).
  * Thêm tụ điện, cuộn cảm thuần, nguồn xoay chiều (AC) và dao động ký 2 kênh đo độ lệch pha.
  * Thí nghiệm cảm ứng điện từ (định luật Faraday): kéo nam châm qua cuộn dây tạo dòng điện cảm ứng.

### 4.2. Module 2: Quang học (Ưu tiên phát triển thứ 2)
* **Thí nghiệm tiêu biểu:**
  * Khảo sát định luật khúc xạ ánh sáng ($n_1 \sin i = n_2 \sin r$) và phản xạ toàn phần.
  * Tạo ảnh qua thấu kính hội tụ/phân kỳ ($\frac{1}{f} = \frac{1}{d} + \frac{1}{d'}$).
  * Tán sắc ánh sáng qua lăng kính.
  * Giao thoa ánh sáng qua hai khe Young ($i = \frac{\lambda D}{a}$).
* **Kỹ thuật:** Thuật toán dò tia 2D (2D Ray-tracing) tính giao điểm với mặt cong/phẳng, hiển thị bằng SVG để nét tia sáng sắc nét và dễ đo góc bằng thước đo độ ảo.

### 4.3. Module 3: Cơ học
* **Thí nghiệm tiêu biểu:**
  * Định luật II Newton trên mặt phẳng nghiêng có ma sát ($\vec{F} + \vec{P} + \vec{N} + \vec{F}_{ms} = m\vec{a}$).
  * Chuyển động ném xiên, khảo sát tầm xa theo góc ném.
  * Con lắc đơn ($T = 2\pi\sqrt{\frac{l}{g}}$) và con lắc lò xo ($T = 2\pi\sqrt{\frac{m}{k}}$).
  * Va chạm đàn hồi và không đàn hồi (bảo toàn động lượng và động năng).
* **Kỹ thuật:** Bộ tích phân số Runge-Kutta bậc 4 (RK4) hoặc thư viện `Matter.js` / `Rapier2D`, kết hợp HTML5 Canvas 2D chạy ở tốc độ 60fps. Tích hợp cổng quang điện (photogate) và đồng hồ bấm giờ ảo.

### 4.4. Module 4: Nhiệt học & Chất lưu
* **Thí nghiệm tiêu biểu:**
  * Định luật Boyle-Mariotte ($P_1 V_1 = P_2 V_2$) và phương trình trạng thái khí lý tưởng ($PV = nRT$).
  * Nhiệt lượng kế: đo nhiệt dung riêng và phương trình cân bằng nhiệt ($Q_{toa} = Q_{thu}$).
  * Lực đẩy Archimedes ($F_A = d \cdot V$) và áp suất chất lỏng.
* **Kỹ thuật:** Mô phỏng hệ hạt 2D (Particle System) trên Canvas để minh họa chuyển động nhiệt và áp suất khí lên thành bình.

### 4.5. Module 5: Sóng & Dao động
* **Thí nghiệm tiêu biểu:**
  * Sóng dừng trên sợi dây đàn hồi (hai đầu cố định, một đầu tự do).
  * Giao thoa sóng cơ trên mặt nước với 2 nguồn kết hợp.
  * Hiệu ứng Doppler.
* **Kỹ thuật:** Giải phương trình truyền sóng 1D/2D theo lưới thời gian thực trên Canvas 2D / WebGL.

---

## 5. Tính năng Nâng cao (Giá trị Gia tăng)

1. **Trạm Đồ thị & Xử lý Số liệu (Live Graphing & Regression):**
   * Tự động vẽ đồ thị theo thời gian thực ($U-I$, $R-L$, $x-t$, $v-t$, $P-V$).
   * Hỗ trợ công cụ hồi quy tuyến tính (tìm phương trình $y = ax + b$ và hệ số tương quan $R^2$) giúp học sinh/sinh viên tự rút ra hệ số góc từ số liệu đo.
2. **Chế độ Sai số Thực tế & Hộp đen Chẩn đoán Lỗi (Realistic Noise & Fault Injection):**
   * Nút gạt bật/tắt sai số ngẫu nhiên (ví dụ dao động $\pm 1\%$ đến $\pm 2\%$ trên đồng hồ đo, hoặc sai số phản xạ khi bấm giờ).
   * **Fault Injection (Chẩn đoán hỏng hóc):** Cho phép tạo các linh kiện bị đứt ngầm, chập mạch hoặc sai lệch thông số để học sinh dùng đồng hồ đo tìm ra thiết bị lỗi.
   * **Hiệu ứng An toàn & Quá tải:** Hiển thị tia lửa / khói cảnh báo trên SVG khi đoản mạch hoặc bóng đèn bị cháy khi vượt quá định mức công suất (có nút bật/tắt chế độ "Linh kiện bất tử").
3. **Xuất Báo cáo Thí nghiệm Chuẩn In Ấn (Lab Report Export):**
   * Xuất bảng số liệu ra file `.csv` để xử lý thêm trên Excel.
   * Xuất file `.pdf` hoàn chỉnh chất lượng cao (kết xuất SVG sang Canvas DPI cao kết hợp `@media print`) gồm: Thông tin bài thí nghiệm, ảnh chụp bàn thí nghiệm/sơ đồ nguyên lý, bảng số liệu, đồ thị và phần kết luận.
4. **Chia sẻ & Giao bài qua URL (Shareable Lab State):**
   * Mã hóa toàn bộ trạng thái bàn thí nghiệm (cả chế độ Bài học lẫn Phòng thí nghiệm tự do) thành chuỗi nén (dùng `lz-string`) gắn vào tham số URL.
   * Ứng dụng: Giáo viên có thể dựng sẵn một thí nghiệm thú vị trong Phòng thí nghiệm tự do hoặc một mạch điện bị lắp sai rồi gửi link cho học sinh tự khám phá, chẩn đoán và sửa chữa.
5. **Tiện ích thao tác chuyên nghiệp:**
   * Hỗ trợ **Undo / Redo** (`Ctrl+Z` / `Ctrl+Y`) thông qua `zundo` (chỉ lưu `DesignState`, bỏ qua `TransientState` 60fps).
   * Phóng to/thu nhỏ mượt mà (Wheel Zoom theo vị trí con trỏ chuột hoặc chụm 2 ngón tay Pinch-to-Zoom trên tablet).
   * Bật/tắt chế độ xem vectơ lực, dòng hạt electron chạy trong dây, chiều dòng điện, đường sức từ.

---

## 6. Chuẩn hóa Giao tiếp Module (`ILabModule`)

Để các lĩnh vực khác nhau hoạt động trơn tru trong cùng một `Core Lab Shell` (hỗ trợ cả *Làm theo bài* và *Phòng thí nghiệm tự do*), mỗi module cần tuân thủ một cấu trúc giao tiếp thống nhất:

* `id`, `name`, `icon` & `themeColor`: Định danh lĩnh vực (ví dụ: `'electromagnetism'`, `'optics'`, `'mechanics'`).
* `toolCategories`: Danh sách các nhóm dụng cụ trong Phòng thí nghiệm tự do (ví dụ: Nguồn, Tải, Đo lường, Quang cụ...) kèm thông số mặc định, giới hạn hợp lệ và cấu hình đồ họa SVG 2.5D.
* `sandboxPresets`: Danh sách các mẫu thí nghiệm dựng sẵn (Quick Presets) để người dùng bấm 1 chạm là có ngay mô hình thú vị trong Phòng thí nghiệm tự do.
* `simulationMode`: `'event-driven'` (Điện một chiều, Quang hình) hoặc `'continuous'` (Cơ học, Sóng, Điện xoay chiều - kích hoạt thanh `SimClock`).
* `solver`: Hàm thuần nhận `(designState, transientState, dt)` và trả về kết quả mô phỏng + danh sách cảnh báo (như đoản mạch, quá tải thang đo).
* `probeFormatter`: Hàm trả về dữ liệu hiển thị trên **Que đo nhanh (Floating Probe)** khi người dùng rê chuột vào thiết bị/dây/tia sáng trong chế độ tự do.
* `RendererComponent`: Component chịu trách nhiệm vẽ bàn thí nghiệm với đồ họa 2.5D sắc nét.
* `InspectorComponent`: Component hiển thị các tùy chỉnh đặc thù của dụng cụ đang chọn.
* `experiments`: Mảng các bài thí nghiệm theo chuẩn `ExperimentConfig` (mục tiêu, kiến thức nền, các bước `steps`, cột bảng số liệu `cols`, hàm `record` và hàm chấm điểm `verdict`).

---

## 7. Lộ trình Phát triển (Roadmap)

### Giai đoạn 1: Khởi tạo Core & Refactor Điện từ học (Tuần 1 – 3)
* **Tuần 1:** Khởi tạo dự án Vite + React + TypeScript + Tailwind. Thiết kế cấu trúc thư mục, định nghĩa `ILabModule` và xây dựng `Core Lab Shell` (Layout, Header, Stepper, Data Table, Inspector).
* **Tuần 2:** Tách toàn bộ logic từ `PhongThiNghiemDienTu(new).html` sang TypeScript: `NodalSolver.ts`, `SchematicLayout.ts` và các thiết bị SVG. Viết Unit Test cho bộ giải mạch (kiểm tra mạch nối tiếp, song song, cầu phân áp, đoản mạch).
* **Tuần 3:** Chuyển đổi toàn bộ 7 bài thí nghiệm hiện có sang dạng `ExperimentConfig`. Bổ sung Undo/Redo và Zoom mượt.
* **Sản phẩm bàn giao (Milestone 1):** Bản web chạy ổn định toàn bộ tính năng cũ trên nền kiến trúc mới, code sạch và dễ mở rộng.

### Giai đoạn 2: Xây dựng Module Quang học để Kiểm chứng Kiến trúc (Tuần 4 – 6)
* **Tuần 4:** Xây dựng `RayTracer2D.ts` xử lý phản xạ, khúc xạ (Snell) và thấu kính mỏng. Viết Unit Test kiểm chứng công thức thấu kính.
* **Tuần 5:** Xây dựng dụng cụ SVG (nguồn sáng điểm/song song, gương, thấu kính hội tụ/phân kỳ, lăng kính, thước đo độ ảo, màn hứng ảnh).
* **Tuần 6:** Thiết kế 4–5 bài thí nghiệm Quang học chuẩn. Tinh chỉnh lại `Core Lab Shell` nếu phát hiện các điểm chưa đủ tổng quát khi ghép module thứ 2.
* **Sản phẩm bàn giao (Milestone 2):** Nền tảng hỗ trợ chuyển đổi mượt mà giữa 2 lĩnh vực Điện từ học và Quang học.

### Giai đoạn 3: Công cụ Dữ liệu, Đồ thị & Xuất Báo cáo (Tuần 7 – 8)
* **Tuần 7:** Tích hợp biểu đồ tương tác (hỗ trợ zoom, hover tọa độ, hồi quy tuyến tính) và nút bật/tắt *Sai số thực tế*.
* **Tuần 8:** Hoàn thiện tính năng xuất CSV, xuất PDF báo cáo thí nghiệm và tính năng nén trạng thái thành link chia sẻ (Shareable URL).
* **Sản phẩm bàn giao (Milestone 3):** Hoàn chỉnh vòng khép kín: Lắp ráp $\rightarrow$ Đo đạc $\rightarrow$ Vẽ đồ thị $\rightarrow$ Xuất báo cáo nộp bài.

### Giai đoạn 4: Mở rộng sang Cơ học (Canvas Engine) & Các lĩnh vực khác (Tuần 9 – 12)
* **Tuần 9 – 10:** Xây dựng vòng lặp mô phỏng theo thời gian thực (Play/Pause/Slow-motion/Step) cho Module Cơ học trên Canvas 2D. Xây dựng thí nghiệm Con lắc, Ném xiên, Mặt phẳng nghiêng.
* **Tuần 11 – 12:** Bổ sung mạch xoay chiều (AC) + Dao động ký cho Điện từ học; khởi tạo khung cho Nhiệt học và Sóng.
* **Sản phẩm bàn giao (Milestone 4):** Hệ sinh thái phòng thí nghiệm đa lĩnh vực hoàn chỉnh.

### Giai đoạn 5: Kiểm thử, Tối ưu & Triển khai (Tuần 13 – 14)
* Tối ưu hiệu năng (Lazy loading từng module, giảm re-render không cần thiết).
* Tối ưu giao diện cảm ứng cho máy tính bảng (iPad/Android tablet) và màn hình nhỏ.
* Kiểm thử thực tế với học sinh/giáo viên để hiệu chỉnh ngôn ngữ hướng dẫn và độ nhạy thao tác kéo thả.
* Triển khai (Deploy) lên Vercel hoặc Netlify kèm CI/CD tự động chạy test mỗi khi cập nhật code.

---

## 8. Chiến lược Kiểm thử & Quản trị Rủi ro

### 8.1. Kiểm thử độ chính xác Vật lý
* **Unit Test bằng Vitest:** Mọi bộ giải vật lý (`NodalSolver`, `RayTracer2D`, `MechanicsRK4`) phải có bộ test đối chiếu với kết quả giải tích (ví dụ: sai số giữa kết quả mô phỏng và công thức lý thuyết phải nhỏ hơn $0.1\%$ khi tắt chế độ nhiễu).
* **Kiểm thử biên (Edge Cases):** Xử lý an toàn các trường hợp chia cho $0$ (điện trở bằng $0$, vật đặt đúng tiêu điểm $d = f$, đoản mạch nguồn).

### 8.2. Rủi ro thường gặp & Giải pháp
| Rủi ro | Ảnh hưởng | Giải pháp giảm thiểu |
| :--- | :--- | :--- |
| Bộ giải vật lý bị lag trên thiết bị yếu khi vẽ nhiều đối tượng | Trải nghiệm giật, khó thao tác kéo thả | Tách vòng lặp tính toán vật lý ra khỏi React state; chỉ cập nhật DOM/Canvas qua `requestAnimationFrame` hoặc Web Worker khi cần. |
| Giao diện bị rối trên màn hình nhỏ / máy tính bảng | Khó bấm trúng các đầu cực nhỏ để nối dây | Tăng vùng nhận diện chạm (hit-box) cho đầu cực, cho phép thu gọn bảng hướng dẫn (collapsible drawer). |
| Lệch kiến trúc khi thêm lĩnh vực có cơ chế quá khác biệt | Phải sửa nhiều code trong Core | Luôn kiểm chứng `Core Lab Shell` sớm ở Giai đoạn 2 (Quang học) và Giai đoạn 4 (Cơ học dùng Canvas) trước khi sản xuất hàng loạt bài học. |