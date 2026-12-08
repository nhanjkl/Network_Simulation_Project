# JSON Schema — contract v1

Shared data contract between the frontend, backend and ns-3 (JSON Schema draft 2020-12).

- `experiment.schema.json`: `config.json`, the input of one simulation run (frontend → backend → ns-3).
- `result.schema.json`: `result.json`, the structured output of one simulation run (ns-3 → backend → frontend).

**v1 is frozen.** To change a field, message the group; Nhân updates the schema and bumps `schema_version`.

Validate a file:

```
python scripts/check_json.py schemas/experiment.schema.json scenarios/office-basic/variants/a-baseline.json
```

## Rules the schema CANNOT check

JSON Schema cannot express the two cross-field rules below. **The backend checks them with pydantic** (returns 422), and `office-sim` checks them again (exits with code 2):

| Rule | Suggested error message |
| --- | --- |
| `sim.warmup_s < sim.duration_s` | `sim.warmup_s must be less than sim.duration_s` |
| sum of `traffic.profiles[].sessions` ≤ `traffic.wifi_users + wired.desktops` | `total sessions exceed the number of clients` |

The schema **already checks** the rules below. Pydantic should check them too, so the error messages are easier to read:

- `aps[].position` values are unique; `aps[].id` is `ap1`–`ap4` and unique.
- Each `type` (`web`, `file`) appears at most once in `traffic.profiles`.

## config.json conventions

- Every field is required; unknown fields are rejected (`additionalProperties: false`).
- `office` is fixed at `20 × 10` in v1.
- `wired.lan_delay_ms`: 0–10 ms (v1 uses 0.5).
- Different channels per AP are only the default; the schema does not require them to differ.
- `profiles` has 1–2 entries; a profile missing from the list means 0 sessions.

## result.json conventions

- Required: `schema_version`, `simulator`, `run_info`, `topology`, `summary`, `by_profile`, `flows`. `raw_files` is optional.
- `run_info.run_id`: ns-3 writes `""`, the backend fills it in afterwards.
- `flows` holds only forward flows (client → server); TCP ACK flows are filtered out by port (web 5000+i, file 6000+i).
- `by_profile` always has both `web` and `file`. A profile with 0 sessions has `flows: 0`, `throughput_mbps: 0`, and `null` for `mean_delay_ms` and `loss_pct`.
- Values are `null` when they cannot be computed:
  - `mean_delay_ms` is `null` when `rx_packets = 0`
  - `mean_jitter_ms` is `null` when `rx_packets < 2`
  - `loss_pct` is `null` when `tx_packets = 0`
  - `throughput_mbps` is `0` when no packet was received
- Optional raw counters per flow, so anyone can recompute the metrics (spec section 4.3): `delay_sum_s`, `jitter_sum_s`, `time_first_tx_s`, `time_last_rx_s`.
- `topology.nodes[].type` ∈ `ap`, `sta`, `desk`, `switch`, `router`, `server`.
  - `ap` and `sta` must have `x` and `y`.
  - Every node except `switch` must have `ip`.
  - Only `sta` has an `ap` field (the AP it is associated with).
- `topology.links[].kind` ∈ `wired`, `bottleneck`, `wifi`. `wired` and `bottleneck` links must have `mbps`.
