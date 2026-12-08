// Đọc và kiểm tra cấu hình JSON.
#include "config.h"
#include "json.hpp"

#include <fstream>
#include <set>
#include <sstream>

using json = nlohmann::json;

namespace {

void RequireKey(const json& obj, const std::string& key, const std::string& prefix) {
  if (!obj.is_object() || !obj.contains(key)) {
    throw ConfigError(prefix + key + ": missing required field");
  }
}

void MapApPosition(const std::string& pos, double& x, double& y, const std::string& field) {
  if (pos == "P1") {
    x = 2.0;
    y = 2.0;
  } else if (pos == "P2") {
    x = 18.0;
    y = 2.0;
  } else if (pos == "P3") {
    x = 10.0;
    y = 5.0;
  } else if (pos == "P4") {
    x = 2.0;
    y = 8.0;
  } else if (pos == "P5") {
    x = 18.0;
    y = 8.0;
  } else {
    throw ConfigError(field + ": '" + pos + "' invalid (must be P1..P5)");
  }
}

} // namespace

Config LoadConfig(const std::string& path) {
  std::ifstream ifs(path);
  if (!ifs.is_open()) {
    throw ConfigError("Cannot open config file: " + path);
  }

  json j;
  try {
    ifs >> j;
  } catch (const json::exception& e) {
    throw ConfigError(std::string("Invalid JSON syntax: ") + e.what());
  }

  try {
    Config cfg;

    RequireKey(j, "schema_version", "");
    RequireKey(j, "scenario_name", "");
    RequireKey(j, "option", "");
    RequireKey(j, "aps", "");
    RequireKey(j, "wired", "");
    RequireKey(j, "bottleneck", "");
    RequireKey(j, "traffic", "");
    RequireKey(j, "sim", "");

    cfg.schemaVersion = j.at("schema_version").get<std::string>();
    cfg.scenarioName = j.at("scenario_name").get<std::string>();
    cfg.option = j.at("option").get<std::string>();

    if (cfg.option != "A" && cfg.option != "B" && cfg.option != "C") {
      throw ConfigError("option: '" + cfg.option + "' invalid (must be A, B, or C)");
    }

    // 1. Validate APs
    const auto& apsJson = j.at("aps");
    if (!apsJson.is_array() || apsJson.empty() || apsJson.size() > 4) {
      throw ConfigError("aps: must contain 1 to 4 APs");
    }

    std::set<std::string> seenPositions;
    std::set<std::string> seenIds;
    for (size_t i = 0; i < apsJson.size(); ++i) {
      std::string prefix = "aps[" + std::to_string(i) + "].";
      const auto& apObj = apsJson[i];
      RequireKey(apObj, "id", prefix);
      RequireKey(apObj, "position", prefix);
      RequireKey(apObj, "channel", prefix);

      ApCfg ap;
      ap.id = apObj.at("id").get<std::string>();
      ap.position = apObj.at("position").get<std::string>();
      ap.channel = apObj.at("channel").get<int>();

      if (ap.id.empty() || !seenIds.insert(ap.id).second) {
        throw ConfigError(prefix + "id: empty or duplicate AP id '" + ap.id + "'");
      }
      if (!seenPositions.insert(ap.position).second) {
        throw ConfigError(prefix + "position: duplicate position '" + ap.position + "'");
      }
      MapApPosition(ap.position, ap.x, ap.y, prefix + "position");

      if (ap.channel != 36 && ap.channel != 40 && ap.channel != 44 && ap.channel != 48) {
        throw ConfigError(prefix + "channel: " + std::to_string(ap.channel) +
                          " invalid (must be 36, 40, 44, or 48)");
      }
      cfg.aps.push_back(ap);
    }

    // 2. Validate wired LAN
    const auto& wired = j.at("wired");
    RequireKey(wired, "desktops", "wired.");
    RequireKey(wired, "lan_mbps", "wired.");
    RequireKey(wired, "lan_delay_ms", "wired.");

    cfg.desktops = wired.at("desktops").get<int>();
    cfg.lanMbps = wired.at("lan_mbps").get<double>();
    cfg.lanDelayMs = wired.at("lan_delay_ms").get<double>();

    if (cfg.desktops < 0 || cfg.desktops > 10) {
      throw ConfigError("wired.desktops: must be between 0 and 10");
    }
    if (cfg.lanMbps != 100.0 && cfg.lanMbps != 1000.0) {
      throw ConfigError("wired.lan_mbps: must be 100 or 1000");
    }
    if (cfg.lanDelayMs <= 0.0) {
      throw ConfigError("wired.lan_delay_ms: must be > 0");
    }

    // 3. Validate bottleneck link
    const auto& bn = j.at("bottleneck");
    RequireKey(bn, "bandwidth_mbps", "bottleneck.");
    RequireKey(bn, "delay_ms", "bottleneck.");
    RequireKey(bn, "queue_packets", "bottleneck.");

    cfg.bnMbps = bn.at("bandwidth_mbps").get<double>();
    cfg.bnDelayMs = bn.at("delay_ms").get<double>();
    cfg.bnQueuePackets = bn.at("queue_packets").get<int>();

    if (cfg.bnMbps < 1.0 || cfg.bnMbps > 1000.0) {
      throw ConfigError("bottleneck.bandwidth_mbps: must be between 1 and 1000");
    }
    if (cfg.bnDelayMs < 1.0 || cfg.bnDelayMs > 100.0) {
      throw ConfigError("bottleneck.delay_ms: must be between 1 and 100");
    }
    if (cfg.bnQueuePackets < 10 || cfg.bnQueuePackets > 1000) {
      throw ConfigError("bottleneck.queue_packets: must be between 10 and 1000");
    }

    // 4. Validate traffic
    const auto& tr = j.at("traffic");
    RequireKey(tr, "load", "traffic.");
    RequireKey(tr, "wifi_users", "traffic.");
    RequireKey(tr, "profiles", "traffic.");

    cfg.load = tr.at("load").get<std::string>();
    cfg.wifiUsers = tr.at("wifi_users").get<int>();

    if (cfg.load != "low" && cfg.load != "high") {
      throw ConfigError("traffic.load: must be 'low' or 'high'");
    }
    if (cfg.wifiUsers < 1 || cfg.wifiUsers > 40) {
      throw ConfigError("traffic.wifi_users: must be between 1 and 40");
    }

    const auto& profs = tr.at("profiles");
    if (!profs.is_array() || profs.empty()) {
      throw ConfigError("traffic.profiles: must be a non-empty array");
    }

    int totalSessions = 0;
    for (size_t i = 0; i < profs.size(); ++i) {
      std::string prefix = "traffic.profiles[" + std::to_string(i) + "].";
      RequireKey(profs[i], "type", prefix);
      RequireKey(profs[i], "sessions", prefix);

      ProfileCfg p;
      p.type = profs[i].at("type").get<std::string>();
      p.sessions = profs[i].at("sessions").get<int>();

      if (p.type != "web" && p.type != "file") {
        throw ConfigError(prefix + "type: '" + p.type + "' invalid (must be 'web' or 'file')");
      }
      if (p.sessions < 0) {
        throw ConfigError(prefix + "sessions: must be >= 0");
      }
      totalSessions += p.sessions;
      cfg.profiles.push_back(p);
    }

    if (totalSessions > cfg.wifiUsers + cfg.desktops) {
      throw ConfigError("traffic.profiles: total sessions (" + std::to_string(totalSessions) +
                        ") exceeds total clients (" +
                        std::to_string(cfg.wifiUsers + cfg.desktops) + ")");
    }

    // 5. Validate simulation parameters
    const auto& sim = j.at("sim");
    RequireKey(sim, "duration_s", "sim.");
    RequireKey(sim, "warmup_s", "sim.");
    RequireKey(sim, "seed", "sim.");
    RequireKey(sim, "run", "sim.");

    cfg.durationS = sim.at("duration_s").get<int>();
    cfg.warmupS = sim.at("warmup_s").get<double>();
    int64_t seedVal = sim.at("seed").get<int64_t>();
    int64_t runVal = sim.at("run").get<int64_t>();

    if (cfg.durationS < 10 || cfg.durationS > 120) {
      throw ConfigError("sim.duration_s: must be between 10 and 120");
    }
    if (cfg.warmupS < 0.0 || cfg.warmupS > 10.0 || cfg.warmupS >= cfg.durationS) {
      throw ConfigError("sim.warmup_s: must be in [0, 10] and < duration_s");
    }
    if (seedVal < 1 || seedVal > 1000000) {
      throw ConfigError("sim.seed: must be between 1 and 1000000");
    }
    if (runVal < 1 || runVal > 100) {
      throw ConfigError("sim.run: must be between 1 and 100");
    }

    cfg.seed = static_cast<uint32_t>(seedVal);
    cfg.run = static_cast<uint32_t>(runVal);

    return cfg;
  } catch (const ConfigError&) {
    throw;
  } catch (const json::exception& e) {
    throw ConfigError(std::string("Config field type error: ") + e.what());
  }
}
