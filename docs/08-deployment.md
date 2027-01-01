# Triển khai

> TODO: Môi trường, phiên bản ns-3, cài đặt, chạy thí nghiệm mẫu (mục 7.2).

# Hướng dẫn cài đặt và triển khai môi trường mô phỏng (ns-3.47)

Tài liệu này hướng dẫn cài đặt đồng bộ môi trường mô phỏng **ns-3.47** trên **Ubuntu 24.04** (máy thật hoặc WSL2) để biên dịch và chạy chương trình `office-sim`.

---

## 1. Yêu cầu hệ thống & cài đặt gói phụ thuộc

- **Hệ điều hành:** Ubuntu 24.04 LTS.
- **Lưu ý cho WSL2:** Nên đặt thư mục mã nguồn `ns-3.47` bên trong filesystem của Linux (ví dụ `~/ns-3`), tránh đặt trực tiếp trong `/mnt/c` hoặc `/mnt/d` để không bị chậm khi biên dịch C++. Nếu ổ `C:` ít dung lượng trống, nên chuyển distro WSL sang ổ `D:` và cấu hình `swapFile` sang ổ `D:` trong `%USERPROFILE%\.wslconfig`.
- **Phiên bản ns-3:** `3.47` (cả nhóm dùng chung đúng phiên bản này).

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
- **`first`:** In log client gửi `1024 bytes` tới `10.1.1.2` tại `2s` và server phản hồi tại `2.00369s`.
- **`third`:** Client Wi-Fi gửi gói tin qua AP và mạng dây CSMA tới server và nhận phản hồi.
- **`wifi-simple-infra`:** In dòng `Testing 1 packets sent with receiver rss -80` và `Received one packet!`.

---

## 4. Liên kết và biên dịch chương trình `office-sim`

### 4.1. Tải thư viện đọc JSON (`nlohmann/json`)
Tải file header đơn `json.hpp` (v3.11.3) vào thư mục `simulation/office-sim/` của repository (nếu trong repo chưa có):

```bash
wget -O <đường_dẫn_repo>/simulation/office-sim/json.hpp https://github.com/nlohmann/json/releases/download/v3.11.3/json.hpp
```

### 4.2. Tạo symlink vào `scratch/office-sim` của ns-3
Tạo thư mục thật `scratch/office-sim/` bên trong `ns-3.47` và symlink từng file từ repo vào (trên WSL2, nếu symlink cả thư mục trỏ sang ổ đĩa Windows `/mnt/c` hoặc `/mnt/d`, CMake sẽ bỏ qua thư mục đó):

```bash
mkdir -p ~/ns-3/ns-allinone-3.47/ns-3.47/scratch/office-sim
ln -sf "<đường_dẫn_repo>/simulation/office-sim/"* ~/ns-3/ns-allinone-3.47/ns-3.47/scratch/office-sim/
```

*(Lưu ý: Mỗi khi thêm file `.h` hoặc `.cc` mới vào `simulation/office-sim/`, chạy lại lệnh `ln -sf` ở trên để cập nhật liên kết trong `scratch/office-sim/`.)*

### 4.3. Biên dịch và chạy thử `office-sim`

```bash
cd ~/ns-3/ns-allinone-3.47/ns-3.47
./ns3 build -j 2
```

Chạy thử với file cấu hình phương án A:

```bash
mkdir -p /tmp/a
./ns3 run "office-sim --config=<đường_dẫn_repo>/scenarios/office-basic/variants/a-baseline.json --out=/tmp/a/result.json"
```

### 4.4. Quy ước mã thoát (`echo $?`)
- **`0`:** Mô phỏng chạy thành công, xuất ra `result.json` và `flowmon.xml` tại thư mục chứa `--out`.
- **`2`:** File `config.json` sai cấu hình hoặc thiếu tham số (chi tiết lỗi được in ra `stderr`).
- **`3`:** Lỗi xảy ra trong quá trình chạy mô phỏng ns-3.