# Lỗi thường gặp

> TODO: Các lỗi thường gặp và cách xử lý (mục 7.2).
# Lỗi thường gặp và cách xử lý

Tài liệu này tổng hợp các lỗi đã gặp trong quá trình cài đặt, biên dịch và chạy mô phỏng `office-sim` trên ns-3.47 (WSL2 / Ubuntu 24.04).

---

## 1. `ConfigError: Cannot open config file: /mnt/c/Users/Ly`

* **Nguyên nhân:** `ns3::CommandLine` của ns-3 cắt ngắn chuỗi đường dẫn tại dấu cách đầu tiên, ngay cả khi đã bọc trong dấu ngoặc kép `"` trên Bash.
* **Cách sửa:** Tạo symlink không chứa dấu cách trỏ vào repository trong Linux và dùng symlink đó khi gọi CLI:

  ```bash
  ln -sfn "/mnt/c/Users/Ly Trieu Phong/Desktop/Work/BKAss/DoAn/MMT/Network_Simulation_Project" ~/net-sim-repo
  ```

  Hoặc `cd` trực tiếp vào trong repo và dùng đường dẫn tương đối.

## 2. `ConfigError: Cannot open config file: <REPO>/...` (mã thoát `2`)

* **Nguyên nhân:** Copy nguyên văn placeholder `<REPO>` từ tài liệu hướng dẫn mà chưa thay bằng đường dẫn thật.
* **Cách sửa:** Khai báo biến môi trường trước khi chạy và bọc `"$REPO/..."`:

  ```bash
  export REPO="$HOME/net-sim-repo"
  ```

## 3. Mô phỏng có vẻ bị treo, không in gì ra màn hình

* **Nguyên nhân:** `office-sim` không in log khi chạy thành công, chỉ tạo thư mục `/tmp/<name>` bên trong hàm `WriteResults()` sau khi `Simulator::Run()` kết thúc. Với cấu hình tải cao trên profile `default`, mỗi lần chạy mất khoảng **3 – 3.5 phút**.
* **Cách sửa:**
  * Mở terminal thứ 2 và kiểm tra CPU bằng `ps aux | grep office-sim` (trạng thái `R+` với CPU gần `100%+` là đang chạy bình thường).
  * Thêm `&& echo "done"` giữa các lệnh nối tiếp để dễ theo dõi tiến độ.
  * Khi cần chạy hàng loạt, biên dịch lại bằng `./ns3 configure --build-profile=optimized`.

## 4. Thông lượng bị kẹt ở mức \~14–18 Mbps trên cả 3 phương án A, B, C

* **Nguyên nhân:** Liên kết mạng dây dùng `CsmaHelper` (half-duplex, chia sẻ băng thông) bị nghẽn trước khi gói tin chạm tới ngưỡng `50/100 Mbps` của đường bottleneck.
* **Cách sửa:** Đã thay thế `CsmaHelper` bằng các liên kết `PointToPointHelper` full-duplex dạng hình sao (`/30` subnet) trong `simulation/office-sim/topology.cc`.

## 5. `total_throughput_mbps` hơi vượt mức băng thông danh định (vd `101.32 Mbps` trên đường `100 Mbps` của phương án C)

* **Nguyên nhân:** Chỉ số `total_throughput_mbps` cộng dồn thông lượng của từng luồng tính trên **cửa sổ hoạt động riêng** của luồng đó (`time_first_tx_s` → `time_last_rx_s`). Khi các luồng tải file kết thúc sớm và lệch nhau (trên phương án C, 10 file xong từ `17.66s` đến `25.03s`), tổng các tốc độ trung bình riêng lẻ sẽ cao hơn tốc độ đồng thời thực tế của đường truyền.
* **Cách sửa:** Báo cáo thêm **thông lượng trung bình trên cửa sổ chung** (`avg`, ví dụ `74.79 Mbps` trong `26.0s` trên phương án C) và **thời gian hoàn thành file** bên cạnh `total_throughput_mbps`.

## 6. `CMake Warning: To prevent Windows path injection on WSL`

* **Nguyên nhân:** Cấu hình mặc định của WSL2 tự động chèn các đường dẫn Windows `PATH` vào môi trường Linux.
* **Cách sửa:** Đây là cảnh báo không ảnh hưởng đến quá trình build. Nếu muốn ẩn cảnh báo, thêm đoạn sau vào `/etc/wsl.conf` rồi chạy `wsl --shutdown` trên PowerShell:

  ```ini
  [interop]
  appendWindowsPath = false
  ```