# Triển khai

> TODO: Môi trường, phiên bản ns-3, cài đặt, chạy thí nghiệm mẫu (mục 7.2).

# Hướng dẫn cài đặt và triển khai môi trường mô phỏng (ns-3.47)

Tài liệu này hướng dẫn cài đặt đồng bộ môi trường mô phỏng **ns-3.47** trên **Ubuntu 24.04** (máy thật hoặc WSL2) để biên dịch và chạy chương trình `office-sim`.

---

## 1. Yêu cầu hệ thống & cài đặt gói phụ thuộc

* **Hệ điều hành:** Ubuntu 24.04 LTS.
* **Lưu ý cho WSL2:** Nên đặt thư mục mã nguồn `ns-3.47` bên trong filesystem của Linux (ví dụ `~/ns-3`), tránh đặt trực tiếp trong `/mnt/c` hoặc `/mnt/d` để không bị chậm khi biên dịch C++. Nếu ổ `C:` ít dung lượng trống, nên chuyển distro WSL sang ổ `D:` và cấu hình `swapFile` sang ổ `D:` trong `%USERPROFILE%\.wslconfig`.
* **Phiên bản ns-3:** `3.47` (cả nhóm dùng chung đúng phiên bản này).

Cập nhật danh sách gói và cài đặt các công cụ biên dịch cần thiết:

```bash
sudo apt update
sudo apt install -y g++ cmake ninja-build python3 git wget tar bzip2
```

Kiểm tra nhanh phiên bản công cụ:

```bash
g++ --version
cmake --version
ninja --version
```

---

## 2. Tải và biên dịch ns-3.47

Tải gói `ns-allinone-3.47` từ trang chủ `nsnam.org` vào `~/ns-3` và giải nén:

```bash
mkdir -p ~/ns-3 && cd ~/ns-3
wget https://www.nsnam.org/releases/ns-allinone-3.47.tar.bz2
tar -xjf ns-allinone-3.47.tar.bz2
rm -f ns-allinone-3.47.tar.bz2
cd ~/ns-3/ns-allinone-3.47/ns-3.47
```

Cấu hình bật ví dụ (`--enable-examples`) và các module mạng cốt lõi mà `office-sim` sử dụng (bỏ qua các module nặng không dùng tới như 5G NR / LTE để tiết kiệm dung lượng và thời gian build), sau đó biên dịch 3 ví dụ mẫu với `-j 2` để tránh tràn RAM:

```bash
./ns3 configure --enable-examples --enable-modules="core;network;internet;wifi;csma;point-to-point;mobility;applications;flow-monitor;propagation;stats;config-store"
./ns3 build first third wifi-simple-infra -j 2
```

*(Ghi chú: Cấu hình hiện tại đang dùng build profile `default` (bật examples, tắt tests). Khi chạy hàng loạt kịch bản lớn, nên chuyển sang `./ns3 configure --build-profile=optimized` để rút ngắn thời gian mô phỏng.)*

---

## 3. Chạy thử 3 ví dụ kiểm tra ns-3

Chạy lần lượt 3 kịch bản mẫu để xác nhận các module Point-to-Point, CSMA và Wi-Fi hoạt động bình thường:

```bash
./ns3 run first
./ns3 run third
./ns3 run wifi-simple-infra
rm -f *.pcap
```

Kết quả kỳ vọng:

* **`first`:** In log client gửi `1024 bytes` tới `10.1.1.2` tại `2s` và server phản hồi tại `2.00369s`.
* **`third`:** Client Wi-Fi gửi gói tin qua AP và mạng dây CSMA tới server và nhận phản hồi.
* **`wifi-simple-infra`:** In dòng `Testing 1 packets sent with receiver rss -80` và `Received one packet!`.

---

## 4. Liên kết và biên dịch chương trình `office-sim`

### 4.1. Tạo symlink không chứa dấu cách cho repository (WSL2)

Vì `ns3::CommandLine` sẽ cắt ngắn đường dẫn tại dấu cách đầu tiên, nếu repo nằm trong thư mục Windows có khoảng trắng (ví dụ `Ly Trieu Phong`), hãy tạo symlink không dấu cách trong Linux:

```bash
ln -sfn "/mnt/c/Users/Ly Trieu Phong/Desktop/Work/BKAss/DoAn/MMT/Network_Simulation_Project" ~/net-sim-repo
export REPO="$HOME/net-sim-repo"
```

### 4.2. Tải thư viện đọc JSON (`nlohmann/json`)

Tải file header đơn `json.hpp` (v3.11.3) vào thư mục `simulation/office-sim/` của repository (nếu trong repo chưa có):

```bash
wget -O "$REPO/simulation/office-sim/json.hpp" https://github.com/nlohmann/json/releases/download/v3.11.3/json.hpp
```

### 4.3. Tạo symlink vào `scratch/office-sim` của ns-3

Tạo thư mục thật `scratch/office-sim/` bên trong `ns-3.47` và symlink từng file từ repo vào (trên WSL2, nếu symlink cả thư mục trỏ sang ổ đĩa Windows `/mnt/c` hoặc `/mnt/d`, CMake sẽ bỏ qua thư mục đó):

```bash
mkdir -p ~/ns-3/ns-allinone-3.47/ns-3.47/scratch/office-sim
ln -sf "$REPO/simulation/office-sim/"* ~/ns-3/ns-allinone-3.47/ns-3.47/scratch/office-sim/
```

*(Lưu ý: Mỗi khi thêm file `.h` hoặc `.cc` mới vào `simulation/office-sim/`, chạy lại lệnh `ln -sf` ở trên để cập nhật liên kết trong `scratch/office-sim/`.)*

### 4.4. Biên dịch `office-sim`

```bash
cd ~/ns-3/ns-allinone-3.47/ns-3.47
./ns3 build office-sim -j 2
```

Đường dẫn file thực thi trực tiếp (dùng để tích hợp backend):

```text
~/ns-3/ns-allinone-3.47/ns-3.47/build/scratch/office-sim/ns3.47-office-sim-default
```

---

## 5. Chạy thí nghiệm mẫu (A, B, C) & kiểm tra schema

Chạy trực tiếp bằng binary để tránh overhead cấu hình lại của `./ns3 run`:

```bash
export REPO="$HOME/net-sim-repo"
export BIN=~/ns-3/ns-allinone-3.47/ns-3.47/build/scratch/office-sim/ns3.47-office-sim-default

"$BIN" --config="$REPO/scenarios/office-basic/variants/a-baseline.json" --out=/tmp/a/result.json && echo "A done"
"$BIN" --config="$REPO/scenarios/office-basic/variants/b-wifi-upgrade.json" --out=/tmp/b/result.json && echo "B done"
"$BIN" --config="$REPO/scenarios/office-basic/variants/c-bw-upgrade.json" --out=/tmp/c/result.json && echo "C done"
```

Kiểm tra kết quả đầu ra với JSON Schema:

```bash
for x in a b c; do
  python3 "$REPO/scripts/check_json.py" "$REPO/schemas/result.schema.json" "/tmp/$x/result.json"
done
```

### 5.1. Kết quả kiểm chứng (tải cao, build profile `default`)

| Phương án | Bottleneck | `total` Throughput | `avg` (shared window) | Mean Delay | Packet Loss | Wall Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A** (baseline) | 50 Mbps | 48.91 Mbps | 46.25 Mbps (26.9 s) | 15.59 ms | 0.81% | 205.5 s |
| **B** (Wi-Fi upgrade) | 50 Mbps | 50.30 Mbps | 47.21 Mbps (27.0 s) | 15.74 ms | 0.79% | 180.1 s |
| **C** (100 Mbps BW) | 100 Mbps | 101.32 Mbps | 74.79 Mbps (26.0 s) | 12.29 ms | 0.34% | 188.4 s |

### 5.2. Cập nhật thiết kế Topology so với đặc tả ban đầu

Trong `simulation/office-sim/topology.cc`, mạng dây LAN nội bộ đã được chuyển từ `CsmaHelper` (half-duplex chia sẻ, `10.1.100.0/24`) sang **các liên kết `PointToPointHelper` dạng hình sao** (full-duplex riêng biệt, mạng con `/30`) nhằm loại bỏ nút thắt cổ chai giả (\~14–18 Mbps) của CSMA và đảm bảo đúng nút thắt `50/100 Mbps` quyết định thông lượng.

### 5.3. Quy ước mã thoát (`echo $?`)

* **`0`:** Mô phỏng chạy thành công, xuất ra `result.json` và `flowmon.xml` tại thư mục chứa `--out`.
* **`2`:** File `config.json` sai cấu hình hoặc thiếu tham số (chi tiết lỗi được in ra `stderr`).
* **`3`:** Lỗi xảy ra trong quá trình chạy mô phỏng ns-3.