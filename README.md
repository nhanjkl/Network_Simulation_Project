# Network Simulation and Design Support Platform

Ứng dụng web hỗ trợ thiết kế mạng văn phòng: cấu hình phương án, chạy mô phỏng bằng ns-3 và so sánh kết quả.

## Cấu trúc

| Thư mục | Nội dung | Task |
| --- | --- | --- |
| `docs/` | Đặc tả, kiến trúc, hướng dẫn, báo cáo | 1, 6 |
| `schemas/` | Hợp đồng dữ liệu JSON dùng chung | 2, 3, 5 |
| `simulation/` | Chương trình ns-3 (C++) | 2 |
| `backend/` | API, quản lý run, xử lý metrics | 3, 4 |
| `frontend/` | Web application | 5 |
| `scenarios/` | Kịch bản mẫu | 1, 2 |
| `experiments/` | Dữ liệu thực nghiệm bàn giao | 6 |
| `scripts/` | Chạy thí nghiệm hàng loạt, tạo biểu đồ | 4, 6 |
| `tests/` | Kiểm thử end-to-end | 6 |
| `data/` | Dữ liệu runtime (không đưa vào git) | - |

## Luồng dữ liệu

Frontend -> Backend (kiểm tra cấu hình) -> JSON -> ns-3 -> raw output -> xử lý metrics -> Frontend

## Trạng thái

Mới có khung thư mục; các file mã nguồn và JSON là placeholder.
