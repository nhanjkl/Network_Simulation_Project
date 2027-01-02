# Đặc tả yêu cầu

# Đặc tả yêu cầu: Nền tảng mô phỏng và hỗ trợ thiết kế mạng văn phòng (ns-3)


> Tài liệu liên quan: [`SYSTEM_DESIGN.md`](SYSTEM_DESIGN.md), `schemas/experiment.schema.json`, `schemas/result.schema.json`
>
> **Nguồn chính thức là `schemas/`.** Nếu tài liệu này khác schema thì theo schema và báo để sửa tài liệu. Các điểm nhóm còn phải chốt nằm ở [mục 12](#12-quyết-định-nhóm-cần-chốt).

## 1. Bối cảnh và mục tiêu

Một văn phòng nhỏ cần quyết định nên lắp bao nhiêu Wi-Fi AP, đặt ở đâu, và có cần nâng băng thông đường truyền ra ngoài hay không. Thay vì đoán, người dùng mô tả văn phòng và lưu lượng trên web, hệ thống chạy mô phỏng **ns-3** cho từng phương án, rồi trình bày kết quả để so sánh và đưa ra khuyến nghị.

**Mục tiêu của đồ án:**

1. Xây dựng một ứng dụng web cho phép cấu hình kịch bản văn phòng, chạy mô phỏng ns-3 thật và xem kết quả.
2. So sánh ít nhất 3 phương án dưới cùng mức tải, chọn phương án "tốt nhất trong tập đã mô phỏng" theo tiêu chí công bố trước.
3. Kết quả kiểm chứng và tái lập được (cùng cấu hình + seed + run cho ra cùng số liệu).

**Không nằm trong phạm vi:** giao thức mới, tối ưu toàn cục, tự viết bộ mô phỏng, trình soạn thảo tự do / CAD, mạng nhiều tầng. Phần mở rộng chỉ làm sau khi xong phần bắt buộc.

## 2. Đối tượng sử dụng

| Vai trò | Nhu cầu |
| --- | --- |
| Người thiết kế mạng (người dùng chính) | Thử nhanh nhiều phương án, xem số liệu, nhận khuyến nghị có giải thích |
| Giảng viên / người chấm | Xem demo với số liệu ns-3 thật, kiểm tra tính tái lập, đọc giả định |
| Nhóm phát triển | Thêm phương án / mức tải bằng file cấu hình, không sửa code mô phỏng |

## 3. Kịch bản văn phòng chuẩn

| Thông số | Giá trị mặc định | Ghi chú |
| --- | --- | --- |
| Mặt bằng | 1 tầng, 20 m × 10 m (~200 m²) | Gốc (0,0) ở góc trên trái |
| Người dùng | 20–40 (mặc định 26 Wi-Fi + 4 máy bàn có dây) | |
| Wi-Fi AP | 1–4 AP, đặt tại vị trí định sẵn P1–P5 | P1 (2,2), P2 (18,2), P3 (10,5), P4 (2,8), P5 (18,8) |
| Mạng dây | LAN 100/1000 Mbps: mỗi AP một đường lên router, máy bàn chung một LAN với router | Chưa có switch riêng (D2) |
| Nút thắt | Liên kết router ↔ server (Internet), 1–1000 Mbps | Ít nhất 1 nút thắt |
| Lưu lượng | `web` (tương tác, OnOff TCP) và `file` (BulkSend TCP) | 2 profile |
| Mức tải | `low` (15 web + 3 file), `high` (20 web + 10 file) | 2 mức |

**Ba phương án so sánh bắt buộc:**

| Phương án | AP | Nút thắt | Ý nghĩa |
| --- | --- | --- | --- |
| A – baseline | 2 AP (P1, P2) | 50 Mbps | Hiện trạng |
| B – nâng Wi-Fi | 3 AP (P1, P2, P3) | 50 Mbps | Chỉ đầu tư thêm AP |
| C – nâng Wi-Fi + băng thông | 3 AP (P1, P2, P3) | 100 Mbps | Thêm AP và nâng gói cước |

## 4. Yêu cầu chức năng

Mã F1–F6 khớp với handout. Mức ưu tiên: **M** = bắt buộc, **S** = nên có, **C** = có thì tốt.

### F1. Thiết lập kịch bản

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| F1.1 | Chọn mẫu văn phòng `office-basic` (20 × 10 m) | M |
| F1.2 | Chọn số AP (1–4) và vị trí mỗi AP từ danh sách P1–P5, không trùng; chọn kênh 36/40/44/48 | M |
| F1.3 | Nhập số máy bàn có dây (0–10) và tốc độ LAN (100/1000 Mbps) | M |
| F1.4 | Nhập thông số nút thắt: băng thông, độ trễ, kích thước hàng đợi | M |
| F1.5 | Xem sơ đồ 2D mặt bằng với vị trí AP đã chọn | S |
| F1.6 | Mở nhanh 3 phương án mẫu A/B/C (frontend lấy qua `GET /api/scenarios`, backend đọc thư mục `scenarios/`) | M |

### F2. Cấu hình lưu lượng

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| F2.1 | Chọn mức tải `low` / `high`; chọn mức thì điền sẵn số phiên | M |
| F2.2 | Chỉnh số người dùng Wi-Fi (1–40) và số phiên mỗi profile `web`, `file` | M |
| F2.3 | Nhập thời gian mô phỏng, thời gian khởi động (warm-up), seed, run | M |
| F2.4 | Hiển thị giả định của từng profile (kích thước gói, tốc độ, phân phối bật/tắt), lấy qua `GET /api/meta/profiles` | S |

### F3. Chạy mô phỏng

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| F3.1 | Gửi cấu hình lên backend; backend kiểm tra hợp lệ, sai thì trả lỗi từng trường (HTTP 422) | M |
| F3.2 | Chạy chương trình ns-3 `office-sim` ở nền, không chặn giao diện | M |
| F3.3 | Hiển thị danh sách lần chạy và trạng thái `queued → running → done / error` | M |
| F3.4 | Khi lỗi, hiển thị thông báo dễ hiểu (cấu hình sai, lỗi mô phỏng, quá thời gian) | M |
| F3.5 | Chạy hàng loạt một thí nghiệm (nhiều phương án × mức tải × run) bằng một thao tác; ghép config theo SYSTEM_DESIGN mục 4.3 | S |

### F4. Hiển thị kết quả

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| F4.1 | Vẽ topology: AP, máy trạm (STA nối AP nào), router, server, nút thắt | M |
| F4.2 | Hiển thị chỉ số tổng: throughput (Mbps), độ trễ đầu cuối trung bình (ms), mất gói (%) / PDR (%), jitter (ms) | M |
| F4.3 | Hiển thị chỉ số theo profile (`web`, `file`) và theo từng luồng | M |
| F4.4 | Biểu đồ (cột / hộp) cho throughput, độ trễ, mất gói | M |
| F4.5 | Ghi rõ đơn vị, công thức và khoảng đo bên cạnh mỗi chỉ số | S |

### F5. So sánh và khuyến nghị

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| F5.1 | So sánh ≥ 3 phương án dưới **cùng mức tải**, lấy trung bình ± độ lệch qua ≥ 3 run | M |
| F5.2 | Đánh dấu phương án vi phạm ràng buộc (mục 6) | M |
| F5.3 | Đưa ra phương án khuyến nghị kèm lời giải thích (vì sao chọn, vì sao loại phương án khác) | M |
| F5.4 | Tính chi phí theo bảng giá công bố (`scenarios/price-list.json`, lấy qua `GET /api/meta/prices`), công thức ở mục 8 | S |

### F6. Lưu, mở lại, chạy lại

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| F6.1 | Mỗi lần chạy lưu đầu vào (config), dữ liệu thô (`flowmon.xml`, log) và kết quả đã xử lý (`result.json`) | M |
| F6.2 | Mở lại một lần chạy cũ để xem kết quả | M |
| F6.3 | Nạp lại cấu hình của một lần chạy vào form để sửa và chạy lại | M |
| F6.4 | Xuất kết quả / bảng so sánh ra CSV | C |

## 5. Yêu cầu phi chức năng

| Mã | Nhóm | Yêu cầu |
| --- | --- | --- |
| NF1 | Tính đúng | Demo cuối dùng số liệu ns-3 thật; mô phỏng giả (`fake_ns3.py`) chỉ dùng khi phát triển và phải ghi `"simulator": "fake"` như schema |
| NF2 | Tái lập | Cùng config + `seed` + `run` cho kết quả giống hệt; phiên bản ns-3 cố định **3.47** |
| NF3 | An toàn | Người dùng chỉ gửi số liệu theo schema; backend **không** nhận mã C++ hay lệnh shell; gọi ns-3 bằng danh sách tham số cố định, không `shell=True` |
| NF4 | Kiểm tra đầu vào | Kiểm tra 2 lớp: backend (pydantic) và ns-3 (`LoadConfig`, mã thoát 2) |
| NF5 | Hiệu năng | Một lần chạy (30 s mô phỏng, 30 luồng) xong dưới ~2 phút trên laptop; timeout 600 s; tối đa 2 lần chạy song song |
| NF6 | Mở rộng | Thêm phương án / mức tải / profile bằng file JSON trong `scenarios/`, không sửa logic ns-3 |
| NF7 | Dễ dùng | Form có giá trị mặc định hợp lý, lỗi hiển thị cạnh ô sai, mọi chỉ số có đơn vị |
| NF8 | Triển khai | Có hướng dẫn cài đặt (Ubuntu 24.04 / WSL2, ns-3.47, Python 3.11+, Node 22), chạy mẫu và xử lý sự cố |
| NF9 | Bảo trì | Mỗi thành phần có README; JSON có `schema_version`; code qua Pull Request được review |
| NF10 | Kiểm thử | Backend có `pytest`; có bộ config sai để chứng minh kiểm tra đầu vào; JSON mẫu qua `scripts/check_json.py` |

## 6. Chỉ số và tiêu chí chọn phương án

### 6.1 Chỉ số (đo bằng FlowMonitor, chỉ tính luồng đi tới server, bỏ luồng ACK)

**ns-3 (`results.cc`) là nơi duy nhất tính chỉ số từng run.** Backend chỉ gộp nhiều run, so sánh và khuyến nghị (xem mục 12, ý D4).

| Chỉ số | Công thức | Đơn vị |
| --- | --- | --- |
| Throughput luồng | 8 × rxBytes / (timeLastRx − timeFirstTx) / 10⁶ | Mbps |
| Độ trễ trung bình | delaySum / rxPackets | ms |
| Jitter | jitterSum / (rxPackets − 1) | ms |
| Mất gói | (txPackets − rxPackets) / txPackets × 100 | % |
| PDR | 100 − mất gói | % |
| Tổng một run | throughput = tổng các luồng; trễ = Σ delaySum / Σ rxPackets; jitter = Σ jitterSum / Σ(rxPackets − 1) (chỉ tính luồng có rxPackets ≥ 2); mất gói = Σ(tx − rx) / Σ tx | |
| Gộp nhiều run | trung bình và **độ lệch chuẩn mẫu** (ddof = 1, vì n = 3) | |

**Khoảng đo:** FlowMonitor không tự cắt theo thời gian, nó đếm mọi gói từ lúc cài. Khoảng đo đúng là nhờ ứng dụng lưu lượng bắt đầu ở `warmup_s` và dừng ở `duration_s − 2` (theo `traffic-profiles.json`); 2 giây cuối để gói đang bay kịp tới server.

**Luồng không nhận gói nào:** `throughput_mbps` = 0; `mean_delay_ms`, `mean_jitter_ms`, `loss_pct` = `null` (theo schema). Luồng chỉ nhận 1 gói thì `mean_jitter_ms` = `null`.

### 6.2 Tiêu chí chọn (công bố trước khi chạy thí nghiệm)

1. **Ràng buộc** (đề xuất, **phải chốt trước khi chạy 18 run**, xem mục 12 ý D3): ở tải `high`, PDR của `web` ≥ 95 % và độ trễ trung bình của `web` ≤ 100 ms.
   - Chỉ xét lưu lượng `web` (`by_profile.web` trong result.json), không gộp với `file`. PDR = 100 − `loss_pct`.
   - So ngưỡng với trung bình qua các run của mỗi phương án.
   - Chi phí và throughput tổng không có ngưỡng đạt / không đạt, chỉ dùng ở bước 2 và 3.
   - Tải `low` chỉ để tham khảo: không xét ràng buộc, không đưa ra khuyến nghị.
2. Trong các phương án thỏa ràng buộc, chọn phương án **chi phí thấp nhất** theo bảng giá.
3. Nếu chi phí bằng nhau, chọn phương án có throughput tổng cao hơn.
4. Nếu không phương án nào thỏa, chọn phương án vi phạm ít nhất và ghi rõ là không đạt. "Vi phạm ít nhất" xét lần lượt:
   - ít ràng buộc không đạt hơn;
   - nếu bằng nhau, tổng mức vượt ngưỡng tương đối nhỏ hơn: max(0, trễ − 100) / 100 + max(0, mất gói − 5) / 5;
   - nếu vẫn bằng nhau, áp dụng bước 2 và 3. Ràng buộc không có số liệu thì tính là không đạt.

Lưu ý: chỉ số mô phỏng không đồng nghĩa với trải nghiệm người dùng thật (QoE).

## 7. Yêu cầu thí nghiệm

- 3 phương án (A, B, C) × 2 mức tải (low, high) × 3 run (seed cố định, `run` = 1, 2, 3) = **18 lần chạy**.
- Báo cáo ≥ 3 chỉ số bằng bảng và biểu đồ, có trung bình và độ lệch.
- Phân tích ít nhất 1 kết quả không hiển nhiên.
- Công bố giả định: mô hình truyền sóng, lưu lượng, thiết bị, bảng giá.

## 8. Giả định mô hình

| Hạng mục | Giả định |
| --- | --- |
| Wi-Fi | **802.11ac** 5 GHz, kênh 20 MHz, `MinstrelHtWifiManager`, mỗi AP một SSID và kênh theo config, các AP dùng chung một kênh vật lý mô phỏng (`YansWifiChannel`) |
| Truyền sóng | Mặc định của `YansWifiChannelHelper`: `LogDistancePropagationLossModel` (số mũ 3), `ConstantSpeedPropagationDelayModel` |
| Vị trí STA | Rải đều ngẫu nhiên trong [0.5, 19.5] × [0.5, 9.5] m theo `run`, đứng yên, nối AP gần nhất |
| Máy bàn | Vị trí cố định trên một hàng (y = 1 m), nối có dây |
| Nút thắt | Hàng đợi DropTail `queue_packets` gói (đã tắt FqCoDel mặc định), định tuyến tĩnh |
| Profile `web` | OnOff TCP, gói 1000 B, 1 Mbps khi bật, bật ~Exp(1 s), tắt ~Exp(2 s) |
| Profile `file` | BulkSend TCP, 20 MB mỗi phiên |
| Bảng giá | AP 3.000.000 đ (mua một lần); 50 Mbps 500.000 đ/tháng; 100 Mbps 900.000 đ/tháng |
| Chi phí so sánh | Kỳ tính **12 tháng**: tổng = số AP × giá AP + cước nút thắt/tháng × 12 (theo `price-list.json`). Ví dụ A = 2 × 3tr + 0,5tr × 12 = 12tr; B = 15tr; C = 9tr + 10,8tr = 19,8tr |

## 9. Sản phẩm bàn giao

1. Mã nguồn: frontend, backend, chương trình ns-3, script xử lý, file cấu hình.
2. Hướng dẫn triển khai (phiên bản ns-3, cài đặt, chạy mẫu, xử lý sự cố).
3. Kịch bản mẫu mở được trong ứng dụng (`scenarios/`).
4. Dữ liệu thí nghiệm (18 lần chạy: config, `flowmon.xml`, `result.json`).
5. Báo cáo 8 mục: bối cảnh, yêu cầu, kiến trúc, mô hình ns-3, phương pháp dữ liệu, thiết kế thí nghiệm, kết quả, hạn chế và hướng phát triển.
6. Demo với số liệu ns-3 thật.

## 10. Tiêu chí nghiệm thu

- [ ] Web → backend → ns-3 → biểu đồ chạy trọn luồng với cả A, B, C.
- [ ] Cấu hình sai bị chặn ở backend (422) và ở ns-3 (mã thoát 2).
- [ ] Chạy lại cùng config + seed + run cho kết quả giống hệt.
- [ ] Đủ 18 lần chạy, có bảng so sánh và khuyến nghị kèm giải thích.
- [ ] Thêm một phương án mới chỉ bằng một file JSON.
- [ ] Có hướng dẫn cài đặt để người ngoài nhóm chạy được.

## 11. Mốc thời gian

> Tình trạng 18/12/2026 (theo branch): `main` mới có JSON v1 và khung file. Topology + đọc config đã có trên `sim/topology` (Phong), khung React trên `frontend/results` (Hân), cả hai **chưa merge**. Chưa có code traffic/FlowMonitor (Trí), backend (Kiên, branch `kien` chưa có commit), form F1/F2 (Nhân). Hai mốc đầu đã trễ; nhóm cần dời lại các mốc trước demo nội bộ 23/12. Chi tiết: SYSTEM_DESIGN mục 11.

| Mốc | Ngày | Điều kiện đạt |
| --- | --- | --- |
| Phương án A chạy bằng CLI + web chạy với mô phỏng giả | 09/12/2026 (**trễ**, ngày mới: nhóm chốt) | `office-sim` ra `result.json` đúng mẫu |
| Backend gọi ns-3 thật | 16/12/2026 (**trễ**, ngày mới: nhóm chốt) | API chạy `office-sim` thay mô phỏng giả |
| Demo nội bộ trọn luồng | 23/12/2026 | Web → ns-3 → biểu đồ cho A, B, C |
| Đủ 18 run + phân tích | 30/12/2026 | Bảng, biểu đồ, 1 kết quả không hiển nhiên |
| Đóng băng tính năng | 31/12/2026 | Chỉ sửa lỗi, viết báo cáo |
| Nộp bài | 03/01/2027 | Mã nguồn, báo cáo, demo |

## 12. Quyết định nhóm cần chốt

Các điểm dưới đây ảnh hưởng tới code của nhiều người. Tài liệu chỉ ghi lại phương án gợi ý; nhóm chốt xong thì sửa mục này thành "Đã chốt" kèm ngày.

| Mã | Câu hỏi | Ai bị ảnh hưởng | Gợi ý | Trạng thái |
| --- | --- | --- | --- | --- |
| D1 | Phiên nào chạy trên máy nào? (30 phiên, 26 STA + 4 máy bàn) | Trí (`traffic.cc`), kết quả và tính tái lập | Gán cố định theo thứ tự: phiên `web` gán sta1, sta2, …; phiên `file` gán tiếp theo thứ tự sta → desk | Chưa chốt |
| D2 | Topology có node `switch` riêng không? | Phong (`topology.cc`), Hân (vẽ sơ đồ) | Schema cho phép node `switch` nhưng không bắt buộc. Code `sim/topology` hiện **không có switch**: mỗi AP nối thẳng router. Giữ như code thì ít việc nhất, Hân chỉ cần vẽ đúng `links` | Chưa chốt |
| D3 | Ngưỡng ràng buộc chọn phương án (mục 6.2) | Cả nhóm, báo cáo | PDR web ≥ 95 %, trễ web ≤ 100 ms ở tải high; cách chọn khi không phương án nào đạt ở mục 6.2 bước 4. Frontend đã làm theo gợi ý này | Chưa chốt, **phải chốt trước 18 run** |
| D4 | Ai tính chỉ số từng run? Repo có `backend/app/metrics/parser.py`, `calculator.py` | Trí, Kiên | ns-3 tính; backend chỉ gộp và so sánh. `parser.py`/`calculator.py` bỏ hoặc chỉ dùng để kiểm tra chéo | Chưa chốt |
| D5 | `api/experiments.py` dùng cho việc gì? (comment ghi "lưu, mở lại, tái chạy thí nghiệm (F6)", `ExperimentsPage` cũng ghi F6) | Kiên, Hân | Một thí nghiệm = một bộ run đã lưu: tạo bộ là chạy hàng loạt (F3.5), mở lại bộ là F6 | Chưa chốt |
| D6 | Mốc thời gian mới thay cho 09/12 và 16/12 | Cả nhóm | Dời sao cho demo nội bộ 23/12 vẫn giữ được | Chưa chốt |

