# Metrics

Code: `simulation/office-sim/results.cc`. Nguồn đo: FlowMonitor của ns-3.47, gắn trên mọi node (đo ở tầng IP).

## 1. Đo cái gì, trong khoảng nào

- **Chỉ tính luồng đi** (client -> server): IP đích là server và cổng đích là cổng của một phiên
  (web `5000 + i`, file `6000 + i`, `i` từ 1).
- Một kết nối TCP sinh **2 luồng** trong FlowMonitor vì luồng được phân biệt theo
  (IP nguồn, IP đích, giao thức, cổng nguồn, cổng đích). Chiều ACK đảo nguồn và đích nên là luồng khác, và bị lọc bỏ.
- Ứng dụng gửi từ `warmup_s` (phiên file lệch ngẫu nhiên thêm 0-2 s) đến `duration_s - 2`. Mô phỏng dừng ở `duration_s`.
- Khoảng đo throughput của mỗi luồng: từ gói đầu tiên được gửi đến gói cuối cùng nhận được.

## 2. Công thức

| Chỉ số | Công thức (một luồng) | Đơn vị | Khi không tính được |
| --- | --- | --- | --- |
| Throughput | `8 * rxBytes / (timeLastRx - timeFirstTx) / 1e6` | Mbps | 0 nếu không nhận gói nào |
| Độ trễ | `delaySum / rxPackets * 1000` | ms | `null` nếu `rx = 0` |
| Jitter | `jitterSum / (rxPackets - 1) * 1000` | ms | `null` nếu `rx < 2` |
| Mất gói | `(tx - rx) / tx * 100` | % | `null` nếu `tx = 0` |
| PDR | `100 - mất gói` | % | `null` nếu `tx = 0` |

Tổng một run (và `by_profile`): throughput = **tổng throughput các luồng**; độ trễ = tổng `delaySum` / tổng `rx`;
jitter = tổng `jitterSum` / tổng `(rx - 1)`; mất gói = tổng `(tx - rx)` / tổng `tx`.

`null` làm theo `schemas/README.md` (không ghi 0, vì 0 ms sẽ bị hiểu là rất nhanh).

## 3. Lưu ý khi đọc số

- `rxBytes` gồm header IP và TCP/UDP, kể cả gói TCP gửi lại. Đây không phải goodput của ứng dụng.
- Gói còn đang trên đường khi mô phỏng dừng cũng được tính là mất.
- Tổng throughput các luồng có thể **lớn hơn** tốc độ trung bình của cả mạng, vì mỗi luồng có khoảng đo riêng
  (phiên file tải xong sớm có tốc độ cao trong thời gian ngắn). Xem cột "Trung bình 26 s" ở mục 5.

## 4. Kiểm tra bằng tay (sandbox, 1 luồng UDP 5 Mbps, gói 1000 B)

Trễ lan truyền: 5 ms + 5 ms.

| Trường hợp | Kỳ vọng | Đo được |
| --- | --- | --- |
| Đường 10 Mbps | ≈ 5 Mbps, mất ≈ 0 %, trễ > 10 ms | 5.14 Mbps, 0 %, 10.91 ms |
| Đường 2 Mbps, hàng đợi 10 gói | ≈ 2 Mbps, mất ≈ 60 % | 2.00 Mbps, 61.11 %, 54.53 ms |

5.14 thay vì 5 vì tính cả 28 B header: `5 * 1028 / 1000`.

Chạy lại (từ thư mục ns-3.47, `REPO` là đường dẫn tuyệt đối tới repo):

```bash
mkdir -p scratch/tri-sandbox
ln -sf $REPO/simulation/sandbox/tri-sandbox.cc $REPO/simulation/office-sim/{traffic,results}.{h,cc} \
       $REPO/simulation/office-sim/{config,topology}.h $REPO/simulation/office-sim/json.hpp scratch/tri-sandbox/
./ns3 build
./ns3 run "tri-sandbox --mode=udp --bn=10 --out=/tmp/u10/result.json"
./ns3 run "tri-sandbox --mode=udp --bn=2 --queue=10 --out=/tmp/u2/result.json"
./ns3 run "tri-sandbox --mode=tcp --bn=50 --out=/tmp/tcp/result.json"
```

## 5. Seed/run và 2 mức tải (`office-sim`, phương án A, 30 s, seed 1)

Cùng `seed=1, run=1` chạy 2 lần: `result.json` giống hệt (trừ `wall_time_s`).

| Trường hợp | Luồng | Tổng throughput (Mbps) | Trung bình 26 s (Mbps) | Trễ (ms) | Mất gói (%) |
| --- | --- | --- | --- | --- | --- |
| high, run 1 | 30 | 13.86 | 13.93 | 126.6 | 1.74 |
| high, run 2 | 30 | 13.82 | 14.02 | 129.7 | 1.77 |
| low, run 1 | 18 | 8.14 | 8.18 | 115.2 | 1.49 |
| low, run 2 | 18 | 8.10 | 8.13 | 114.7 | 1.35 |

"Trung bình 26 s" = `8 * tổng rxBytes / 26 s / 1e6` (từ 2 s đến 28 s), chỉ để đối chiếu, không có trong `result.json`.

## 6. VẤN ĐỀ CẦN NHÓM QUYẾT: đường 50/100 Mbps chưa bao giờ bị đầy

Kỳ vọng: tải cao đạt gần 50 Mbps. Thực tế chỉ khoảng 14 Mbps, và phương án B (50 Mbps) cho 18.06 Mbps,
gần bằng C (100 Mbps) 17.96 Mbps.

Chạy đối chứng, chỉ đổi `wired.lan_delay_ms` từ 0.5 thành 0:

| Trường hợp | Tổng throughput (Mbps) | Trung bình 26 s (Mbps) | Trễ (ms) | Mất gói (%) |
| --- | --- | --- | --- | --- |
| high | 50.07 | 48.83 | 15.5 | 0.83 |
| low | 48.22 | 25.58 | 14.0 | 0.31 |

Giải thích: mạng dây dùng CSMA của ns-3, kênh bị coi là bận trong suốt thời gian trễ của mỗi khung,
nên trễ 0.5 ms giới hạn mỗi đoạn ở khoảng 2000 khung/giây (dữ liệu và ACK dùng chung).
Mạng dây thành nút thắt thay cho đường Internet.

Hướng sửa (Phong + Nhân chọn): đổi các đoạn dây trong `topology.cc` sang `PointToPointHelper`,
hoặc đặt `lan_delay_ms` gần 0 trong `scenarios/`. Sau khi sửa phải chạy lại toàn bộ bảng ở mục 5 và 6.
Ngay cả khi trễ bằng 0, độ trễ tải cao chỉ hơn tải thấp 1.5 ms, nên số phiên trong `loads/*.json` cũng nên xem lại.
