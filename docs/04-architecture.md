# Kiến trúc hệ thống

# Thiết kế hệ thống: Nền tảng mô phỏng mạng văn phòng (ns-3)

> Phiên bản: 1.2 · Cập nhật: 18/12/2026 (đối chiếu từng branch của repo ngày 18/12)
> Đọc kèm: [`REQUIREMENTS.md`](REQUIREMENTS.md).
>
> **Nguồn chính thức là `schemas/` (và `schemas/README.md`).** Ví dụ JSON trong tài liệu này chỉ để dễ đọc; nếu khác schema thì theo schema. Các điểm còn chờ nhóm chốt được đánh dấu *(chờ chốt Dx)*, xem REQUIREMENTS mục 12.

## 1. Tổng quan kiến trúc

Hệ thống gồm 3 phần nói chuyện với nhau qua **2 file JSON**: `config.json` (đầu vào) và `result.json` (đầu ra).

```mermaid
flowchart LR
    U([Người dùng]) --> FE

    subgraph FE["Frontend (React + TS + Vite)"]
        P1[ScenarioPage / TrafficPage<br/>F1, F2]
        P2[RunsPage<br/>F3]
        P3[ResultsPage<br/>F4]
        P4[ComparePage<br/>F5]
    end

    FE -- "HTTP/JSON (REST)" --> API

    subgraph BE["Backend (FastAPI, Python 3.11)"]
        API[API routers<br/>app/api]
        VAL[Kiểm tra pydantic<br/>app/schemas]
        RM[Run manager<br/>ThreadPool, max 2]
        RUN[Runner<br/>subprocess, không shell]
        MET[Gộp run + so sánh<br/>app/metrics, services/comparison]
        SCN[Đọc kịch bản mẫu<br/>api/scenarios]
        DB[(SQLite<br/>core/database, models)]
    end

    API --> VAL --> RM --> RUN
    API --> MET
    API --> SCN
    RM <--> DB

    RUN -- "--config --out" --> SIM
    RUN -. "SIM_MODE=fake" .-> FAKE[fake_ns3.py]

    subgraph SIM["office-sim (ns-3.47, C++)"]
        C[config.cc] --> T[topology.cc] --> TR[traffic.cc] --> R[results.cc<br/>FlowMonitor]
    end

    RM <--> DATA[(data/runs/run_id/<br/>config, status, result,<br/>flowmon.xml, log)]
    SIM --> DATA
    FAKE --> DATA
    MET --> DATA
    SC[(scenarios/<br/>A, B, C, loads,<br/>profiles, giá)] --> SCN
```

**Nguyên tắc thiết kế:**

- **Tách bằng hợp đồng JSON:** frontend, backend, ns-3 làm song song được; mỗi bên chỉ cần đúng schema.
- **ns-3 là chương trình dòng lệnh độc lập:** chạy được không cần web (`office-sim --config --out`), dễ kiểm thử và chạy hàng loạt.
- **Mô phỏng giả cùng giao diện:** `fake_ns3.py` nhận đúng tham số và ghi đúng định dạng, để web phát triển trước khi ns-3 xong. Đổi bằng biến môi trường, frontend không sửa gì.
- **Lưu hai lớp:** SQLite (SQLAlchemy, `core/database.py`, `models/`) giữ danh sách run, thí nghiệm, trạng thái để truy vấn nhanh; file trong `data/runs/<run_id>/` giữ config, `result.json`, `flowmon.xml`, log để nộp làm dữ liệu thí nghiệm.
- **Trình duyệt không đọc thư mục repo:** kịch bản mẫu, profile, bảng giá đều đi qua API của backend.
- **Chỉ ns-3 tính chỉ số từng run** *(chờ chốt D4)*; backend chỉ gộp nhiều run, so sánh, khuyến nghị.

## 2. Thành phần

### 2.1 Frontend

| Mục | Mô tả |
| --- | --- |
| Công nghệ | React 19 + TypeScript + Vite, `react-router-dom` 7, `recharts` 3, lint bằng `oxlint`, Node 22 |
| Trang (đã có trên `frontend/results`) | `/scenario` (F1, F2), `/runs` (F3), `/runs/:id` (F4), `/compare` (F5); `/` chuyển về `/scenario` |
| Trang còn thiếu | `/experiments` (F6, file `ExperimentsPage.tsx` đã có khung trên `main`); `TrafficPage.tsx` có thể gộp vào `/scenario` |
| Lớp gọi API | `src/api/client.ts`: `createRun`, `listRuns`, `getRun`, `getResult`, `getConfig`, `getPositions`; lỗi 422 đổi thành `ApiError.details` theo `loc` |
| Địa chỉ backend | Biến `VITE_API_URL` (file `.env.development`, mặc định `http://localhost:8000`) |
| Kiểu dữ liệu | `src/types/index.ts`: `Result`, `RunStatus`, `RunSummary`, `ValidationErrorItem` đã khớp schema (giá trị `null` đã khai báo); kiểu `Config` Nhân còn phải thêm |
| Dữ liệu giả | `src/mocks/result_example.json` để vẽ trước khi có backend |
| Hỏi trạng thái | Poll `GET /api/runs/{id}` mỗi 2 s đến khi `done` hoặc `error` |
| Người phụ trách | Hân (khung, F3–F6), Nhân (F1, F2) |

### 2.2 Backend

| Module | Trách nhiệm |
| --- | --- |
| `app/api/` | Router REST: `runs`, `results`, `scenarios` (kèm `meta/*`), `experiments`, `comparisons` |
| `app/schemas/experiment.py` | Model pydantic v2 của config.json (`extra="forbid"`, giới hạn `ge/le`, `Literal`), ràng buộc chéo |
| `app/core/config.py` | Biến môi trường: `SIM_MODE` (`fake`/`ns3`), `SIM_BIN`, `DATA_DIR`, `MAX_PARALLEL=2`, `RUN_TIMEOUT_S=600` |
| `app/simulation/config_writer.py` | Ghi config đã kiểm tra vào `data/runs/<id>/config.json` |
| `app/simulation/fake_ns3.py` | Mô phỏng giả, cùng tham số `--config --out`, ghi `"simulator": "fake"` |
| `app/simulation/runner.py` | Gọi `office-sim` bằng `subprocess.run([...])`, ghi log, ánh xạ mã thoát → trạng thái |
| `app/core/database.py`, `app/models/` | SQLite qua SQLAlchemy: bảng run (id, option, load, seed, run, state, thời gian, đường dẫn thư mục), bảng thí nghiệm |
| `app/services/run_manager.py` | Hàng đợi `ThreadPoolExecutor`, cập nhật trạng thái (DB + `status.json`), điền `run_info.run_id` |
| `app/metrics/aggregate.py` | Gộp nhiều run: trung bình, độ lệch chuẩn mẫu (ddof = 1) |
| `app/metrics/parser.py`, `calculator.py` | *(chờ chốt D4)* gợi ý: chỉ dùng để kiểm tra chéo số của ns-3 từ `flowmon.xml`, không thay `result.json` |
| `app/services/comparison.py` | Áp ràng buộc + chi phí, chọn phương án, sinh lời giải thích |
| Người phụ trách | Kiên |

### 2.3 Chương trình ns-3 `office-sim`

Build bằng `CMakeLists.txt` trong `simulation/office-sim/` (gom mọi `*.cc`, tên chương trình `office-sim`), thư mục này được symlink vào `<ns-3>/scratch/office-sim`.

| File | Trách nhiệm | Người | Tình trạng 18/12 |
| --- | --- | --- | --- |
| `main.cc` | Đọc `--config`, `--out` (thiếu → mã 2); `SetSeed/SetRun`; điều phối; `ConfigError` → mã 2, lỗi khác → mã 3 | Phong | Có trên `sim/topology`, còn 3 chỗ `TODO Trí` |
| `config.h/.cc` | `LoadConfig()`: đọc JSON (`json.hpp` của nlohmann), đổi P1–P5 ra tọa độ, kiểm tra lại giới hạn | Phong | Xong trên `sim/topology` |
| `topology.h/.cc` | `BuildTopology()`: AP, STA, Wi-Fi, CSMA, nút thắt P2P, IP, định tuyến (mục 3) | Phong | Xong trên `sim/topology` |
| `traffic.h/.cc` | `InstallTraffic()`: OnOff (web, cổng 5000+i), BulkSend (file, cổng 6000+i), PacketSink ở server; ứng dụng chạy từ `warmup_s` đến `duration_s − 2`; quy tắc gán phiên cho máy *(chờ chốt D1)* | Trí | Chưa có (chưa có branch `sim/traffic`) |
| `results.h/.cc` | `WriteResults()`: lọc luồng, tính chỉ số, ghi `result.json` + `flowmon.xml` | Trí | Chưa có |

Thứ tự trong `main.cc`:

```
parse args → LoadConfig → SetSeed/SetRun → BuildTopology → InstallTraffic
→ FlowMonitorHelper::InstallAll → Simulator::Stop(duration) → Run
→ WriteResults → Simulator::Destroy
```

## 3. Mô hình mạng trong ns-3

Mô tả theo code thật trên branch `sim/topology` (Phong, commit `784357a`, chưa merge vào `main`).

```mermaid
flowchart LR
    subgraph WIFI["Wi-Fi 802.11ac 5 GHz, kênh 20 MHz"]
        S1[sta gần ap1] -.-> AP1[ap1<br/>cell 10.1.1.0/24]
        S2[sta gần ap2] -.-> AP2[ap2<br/>cell 10.1.2.0/24]
    end
    AP1 -- "CSMA 10.2.1.0/24" --- RT[router]
    AP2 -- "CSMA 10.2.2.0/24" --- RT
    D[desk1..deskM] -- "CSMA 10.3.1.0/24" --- RT
    RT == "nút thắt P2P 10.10.1.0/30<br/>bandwidth_mbps, delay_ms<br/>DropTail queue_packets" ==> SV[server<br/>10.10.1.2<br/>PacketSink]
```

| Thành phần | Cách dựng (code hiện tại) |
| --- | --- |
| AP | `ConstantPositionMobilityModel` tại (x, y, 2.5 m) của P1–P5; SSID `office-<id>`, kênh lấy từ `aps[].channel` |
| STA | `wifi_users` node đứng yên, z = 1 m, rải đều trong [0.5, 19.5] × [0.5, 9.5] m (stream cố định, đổi theo `run`); nối **AP gần nhất** theo khoảng cách |
| Máy bàn | `desktops` node đặt cố định trên hàng y = 1 m, x = 2 + 1.5·j |
| Wi-Fi | `WIFI_STANDARD_80211ac`, `MinstrelHtWifiManager`, mọi AP dùng chung một `YansWifiChannel` (khác kênh thì không nhiễu nhau) |
| Truyền sóng | `YansWifiChannelHelper::Default()`: `LogDistancePropagationLossModel` (số mũ mặc định 3), `ConstantSpeedPropagationDelayModel` |
| Mạng dây | Mỗi AP một liên kết CSMA riêng tới router (`10.2.k.0/24`); máy bàn chung một CSMA LAN với router (`10.3.1.0/24`); tốc độ `lan_mbps`, trễ `lan_delay_ms`. **Không có node `switch`**: router làm luôn vai trò switch *(chờ chốt D2)* |
| Nút thắt | `PointToPointHelper` router ↔ server (`10.10.1.0/30`), `DropTailQueue` `queue_packets` gói; đã gỡ `FqCoDel` mặc định để hàng đợi DropTail quyết định mất gói |
| Định tuyến | **Tĩnh** (`Ipv4StaticRoutingHelper`): router có route tới từng cell, AP và STA có default route |
| Vị trí vẽ | router (10, 0.2), server (20, 5); chỉ để vẽ, không ảnh hưởng mô phỏng |

## 4. Luồng dữ liệu

### 4.1 Một lần chạy (web → backend → ns-3 → web)

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as Frontend
    participant BE as Backend
    participant FS as data/runs/run_id
    participant NS as office-sim (ns-3)

    U->>FE: Nhập cấu hình (F1, F2), bấm "Chạy"
    FE->>BE: POST /api/runs (config.json)
    alt Cấu hình sai
        BE-->>FE: 422 + lỗi từng trường
        FE-->>U: Hiện lỗi cạnh ô sai
    else Hợp lệ
        BE->>FS: Ghi config.json, status=queued
        BE-->>FE: 201 {run_id}
        BE->>NS: subprocess [office-sim, --config=..., --out=...]
        BE->>FS: status=running
        loop mỗi 2 s
            FE->>BE: GET /api/runs/{id}
            BE-->>FE: {state}
        end
        NS->>FS: result.json, flowmon.xml
        NS-->>BE: mã thoát 0 / 2 / 3
        BE->>FS: log.txt, status=done|error, điền run_id
        FE->>BE: GET /api/runs/{id}/result
        BE-->>FE: result.json
        FE-->>U: Topology, bảng chỉ số, biểu đồ (F4)
    end
```

### 4.2 Trạng thái một lần chạy

```mermaid
stateDiagram-v2
    [*] --> queued: POST hợp lệ
    queued --> running: worker nhận việc
    running --> done: mã thoát 0
    running --> error: mã 2 (cấu hình sai)
    running --> error: mã 3 / khác (lỗi mô phỏng)
    running --> error: quá 600 s (timeout)
```

| Mã thoát `office-sim` | Trạng thái | Thông báo cho người dùng |
| --- | --- | --- |
| 0 | `done` | |
| 2 | `error` | "Cấu hình không hợp lệ: &lt;stderr&gt;" |
| 3 hoặc khác | `error` | "Lỗi mô phỏng: &lt;stderr&gt;" |
| Timeout | `error` | "Quá thời gian chạy (600 s)" |

### 4.3 Thí nghiệm và so sánh (F3.5, F5, F6)

```mermaid
flowchart LR
    E[POST /api/experiments<br/>options A,B,C × loads low,high × runs 1..3] --> Q[18 run vào hàng đợi]
    Q --> R[(18 result.json)]
    R --> AGG[Gộp theo option + load<br/>mean ± std]
    AGG --> CR[Áp ràng buộc + chi phí<br/>REQUIREMENTS mục 6.2]
    CR --> REC[Khuyến nghị + giải thích]
```

**Cách backend ghép một config từ thí nghiệm** (mỗi tổ hợp phương án × mức tải × run):

1. Lấy `scenarios/office-basic/variants/<option>.json` làm gốc (cho `option`, `office`, `aps`, `wired`, `bottleneck`).
2. Ghi đè toàn bộ khối `traffic` bằng `scenarios/office-basic/loads/<load>.json`.
3. Đặt `sim.seed` = seed chung của thí nghiệm, `sim.run` = 1, 2, 3; `scenario_name` = `"<option>-<load>-run<k>"`.
4. Kiểm tra config ghép được bằng pydantic như một POST `/api/runs` bình thường, rồi đưa vào hàng đợi.

Như vậy 3 run của cùng tổ hợp chỉ khác nhau ở `run` (vị trí STA, biến ngẫu nhiên), còn 3 phương án cùng mức tải dùng đúng một khối `traffic`.

## 5. API backend

Router trong `app/api/`: `runs.py` (`/api/runs*`), `results.py` (`/api/runs/{id}/result`), `scenarios.py` (`/api/scenarios*`, `/api/meta/*`), `experiments.py`, `comparisons.py`. Vai trò của `experiments` *(chờ chốt D5)*: gợi ý một thí nghiệm là một bộ run được lưu, tạo bộ = chạy hàng loạt, mở lại bộ = F6.

Gốc: `http://localhost:8000`. Frontend dev chạy ở `http://localhost:5173` (đã bật CORS). Tài liệu tự sinh: `/docs`.

| Phương thức | Đường dẫn | Request | Response |
| --- | --- | --- | --- |
| POST | `/api/runs` | config.json | `201 {"run_id": "a1b2c3d4"}`; `422` nếu sai |
| GET | `/api/runs` | | `[{run_id, scenario_name, option, load, state, created_at}]` |
| GET | `/api/runs/{id}` | | `{run_id, state, error, created_at, finished_at}` |
| GET | `/api/runs/{id}/result` | | result.json; `404` nếu chưa xong |
| GET | `/api/runs/{id}/config` | | config.json đã lưu (F6: mở lại, chạy lại) |
| GET | `/api/scenarios` | | danh sách kịch bản mẫu (variants A/B/C, loads) |
| GET | `/api/scenarios/{name}` | | config.json đầy đủ của kịch bản để nạp vào form (F1.6) |
| GET | `/api/meta/positions` | | `{"P1": [2,2], "P2": [18,2], ...}` |
| GET | `/api/meta/profiles` | | nội dung `traffic-profiles.json` (F2.4) |
| GET | `/api/meta/prices` | | nội dung `price-list.json` (F5.4) |
| POST | `/api/experiments` *(tuần 3)* | `{name, options[], loads[], runs}` | `{experiment_id, run_ids[]}` |
| GET | `/api/experiments/{id}` *(tuần 3)* | | tiến độ + danh sách run |
| GET | `/api/comparisons?load=high&options=A,B,C` *(tuần 3)* | | bảng mean ± std, vi phạm, khuyến nghị |

Định dạng lỗi 422 (mặc định FastAPI/pydantic):

```json
{
  "detail": [
    { "loc": ["body", "aps", 2, "position"], "msg": "Input should be 'P1', 'P2', 'P3', 'P4' or 'P5'", "type": "literal_error" }
  ]
}
```

Frontend dùng `loc` để hiện lỗi cạnh đúng ô.

## 6. Hợp đồng JSON v1

Mọi file có `schema_version`. Đổi trường nào phải báo trưởng nhóm, sửa schema và tăng phiên bản.

### 6.1 `config.json` (frontend → backend → ns-3)

```json
{
  "schema_version": "1.0",
  "scenario_name": "Phuong an A - tai cao",
  "option": "A",
  "office": { "width_m": 20, "depth_m": 10 },
  "aps": [
    { "id": "ap1", "position": "P1", "channel": 36 },
    { "id": "ap2", "position": "P2", "channel": 44 }
  ],
  "wired": { "desktops": 4, "lan_mbps": 1000, "lan_delay_ms": 0.5 },
  "bottleneck": { "bandwidth_mbps": 50, "delay_ms": 10, "queue_packets": 100 },
  "traffic": {
    "load": "high",
    "wifi_users": 26,
    "profiles": [
      { "type": "web",  "sessions": 20 },
      { "type": "file", "sessions": 10 }
    ]
  },
  "sim": { "duration_s": 30, "warmup_s": 2, "seed": 1, "run": 1 }
}
```

Giới hạn hợp lệ của từng trường (min/max, enum, `additionalProperties: false`) **chỉ ghi trong `schemas/experiment.schema.json`**, không chép lại ở đây để tránh lệch. Schema đã kiểm tra việc AP trùng vị trí, `aps[].id` duy nhất và mỗi profile xuất hiện tối đa một lần. Hai ràng buộc chéo JSON Schema không diễn tả được (xem `schemas/README.md`): **`sim.warmup_s < sim.duration_s`** và **tổng `sessions` ≤ `wifi_users + desktops`**. Backend kiểm tra bằng pydantic (422), `LoadConfig` kiểm tra lại (mã thoát 2).

### 6.2 `result.json` (ns-3 → backend → frontend)

```json
{
  "schema_version": "1.0",
  "simulator": "ns-3.47",
  "run_info": { "run_id": "a1b2c3d4", "option": "A", "load": "high",
                "seed": 1, "run": 1, "duration_s": 30, "wall_time_s": 41.2 },
  "topology": {
    "nodes": [
      { "id": "ap1", "type": "ap", "x": 2, "y": 2, "ip": "10.1.1.1" },
      { "id": "sta1", "type": "sta", "x": 5.3, "y": 3.1, "ip": "10.1.1.2", "ap": "ap1" },
      { "id": "desk1", "type": "desk", "x": 2, "y": 1, "ip": "10.3.1.2" },
      { "id": "router", "type": "router", "x": 10, "y": 0.2, "ip": "10.10.1.1" },
      { "id": "server", "type": "server", "x": 20, "y": 5, "ip": "10.10.1.2" }
    ],
    "links": [
      { "from": "ap1", "to": "router", "kind": "wired", "mbps": 1000 },
      { "from": "desk1", "to": "router", "kind": "wired", "mbps": 1000 },
      { "from": "router", "to": "server", "kind": "bottleneck", "mbps": 50 }
    ]
  },
  "summary": { "flows": 30, "total_throughput_mbps": 47.8, "mean_delay_ms": 38.4,
               "mean_jitter_ms": 4.1, "loss_pct": 3.2, "pdr_pct": 96.8 },
  "by_profile": {
    "web":  { "flows": 20, "throughput_mbps": 9.6,  "mean_delay_ms": 31.0, "loss_pct": 0.8 },
    "file": { "flows": 10, "throughput_mbps": 38.2, "mean_delay_ms": 52.7, "loss_pct": 5.9 }
  },
  "flows": [
    { "flow_id": 1, "src": "10.1.1.2", "dst": "10.10.1.2", "protocol": "TCP",
      "profile": "file", "node": "sta1",
      "tx_packets": 4200, "rx_packets": 4110, "tx_bytes": 6006000, "rx_bytes": 5877300,
      "throughput_mbps": 1.62, "mean_delay_ms": 54.1, "mean_jitter_ms": 5.0, "loss_pct": 2.14 }
  ],
  "raw_files": ["flowmon.xml", "log.txt"]
}
```

| Phần | Ai ghi |
| --- | --- |
| `topology` | ns-3 (dữ liệu từ `BuildTopology`) |
| `summary`, `by_profile`, `flows` | ns-3 (`WriteResults`, công thức ở REQUIREMENTS mục 6.1) |
| `run_info.run_id` | Backend điền sau khi chạy xong (ns-3 ghi `""`) |

Luồng không nhận gói nào: `throughput_mbps` = 0, còn `mean_delay_ms`, `mean_jitter_ms`, `loss_pct` = `null`. Frontend phải hiển thị `null` là "không có dữ liệu", không vẽ thành 0.

### 6.3 Gọi chương trình ns-3

```bash
office-sim --config=<đường dẫn config.json> --out=<đường dẫn result.json>
# flowmon.xml được ghi cùng thư mục với --out
# Mã thoát: 0 xong, 2 cấu hình sai, 3 lỗi mô phỏng; lỗi in ra stderr
```

## 7. Lưu trữ

```
data/
  runs/
    a1b2c3d4/
      config.json     # đầu vào đã kiểm tra
      status.json     # {state, error, created_at, finished_at}
      result.json     # kết quả đã xử lý
      flowmon.xml     # dữ liệu thô FlowMonitor
      log.txt         # stdout + stderr của office-sim
  app.db              # SQLite: danh sách run, thí nghiệm, trạng thái
```

`data/` không commit lên Git. Dữ liệu 18 run nộp bài và hình vẽ được xuất vào thư mục `experiments/` ở gốc repo (bằng `scripts/run_experiments.py` và `scripts/make_figures.py`).

## 8. Bảo mật và kiểm tra đầu vào

| Rủi ro | Biện pháp |
| --- | --- |
| Chèn lệnh shell / mã C++ | Chỉ nhận JSON theo schema; `subprocess.run([...])` danh sách cố định, không `shell=True` |
| Giá trị vô lý làm treo máy | Giới hạn min/max ở pydantic và `LoadConfig`; timeout 600 s; tối đa 2 run song song |
| Truy cập file tùy ý qua `run_id` | `run_id` sinh bởi server (hex 8 ký tự), kiểm tra chỉ chữ/số trước khi ghép đường dẫn |
| Trường lạ | `extra="forbid"` / `additionalProperties: false` |

## 9. Cấu trúc thư mục repo

Theo `main` ngày 18/12, cộng những file đã có trên branch chưa merge. Ký hiệu: *[topology]* = chỉ có trên `sim/topology`, *[results]* = chỉ có trên `frontend/results`, ✚ = chưa có ở đâu, cần tạo. Trên `main`, phần lớn file code mới là 1 dòng comment mô tả.

```
Network_Simulation_Project/
├── README.md, .env.example, .gitattributes, .gitignore
├── docker-compose.yml          # còn trống (services: {})
├── docs/
│   ├── 01-requirements.md … 09-troubleshooting.md   # đều TODO
│   ├── 08-deployment.md        # [topology] hướng dẫn cài ns-3.47 đã viết
│   ├── images/, report/
│   ├── REQUIREMENTS.md         # ✚ đề xuất thay 01-requirements
│   └── SYSTEM_DESIGN.md        # ✚ đề xuất thay 04-architecture, 05-api
├── schemas/                    # experiment/result.schema.json, README.md (JSON v1, đã merge)
├── scenarios/                  # README, office-basic/{layout, variants a/b/c, loads low/high},
│                               # traffic-profiles.json, price-list.json (đã merge)
├── simulation/
│   ├── Dockerfile, README.md
│   ├── validation/README.md    # kịch bản kiểm tra mô hình (TODO)
│   └── office-sim/
│       ├── CMakeLists.txt, json.hpp                 # [topology]
│       ├── main.cc, config.*, topology.*            # [topology] có code
│       └── traffic.*, results.*                     # khung, chưa có code
├── backend/
│   ├── Dockerfile, README.md, requirements.txt
│   ├── app/
│   │   ├── main.py
│   │   ├── api/                # runs (F3), results (F4), scenarios (F1, F2),
│   │   │                       # experiments (F6), comparisons (F5)
│   │   ├── core/               # config.py, database.py, limits.py
│   │   ├── models/             # experiment.py, run.py (SQLAlchemy)
│   │   ├── schemas/            # experiment.py, result.py (pydantic)
│   │   ├── simulation/         # config_writer.py, runner.py, fake_ns3.py ✚
│   │   ├── services/           # run_manager.py, comparison.py
│   │   └── metrics/            # parser.py, calculator.py, aggregate.py (xem D4)
│   └── tests/                  # test_api, test_metrics, test_runner, test_validation,
│                               # fixtures/ (config sai: ✚)
├── frontend/
│   ├── Dockerfile, README.md
│   ├── package.json, vite.config.ts, tsconfig*.json, index.html, .env.development  # [results]
│   └── src/
│       ├── App.tsx, main.tsx, index.css            # [results] có code
│       ├── api/client.ts, types/index.ts           # [results] có code
│       ├── mocks/result_example.json               # [results]
│       ├── components/         # TopologyView, MetricChart, ResultTable, ConstraintBadge (khung)
│       └── pages/              # Scenario, Traffic, Runs, Results, Compare, Experiments
├── scripts/
│   ├── run_experiments.py      # khung: chạy ma trận phương án × tải × run
│   ├── make_figures.py         # khung: bảng, biểu đồ cho báo cáo
│   └── check_json.py           # ✚ schemas/README.md đã hướng dẫn dùng nhưng chưa có
├── experiments/                # README, configs/, raw/, processed/, figures/ (dữ liệu nộp)
├── tests/e2e/
└── data/                       # .gitignore
```

## 10. Triển khai và chạy

| Thành phần | Môi trường | Lệnh |
| --- | --- | --- |
| ns-3 | Ubuntu 24.04 / WSL2, ns-3.47 | Theo `docs/08-deployment.md` (branch `sim/topology`): symlink `simulation/office-sim` vào `scratch/`, `./ns3 build office-sim`, rồi `./ns3 run "office-sim --config=... --out=..."` |
| Backend | Python 3.11+ | `pip install -r backend/requirements.txt` rồi `SIM_MODE=ns3 SIM_BIN=... uvicorn app.main:app` |
| Frontend | Node 22 | `cd frontend && npm install && npm run dev` (http://localhost:5173) |
| Cả hệ thống | Docker | `docker compose up --build` (khi `docker-compose.yml` và các `Dockerfile` được viết xong; hiện còn trống) |

Khi phát triển, để `SIM_MODE=fake` (mặc định) để chạy web mà không cần ns-3. Demo cuối bắt buộc `SIM_MODE=ns3`. Nếu chạy backend trong Docker với ns-3 thật thì image backend phải có ns-3.47 đã build `office-sim`, hoặc chạy backend ngoài Docker; nhóm ghi cách đã chọn vào `docs/08-deployment.md`.

## 11. Phân công và tình trạng branch (18/12/2026)

| Thành phần | Người | Branch | Tình trạng |
| --- | --- | --- | --- |
| Hợp đồng JSON, `schemas/`, `scenarios/` | Nhân | `contract/v1` | Đã merge vào `main` (PR #1, 08/12) |
| Form F1/F2, kiểu `Config`, review + tích hợp | Nhân | `frontend/config` | Chưa có branch |
| ns-3: config, topology, `main.cc`, hướng dẫn cài | Phong | `sim/topology` | Có code (09/12), chưa mở PR / chưa merge |
| ns-3: traffic, FlowMonitor, `result.json` | Trí | `sim/traffic` | Chưa có branch |
| Backend | Kiên | `kien` | Branch đã tạo nhưng chưa có commit nào khác `main` |
| Frontend F3–F6 | Hân | `frontend/results` | Khung React + router + client + types (13/12), chưa merge |
| (không rõ) | | `feature/project-improvements` | Trùng `main`, chưa có commit riêng |

Ghi chú: tài liệu tuần 1 đặt tên branch backend là `backend/api`, thực tế Kiên dùng `kien`.

