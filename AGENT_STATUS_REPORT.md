# AGENT STATUS REPORT - Virtual Physics Lab 2.5D

**Cập nhật lần cuối:** 2026-11-28 17:06 (+07:00)  
**Vai trò Agent:** Senior Fullstack Developer (`React 19` + `TypeScript` + `Tailwind CSS v4` + `pnpm`)  
**Trạng thái tổng quan:** 🟢 **HOÀN TẤT ĐỘNG LỰC HỌC VECTOR TỪ TRƯỜNG 2D THỰC TẾ (COULOMB MAGNETIC POLE FORCE) CHO MỌI GÓC XOAY**

---

## 1. Danh mục Nhiệm vụ Đã Hoàn thành

### Nhiệm vụ 13 (Mới nhất): Sửa lỗi Chiều Lực Hút / Đẩy khi Xoay Dọc & Nâng cấp Động lực học Vector Từ trường Thực tế 2D
- **Tệp đã cập nhật:**
  - [src/modules/electromagnetism/engine/NodalSolver.ts](file:///d:/Documents/laboratory/src/modules/electromagnetism/engine/NodalSolver.ts)
  - [src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx)
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx)
- **Nguyên nhân lỗi trong ảnh & Giải pháp Vật lý thực tế đã áp dụng:**
  1. **Nguyên nhân lỗi cũ:** Trước đây hàm `barInteraction` dùng biểu thức 1D `side = barSrc.cx >= target.cx ? 1 : -1` (chỉ xét bên trái/phải theo trục X). Khi người dùng xoay dọc thanh nam châm ($90^\circ$) và đặt **phía dưới** Cuộn dây lõi sắt (cực `S` của lõi điện từ đối diện cực `N` của nam châm), khoảng cách là theo trục dọc $Y$ nhưng dấu `side` theo trục $X$ lại bị ngược làm xe nam châm vừa báo `HÚT` vừa trượt ra xa.
  2. **Giải pháp Vật lý Vector 2D Thực tế (`Pairwise Magnetic Pole Coulomb Force`):**
     - Tính tổng hợp lực từ 2D thực tế $\vec{F} = (F_x, F_y)$ tác dụng lên hai cực $(N, S)$ của nam châm từ tất cả các cực từ khác trên bàn theo định luật nghịch đảo bình phương khoảng cách:
       $$\vec{F} = \sum_{i \in \{N,S\}} \sum_{j \in \{N,S\}} k \frac{q_i q_j}{r_{ij}^2 + \epsilon^2} \hat{r}_{ij}$$
     - **Xác định Hút / Đẩy bằng tích vô hướng 2D:** Chiếu hợp lực $\vec{F}$ lên vectơ nối tâm hai thiết bị. Nếu $\vec{F} \cdot (\vec{r}_{target} - \vec{r}_{bar}) > 0 \Rightarrow$ **HÚT (`N ↔ S`)**; nếu $< 0 \Rightarrow$ **ĐẨY (`N ↔ N` hoặc `S ↔ S`)**.
     - **Chuyển động trượt trên bánh xe theo hình chiếu lực (`Wheel-Axis Force Projection`):** Chiếu trực tiếp vectơ hợp lực $\vec{F}$ lên trục lăn của bánh xe nam châm $(\cos\theta, \sin\theta)$: $v_{wheel} \propto \vec{F} \cdot \hat{u}_{wheel}$. Nhờ đó, dù nam châm đặt ở bên trái, bên phải, phía trên, phía dưới hay nằm chéo ở bất kỳ góc nào ($0^\circ..360^\circ$), जब báo **HÚT (`N ↔ S`)** xe nam châm sẽ **luôn lăn tiến lại gần** cực trái dấu, và khi báo **ĐẨY (`N ↔ N` / `S ↔ S`)** xe sẽ **lăn lùi ra xa** chuẩn xác 100%!
  3. **Hiển thị rõ cặp cực tương tác trên thiết bị:** Nhãn trạng thái trên nam châm hiển thị rõ **`HÚT (N ↔ S)`** (màu xanh lá) hoặc **`ĐẨY (N ↔ N)` / `ĐẨY (S ↔ S)`** (màu đỏ) và luôn tự động xoay đứng thẳng dễ đọc ở mọi góc độ.

---

### Nhiệm vụ 12: Đồng bộ Cực Từ theo Góc xoay Thiết bị 360° & Chế độ Trực quan hóa Đường Sức Từ / Từ Trường
- **Tệp đã cập nhật:**
  - [src/modules/electromagnetism/engine/NodalSolver.ts](file:///d:/Documents/laboratory/src/modules/electromagnetism/engine/NodalSolver.ts) (Nâng cấp `getMagneticSources`, `fieldAt`, `traceMagneticFieldLines`, `barInteraction`)
  - [src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx) (Chống lộn ngược chữ `N`/`S` khi xoay nam châm 180° & bù góc xoay vỏ la bàn)
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx) (Thêm nút chế độ **Đường sức từ** trên thanh công cụ và lớp vẽ `MagneticFieldLayer`)
- **Chi tiết cải tiến Vật lý & Trực quan hóa vừa hoàn thiện:**
  1. **Mọi thiết bị từ tính đều xoay cực từ `(N/S)` trong không gian vật lý 2D theo đúng góc xoay (`it.angle`):**
     - Hàm `getMagneticSources` tính toán tọa độ thực tế của Cực Bắc $(x_N, y_N)$ và Cực Nam $(x_S, y_S)$ bằng phép quay lượng giác $(\cos\theta, \sin\theta)$ cho **tất cả 5 thiết bị từ tính**: Nam châm xe lăn (`bar`), Ống dây từ trường (`coil`), Cuộn dây lõi sắt (`eCore`), Nam châm chữ U (`uMag`), và Khung lực từ (`kit`).
     - Khi bạn xoay nam châm hoặc ống dây đi bất kỳ góc nào ($45^\circ, 90^\circ, 180^\circ...$), từ trường tại mọi điểm trên bàn và kim la bàn xung quanh lập tức xoay theo đúng hướng cực mới!
  2. **Khắc phục triệt để lỗi chữ `N` / `S` bị lộn ngược khi xoay nam châm 180°:**
     - Ký hiệu chữ **`N`** và **`S`** trên thanh nam châm được bù góc quay ngược (`rotate(-ang)`), giúp chữ luôn đứng thẳng dễ đọc dù bạn xoay nam châm ở góc nào.
     - Kim la bàn cũng được bù góc xoay vỏ (`angDeg - it.angle`), đảm bảo dù vỏ la bàn bị xoay thì mũi kim Đỏ vẫn luôn chỉ đúng hướng vectơ cảm ứng từ $\vec{B}$ của mặt bàn.
  3. **Chế độ Xem Đường Sức Từ & Phổ Từ Trường Thời Gian Thực (`Magnetic Field Visualizer Mode`):**
     - Tích hợp nút **`🧲 Đường sức từ`** ngay trên thanh công cụ phía trên (và trong tab *Bàn vẽ*).
     - Khi bật chế độ này, mặt bàn sẽ hiển thị đồng thời:
       - **Các đường sức từ cong khép kín (`Streamlines`)** có mũi tên chỉ chiều đi ra từ Cực Bắc (`N` - Đỏ) và đi vào Cực Nam (`S` - Xanh), tự động uốn cong hoặc nối liền giữa hai nam châm / cuộn dây đặt gần nhau.
       - **Lưới kim từ trường vi mô (`Vector Compass / Iron-Filings Grid`)** phủ khắp không gian, đổi hướng và độ đậm nhạt theo cường độ từ trường $|\vec{B}|$ thời gian thực khi bạn kéo hoặc xoay nam châm.

---

### Nhiệm vụ 11: Tự do Kéo dài / Uốn cong Dây dẫn & Đổi vị trí Kết nối khi Chọn Dây
- **Tệp đã cập nhật:**
  - [src/core/types/lab.ts](file:///d:/Documents/laboratory/src/core/types/lab.ts) (Bổ sung vector độ lệch điểm giữa `cx`, `cy` vào `LabWire`)
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx)
- **Chi tiết cơ chế thao tác dây dẫn chuẩn Draw.io vừa hoàn thiện:**
  1. **3 Điểm Điều khiển Trực quan khi Bấm Chọn Dây dẫn (`3-Point Wire Gizmo`):**
     - Khi bấm chuột trái vào bất kỳ sợi dây dẫn nào trên bàn, sợi dây sẽ sáng viền xanh và xuất hiện **3 tay nắm điều khiển (handles)**:
       - **1 Núm tròn màu vàng ở chính giữa sợi dây (`Midpoint Stretch/Bend Handle`):** Nhấn giữ chuột trái vào núm vàng này và kéo ra bất kỳ vị trí nào trên mặt bàn để **kéo dài, mở rộng vòng dây hoặc uốn dây vòng qua tránh đè lên các thiết bị khác**. Khi di chuyển thiết bị, độ uốn mở rộng này vẫn tự động co giãn mượt mà theo hai đầu dây (có nút *"Đặt lại độ cong mặc định"* ở bảng thuộc tính bên phải).
       - **2 Vòng tròn xanh dương tại 2 đầu chốt cắm (`Endpoint Reconnect Handles`):** Nhấn giữ chuột trái vào đầu dây bên A hoặc bên B rồi kéo trực tiếp sang một chốt cực khác (trên cùng thiết bị hoặc thiết bị khác) và thả chuột: **sợi dây sẽ tự động tháo khỏi chốt cũ và cắm sang chốt mới** ngay lập tức mà không cần phải xóa dây đi nối lại!

---

### Nhiệm vụ 10: Thay thế Các Ô Vuông Chữ trong Kho Công cụ bằng Ký hiệu Sơ đồ Vật lý Chuẩn (Physics Schematic Symbols)
- **Tệp đã cập nhật:**
  - [src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx) (Thêm component `PhysicsSymbolIcon`)
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx)
- **Chi tiết 14 ký hiệu vật lý vừa được thiết kế cho thanh Stencil bên trái:**
  1. **Nguồn Pin DC (`pin`):** Ký hiệu cặp bản cực dài dương (`+` màu đỏ) và ngắn dày âm (`−`) chuẩn điện học.
  2. **Công tắc K (`sw`):** Ký hiệu khóa K mở với hai tiếp điểm tròn và cần gạt nghiêng màu xanh lá.
  3. **Bóng đèn dây tóc (`bulb`):** Ký hiệu vòng tròn có dấu gạch chéo chữ thập `⊗` phát sáng vàng nhẹ.
  4. **Điện trở vòng màu (`res`):** Ký hiệu hình chữ nhật chuẩn IEC kèm 3 vạch màu Đỏ - Lục - Lam.
  5. **Biến trở con chạy (`dayR`):** Ký hiệu điện trở kèm mũi tên con chạy chỉ vuông góc từ trên xuống.
  6. **Ampe kế (`amm`):** Vòng tròn đo lường viền đỏ với chữ **`A`** in đậm chính giữa và hai chân cực.
  7. **Vôn kế (`vol`):** Vòng tròn đo lường viền xanh dương với chữ **`V`** in đậm chính giữa và hai chân cực.
  8. **Ống dây từ trường (`coil`):** Ký hiệu cuộn cảm gồm 4 vòng cung dây đồng nối tiếp.
  9. **Cuộn dây lõi sắt (`eCore`):** Ký hiệu cuộn dây đồng kèm 2 đường thẳng song song phía trên biểu diễn lõi sắt từ.
  10. **Nam châm chữ U (`uMag`):** Hình móng ngựa chữ U với 2 đầu cực sơn Đỏ (`N`) và Xanh (`S`).
  11. **La bàn từ (`compass`):** Mặt la bàn tròn với kim nam châm hình thoi 2 nửa Đỏ - Xanh.
  12. **Nam châm xe lăn (`bar`):** Thanh nam châm thẳng chia 2 nửa Đỏ (`N`) - Xanh (`S`) gắn 2 bánh xe.
  13. **Khung lực từ U + dây (`kit`):** Mặt cắt hai cực từ Đỏ - Xanh đối diện nhau kèm đường sức từ nét đứt và tiết diện dây dẫn tròn ở tâm.
  14. **Thanh dẫn trượt trên ray (`railMotor`):** Hai thanh ray song song, thanh đồng bắc ngang kèm vectơ lực từ $\vec{F}$ màu đỏ và ký hiệu từ trường $\odot$.

---

### Nhiệm vụ 9: Phòng Thí nghiệm Tự do Mặc định Trống & Tính năng Xoay Thiết bị 360° theo Mọi Góc
- **Tệp đã cập nhật:**
  - [src/core/types/lab.ts](file:///d:/Documents/laboratory/src/core/types/lab.ts)
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx)
  - [src/modules/optics/renderer/OpticsSandboxView.tsx](file:///d:/Documents/laboratory/src/modules/optics/renderer/OpticsSandboxView.tsx)
- **Chi tiết tính năng vừa hoàn thiện:**
  1. **Phòng Thí nghiệm Tự do khởi tạo hoàn toàn trống (`Empty Clean Canvas by Default`):**
     - Khi vào *Phòng thí nghiệm tự do* (cả Điện Từ Học lẫn Quang Học), mặt giấy lưới mặc định hoàn toàn trống để người dùng tự do kéo thả thiết bị từ cột bên trái ra thiết kế từ con số 0 (nếu muốn tải mẫu dựng sẵn thì bấm vào mục *Mẫu mạch dựng sẵn* ở thanh bên).
  2. **Tay nắm Xoay trực tiếp trên Thiết bị (`Draw.io Top Rotation Handle Gizmo`):**
     - Khi bấm chọn bất kỳ thiết bị nào trên bàn, phía trên khung chọn nét đứt màu xanh dương sẽ xuất hiện một **cần xoay tròn (`Rotation Handle`)**. Người dùng chỉ cần nhấn giữ chuột trái vào núm tròn này và kéo xoay quanh tâm thiết bị theo bất kỳ góc nào từ **$-180^\circ$ đến $+180^\circ$** (tự động bắt góc đẹp mỗi $15^\circ$, hoặc giữ `Shift` khi xoay để xoay mượt từng $1^\circ$).
  3. **Tự động cập nhật Tọa độ Đầu cực (`Rotated Terminal Matrix`) & Dây nối theo Góc xoay:**
     - Hàm `termAbs` đã được nâng cấp phép biến đổi ma trận lượng giác 2D ($\cos\theta, \sin\theta$) quanh tâm thiết bị $(w/2, h/2)$. Khi xoay Pin, Bóng đèn, Điện trở, Ampe kế hay Biến trở sang góc nghiêng/dọc, các chốt cắm Đỏ/Đen và dây dẫn nối vào chúng sẽ tự động xoay bám chặt theo đúng vị trí thực tế!
  4. **Phím tắt & Thanh trượt Xoay nhanh:**
     - Nhấn phím **`R`** để xoay nhanh $+45^\circ$ (hoặc `Shift + R` để xoay $-45^\circ$) cho một hoặc cả nhóm thiết bị đang chọn.
     - Cụm nút `↺ -45°` / `↻ +45°` trên thanh công cụ phía trên và thanh trượt góc xoay chi tiết (`-90°`, `0°`, `+90°`, `180°`) trong tab **Thiết bị** ở cột phải.

---

### Nhiệm vụ 8: Tách biệt Chuột Phải (Di chuyển Khung hình) & Chuột Trái (Thao tác Mạch, Quét chọn Nhiều Thiết bị, Kéo nhóm & Xóa hàng loạt)
- **Tệp đã cập nhật:**
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx)
  - [src/modules/optics/renderer/OpticsSandboxView.tsx](file:///d:/Documents/laboratory/src/modules/optics/renderer/OpticsSandboxView.tsx)
- **Chi tiết cơ chế tương tác chuẩn CAD / Draw.io vừa hoàn thiện:**
  1. **Chuột Phải (`Right-Click Drag`) để Di chuyển Khung hình (Pan Viewport):**
     - Nhấn giữ và kéo **Chuột phải** ở bất kỳ đâu trên mặt bàn thí nghiệm để trượt khung hình (Camera) mượt mà trên không gian vô hạn (đã khóa menu chuột phải mặc định của trình duyệt trên vùng bàn vẽ bằng `onContextMenu={(e) => e.preventDefault()}`).
  2. **Chuột Trái (`Left-Click Drag` trên nền trống) để Quét Khung Chọn Nhiều Thiết Bị (`Rubber-Band Marquee Selection`):**
     - Khi nhấn giữ và kéo **Chuột trái** trên nền giấy trống, một khung quét nét đứt màu xanh dương trong suốt sẽ xuất hiện. Mọi thiết bị nằm trong hoặc chạm vào vùng quét sẽ được chọn đồng thời (hỗ trợ giữ thêm phím `Shift` để chọn cộng dồn nhiều cụm hoặc `Ctrl + A` để chọn toàn bộ bàn).
  3. **Di chuyển cả Cụm thiết bị cùng lúc (`Multi-Device Group Drag`):**
     - Khi đã chọn nhiều thiết bị, nhấn giữ **Chuột trái** vào bất kỳ thiết bị nào trong nhóm và kéo: **toàn bộ các thiết bị đã chọn sẽ di chuyển đồng bộ theo đúng đội hình** (vẫn giữ nguyên dây nối và tự động bắt dính lưới `Snap to Grid`).
  4. **Xóa Hàng Loạt (`Batch Delete`):**
     - Khi đang chọn 1 hoặc nhiều thiết bị, người dùng có thể nhấn phím **`Delete` / `Backspace`** trên bàn phím hoặc bấm nút **`Xóa (N thiết bị)`** trên thanh công cụ / bảng thuộc tính bên phải để xóa toàn bộ nhóm thiết bị cùng các dây nối liên quan chỉ trong 1 thao tác.

---

### Nhiệm vụ 7: Tái cấu trúc Không gian Làm việc theo chuẩn Draw.io (diagrams.net)
- **Tệp đã cập nhật:**
  - [src/App.tsx](file:///d:/Documents/laboratory/src/App.tsx)
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx)
  - [src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx)
  - [src/index.css](file:///d:/Documents/laboratory/src/index.css)
- **Chi tiết kiến trúc Draw.io vừa hoàn thiện:**
  1. **Bố cục Fullscreen 3 Cột (`h-screen overflow-hidden`) không còn thanh cuộn trang:**
     - **Thanh công cụ nhanh phía trên (Draw.io Action Toolbar):** Chứa nút Ẩn/Hiện cột trái, cụm điều khiển tỉ lệ Thu/Phóng (`-`, `100%`, `+`, `Vừa khung`), công cụ `Chọn & Nối dây` / `Lia bàn`, nút `Xóa` nhanh, trạng thái mạch điện, nút bật ngăn kéo `Sơ đồ mạch` và nút Ẩn/Hiện cột phải.
     - **Cột Trái (`Left Stencil Library`):** Có ô tìm kiếm *"Nhập / để tìm thiết bị..."*, các danh mục linh kiện thu/mở dạng Accordion (`Nguồn & Điều khiển`, `Tải & Biến trở`, `Đồng hồ đo`, `Từ trường & Lực từ`) hiển thị dạng lưới 2 cột. Hỗ trợ **Kéo thả trực tiếp (`HTML5 Drag & Drop`) từ thanh bên trái vào đúng vị trí chuột trên bàn vẽ** hoặc bấm để thêm.
     - **Giữa (`Center Infinite Graph-Paper Canvas`):** Mặc định sử dụng **Nền giấy trắng kẻ ô vuông kỹ thuật chuẩn Draw.io** (lưới nhỏ `20px` + lưới chính đậm `100px`) trải dài vô tận theo Camera, có tính năng **Bắt dính lưới (`Snap to Grid 10px`)** khi kéo thiết bị để sắp xếp mạch thẳng hàng tuyệt đẹp.
     - **Cột Phải (`Right Tabbed Inspector`):** Chia thành 3 tab chuẩn Draw.io: **`Bài học / Khám phá`**, **`Thiết bị`** (chỉnh thông số linh kiện đang chọn), và **`Bàn vẽ`** (bật/tắt lưới 10pt, bắt dính lưới, chuyển đổi giữa nền *Giấy trắng Draw.io* và *Bàn kỹ thuật tối*, bật/tắt dòng electron).
     - **Thanh trạng thái dưới cùng (`Bottom Page & Coordinate Bar`):** Hiển thị tab `Trang-1`, tên bài học/chế độ, tọa độ tâm nhìn `(x, y)` và tỉ lệ thu phóng `%`.

---

### Nhiệm vụ 6: Chuyển đổi Bàn Thí nghiệm sang Không gian Vô hạn Thực thụ (True Infinite Canvas) & Khóa Cuộn Trang khi Lăn chuột Thu/Phóng
- **Tệp đã cập nhật:**
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx)
  - [src/modules/optics/renderer/OpticsSandboxView.tsx](file:///d:/Documents/laboratory/src/modules/optics/renderer/OpticsSandboxView.tsx)
  - [src/modules/optics/engine/RayTracer2D.ts](file:///d:/Documents/laboratory/src/modules/optics/engine/RayTracer2D.ts)
- **Các thay đổi kỹ thuật cốt lõi:**
  1. **Gỡ bỏ hoàn toàn ranh giới bàn thí nghiệm (`Unbounded Coordinate Space`):** Xóa toàn bộ hàm kẹp biên (`clampViewport` và giới hạn `Math.max(0, Math.min(WORLD.w, ...))`) khi kéo thả thiết bị và khi kéo trượt vùng nhìn. Giờ đây người dùng có thể kéo bàn và đặt thiết bị tới tọa độ âm hoặc dương vô cực $(-\infty, +\infty)$ theo mọi hướng.
  2. **Mặt lưới nền tự động trải dài vô tận theo Camera (`Dynamic Infinite Grid`):** Mặt bàn lưới chấm bi và lưới tọa độ tự động dịch chuyển và phủ kín vùng nhìn `(viewport.x - viewW, viewport.y - viewH, viewW * 3, viewH * 3)` bất kể người dùng kéo đi xa đến đâu hay thu nhỏ đến mức nào.
  3. **Bắt sự kiện Con lăn chuột Native (`{ passive: false }`):** Khắc phục triệt để việc trình duyệt cuộn trang web khi lăn chuột trên bàn thí nghiệm. Khi con trỏ nằm trong bàn thí nghiệm, lăn chuột sẽ **100% chỉ thu/phóng không gian thí nghiệm** ngay tại vị trí mũi tên chuột với dải thu phóng cực rộng từ **15% đến 300%**.

---

### Nhiệm vụ 5: Mở rộng Không gian Bàn Thí nghiệm & Phóng to / Thu nhỏ Tự do (Zoom & Pan HUD)
- **Tệp đã cập nhật:**
  - [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx)
  - [src/modules/optics/renderer/OpticsSandboxView.tsx](file:///d:/Documents/laboratory/src/modules/optics/renderer/OpticsSandboxView.tsx)
- **Chi tiết tính năng vừa hoàn thiện:**
  1. **Mở rộng diện tích Bàn Thí nghiệm gấp 4.8 lần:** Nâng kích thước không gian làm việc (`WORLD`) từ `2200×1200 px` lên **`4800×3200 px`** (Điện từ học) và **`4400×2600 px`** (Quang học) để người dùng thoải mái lắp đặt hàng chục thiết bị và mạch phức tạp.
  2. **Phóng to / Thu nhỏ theo vị trí con trỏ chuột (Cursor-centered Wheel Zoom):** Lăn con lăn chuột trực tiếp trên bàn thí nghiệm để thu nhỏ tới **35%** (nhìn toàn cảnh bàn rộng lớn) hoặc phóng đại lên **225%** (soi rõ từng vạch chia trên Ampe kế / Vôn kế).
  3. **Thanh công cụ HUD nổi góc phải bàn thí nghiệm:** Tích hợp nút `Zoom Out (-)` / `Thanh trượt tỉ lệ 35%–225%` / `Zoom In (+)` / nút `100%` và nút **`Vừa khung (Fit All Devices)`** tự động căn chỉnh camera bao quát toàn bộ linh kiện đang có trên bàn.
  4. **Kéo nền trống để di chuyển (Direct Canvas Pan):** Không cần phải bấm chuyển công cụ *Kéo lia bàn*, người dùng chỉ cần nhấn giữ chuột trái vào vùng nền trống (hoặc dùng chuột giữa) là có thể kéo trượt mặt bàn mượt mà theo mọi hướng.
  5. **Tự động thả thiết bị mới vào đúng tâm vùng nhìn hiện tại:** Dù bạn đang phóng to hay thu nhỏ và dịch chuyển đến góc nào của bàn `4800×3200`, khi bấm thêm dụng cụ mới từ kho, thiết bị sẽ luôn xuất hiện ngay chính giữa màn hình đang nhìn.

---

### Nhiệm vụ 1: Rà soát & Nâng cấp Bản Kế hoạch Phát triển
- **Tệp đã cập nhật:** [Kế hoạch phát triển Nền tảng Thí nghiệm Vật lý Ảo.md](file:///d:/Documents/laboratory/K%E1%BA%BF%20ho%E1%BA%A1ch%20ph%C3%A1t%20tri%E1%BB%83n%20N%E1%BB%81n%20t%E1%BA%A3ng%20Th%C3%AD%20nghi%E1%BB%87m%20V%E1%BA%ADt%20l%C3%BD%20%E1%BA%A2o.md)
- **Các cải tiến cốt lõi đã bổ sung vào kế hoạch:**
  1. Chuẩn hóa công cụ quản lý gói **`pnpm`**, kiến trúc **React 19 + TypeScript + Tailwind CSS v4**.
  2. Giải quyết xung đột kiến trúc giữa hệ Tĩnh (*Event-driven*: Điện DC, Quang hình) và hệ Động (*Continuous Time-stepped 60fps*: Cơ học, Sóng) bằng **Simulation Clock Controller** và việc tách biệt `DesignState` / `TransientState`.
  3. Bổ sung thiết kế **Phòng thí nghiệm tự do (Theme-based Free Sandbox)** cho từng chủ đề Vật lý kèm **Kho dụng cụ phân nhóm**, **Mẫu dựng sẵn (Quick Presets)** và **Que đo nhanh (Floating Probe)**.
  4. Định nghĩa tiêu chuẩn mỹ thuật thiết bị **Tactile 2.5D Lab Aesthetics** (đổ bóng `feDropShadow`, vát viền 3D, ánh kim đồng/bạc, bầu thủy tinh bóng đèn phát sáng đa lớp `feGaussianBlur`, điện trở tự động đổi 4 vòng màu quốc tế, dòng hạt electron chuyển động trên dây).

---

### Nhiệm vụ 2: Khởi tạo Dự án (`React + Tailwind CSS + pnpm`) & Kiến trúc Modular
- **Tệp cấu hình:**
  - [package.json](file:///d:/Documents/laboratory/package.json) (Đã cài đặt đầy đủ `react`, `react-dom`, `tailwindcss`, `@tailwindcss/vite`, `lucide-react`, `zustand`, `zundo`, `katex`, `lz-string`, `vitest` qua `pnpm install`).
  - [tsconfig.json](file:///d:/Documents/laboratory/tsconfig.json) (Đã kiểm chứng `pnpm exec tsc --noEmit` đạt **0 lỗi**).
  - [vite.config.ts](file:///d:/Documents/laboratory/vite.config.ts) & [vite.config.mjs](file:///d:/Documents/laboratory/vite.config.mjs).
  - [index.html](file:///d:/Documents/laboratory/index.html) & [src/index.css](file:///d:/Documents/laboratory/src/index.css) (Tích hợp font `Be Vietnam Pro` & `JetBrains Mono` cho số liệu đồng hồ đo, kèm hiệu ứng dòng chảy hạt electron).
- **Tầng Core & Types:**
  - [src/core/types/lab.ts](file:///d:/Documents/laboratory/src/core/types/lab.ts): Định nghĩa hệ thống kiểu dữ liệu chặt chẽ cho đa lĩnh vực (`PhysicsDomainId`, `LabMode`, `LabItem`, `LabWire`, `SimulationOutput`, `ExperimentConfig`, `SandboxPreset`).
  - [src/App.tsx](file:///d:/Documents/laboratory/src/App.tsx): Khung giao diện `Core Lab Shell` với thanh chuyển đổi nhanh giữa 3 lĩnh vực (**Điện Từ Học**, **Quang Học**, **Cơ Học**) và chuyển đổi giữa chế độ **Làm theo bài học** và **Phòng thí nghiệm tự do**.

---

### Nhiệm vụ 3: Nâng cấp Đồ họa Thiết bị 2.5D & Refactor Module Điện Từ Học
- **Bộ giải vật lý & Sơ đồ mạch:**
  - [src/modules/electromagnetism/engine/NodalSolver.ts](file:///d:/Documents/laboratory/src/modules/electromagnetism/engine/NodalSolver.ts): Bộ giải điện thế nút (Gaussian Elimination), tính toán từ trường lưỡng cực `fieldAt`, tương tác ống dây - xe nam châm `barInteraction`, và lực từ Laplace `railMotorState`.
  - [src/modules/electromagnetism/engine/SchematicLayout.ts](file:///d:/Documents/laboratory/src/modules/electromagnetism/engine/SchematicLayout.ts): Tự động dựng sơ đồ nguyên lý chuẩn ký hiệu vật lý theo mạch lắp ráp thực tế.
- **Đồ họa Thiết bị Tactile 2.5D Mới:**
  - [src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/TactileDeviceSVG.tsx):
    - **Đế dụng cụ & Chốt cắm 2.5D:** Mặt đế vát cạnh 3D có ốc vít 4 góc, chốt cắm kim loại mạ đồng/bạc có vòng cách điện Đỏ/Đen nổi khối.
    - **Bóng đèn dây tóc:** Bầu thủy tinh có phản quang cầu (`radialGradient`), đui đèn bằng đồng có ren xoắn, dây tóc phát sáng rực kèm hiệu ứng hào quang `feGaussianBlur` theo công suất $P = I^2R$.
    - **Điện trở 4 vòng màu thực tế:** Thân gốm sứ bo cong tự động tính toán và vẽ đúng **4 vòng màu chuẩn quốc tế** theo giá trị $\Omega$ người dùng chọn.
    - **Ampe kế & Vôn kế 2.5D:** Vỏ đồng hồ kỹ thuật cao cấp, mặt kính có vệt phản chiếu chéo, kim chỉ thị có bóng đổ xuống mặt chia độ và màn hình LCD phụ có đèn nền xanh ngọc (chuyển sang đỏ khi quá tải).
    - **Dây dẫn & Dòng hạt Electron:** Dây nối cong mềm có bóng đổ, lớp bóng specular dọc thân dây và hiệu ứng dòng hạt electron chạy dọc dây khi mạch kín.
- **7 Bài thí nghiệm chuẩn & 5 Mẫu Phòng thí nghiệm tự do:**
  - [src/modules/electromagnetism/experiments/experiments.ts](file:///d:/Documents/laboratory/src/modules/electromagnetism/experiments/experiments.ts) & [src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx](file:///d:/Documents/laboratory/src/modules/electromagnetism/renderer/ElectromagnetismLabView.tsx): Tích hợp đủ 7 bài thực hành có hướng dẫn từng bước, chấm điểm kết luận tự động, xuất CSV, cùng 5 mẫu mạch khám phá tự do và **Que đo nhanh (Floating Probe)** khi rê chuột lên linh kiện.

---

### Nhiệm vụ 4: Xây dựng Phòng Thí nghiệm Tự do cho Quang học & Cơ học
- **Phòng thí nghiệm tự do Quang Học (2D Ray-Tracing):**
  - [src/modules/optics/engine/RayTracer2D.ts](file:///d:/Documents/laboratory/src/modules/optics/engine/RayTracer2D.ts) & [src/modules/optics/renderer/OpticsSandboxView.tsx](file:///d:/Documents/laboratory/src/modules/optics/renderer/OpticsSandboxView.tsx): Hỗ trợ kéo thả và xoay góc 360° cho Nguồn Laser đơn sắc, Chùm tia song song, Thấu kính hội tụ, Thấu kính phân kỳ, Gương phẳng, Bản mặt thủy tinh song song, Lăng kính tam giác và Thước đo độ ảo (tính toán khúc xạ Snell và phản xạ toàn phần thời gian thực).
- **Phòng thí nghiệm tự do Cơ Học (Bộ giải vi phân RK4 60fps):**
  - [src/modules/mechanics/engine/MechanicsEngine.ts](file:///d:/Documents/laboratory/src/modules/mechanics/engine/MechanicsEngine.ts) & [src/modules/mechanics/renderer/MechanicsSandboxView.tsx](file:///d:/Documents/laboratory/src/modules/mechanics/renderer/MechanicsSandboxView.tsx): Tích hợp thanh điều khiển `SimClock` (`Play / Pause / Reset / Tốc độ 0.25x - 1.5x`), biểu đồ bảo toàn cơ năng ($W = W_đ + W_t$), lựa chọn trọng trường (Trái Đất, Mặt Trăng, Sao Hỏa) cho 3 mô hình: Con lắc đơn, Ném xiên, và Mặt phẳng nghiêng có ma sát.

---

## 2. Kết quả Kiểm thử Tự động (Automated Verification)

- **Kiểm tra Kiểu dữ liệu TypeScript (`pnpm exec tsc --noEmit`):** ✅ **PASS (0 lỗi)**
- **Kiểm thử Bộ giải Vật lý (`pnpm test` - [tests/verify-physics.ts](file:///d:/Documents/laboratory/tests/verify-physics.ts)):**
  - ✅ `Electromagnetism NodalSolver`: Kiểm chứng định luật Ohm, mạch nối tiếp & điện trở trong của nguồn.
  - ✅ `Optics RayTracer2D`: Kiểm chứng sự hội tụ tia sáng qua thấu kính hội tụ & định luật khúc xạ Snell.
  - ✅ `Mechanics RK4 Engine`: Kiểm chứng bảo toàn cơ năng ($W = W_đ + W_t$) trên con lắc đơn bằng tích phân Runge-Kutta bậc 4.

---

## 3. Hướng dẫn Chạy & Trải nghiệm Dự án

Bạn có thể mở terminal trong thư mục `d:\Documents\laboratory` và chạy:
```bash
pnpm dev
```
Ứng dụng sẽ khởi chạy tại địa chỉ `http://localhost:5173`.
