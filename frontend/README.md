# Frontend (Task 5)

React + TypeScript + Vite, `react-router-dom`, `recharts`. Node 22 LTS.

## Chạy

```bash
cd frontend
npm install
npm run dev
```

Mở http://localhost:5173.

Khi backend thật chưa xong, mở thêm một terminal và chạy `npm run mock` (backend giả, số liệu không thật). Backend mặc định ở http://localhost:8000 (đổi trong `.env.development`).

## Các trang

| Địa chỉ | Trang | File |
| --- | --- | --- |
| `/scenario` | Cấu hình kịch bản (F1) | `src/pages/ScenarioPage.tsx` |
| `/traffic` | Cấu hình lưu lượng (F2) | `src/pages/TrafficPage.tsx` |
| `/runs` | Danh sách lần chạy (F3) | `src/pages/RunsPage.tsx` |
| `/runs/:id` | Kết quả một lần chạy (F4) | `src/pages/ResultsPage.tsx` |
| `/compare` | So sánh phương án (F5) | `src/pages/ComparePage.tsx` |
| `/experiments` | Thí nghiệm mẫu (F6) | `src/pages/ExperimentsPage.tsx` |

Màu và kiểu chữ dùng chung nằm trong `src/index.css` (biến ở `:root`, class `.card`).