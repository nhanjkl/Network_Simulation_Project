# Sample scenarios (section 7.3)

- `office-basic/layout.json`: 20 × 10 m floor plan and coordinates of AP positions P1–P5.
- `office-basic/variants/`: three complete `config.json` files at high load, valid against `schemas/experiment.schema.json`.
  - `a-baseline.json`: option A, 2 APs (P1, P2), 50 Mbps bottleneck.
  - `b-wifi-upgrade.json`: option B, 3 APs (P1, P2, P3), 50 Mbps.
  - `c-bandwidth-upgrade.json`: option C, 3 APs (P1, P2, P3), 100 Mbps.
- `office-basic/loads/`: `low.json`, `high.json`. The `traffic` block in each file drops straight into `config.traffic`.
  - low: 26 Wi-Fi users, 15 web sessions, 3 file sessions.
  - high: 26 Wi-Fi users, 20 web sessions, 10 file sessions.
- `traffic-profiles.json`: ns-3 application parameters for the web and file profiles.
- `price-list.json`: assumed prices for the 12-month cost comparison.

To get the low-load version of an option: take its file from `variants/`, replace `traffic` with `loads/low.json`, and change `scenario_name`.

Validate an option:

```
python scripts/check_json.py schemas/experiment.schema.json scenarios/office-basic/variants/a-baseline.json
```
