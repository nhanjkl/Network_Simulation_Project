// Đọc và kiểm tra cấu hình JSON.
#include "config.h"
#include "json.hpp"

#include <cstdint>
#include <fstream>
#include <set>
#include <string>

using json = nlohmann::json;

namespace {

void RequireKey(const json& obj, const std::string& key, const std::string& prefix) {
  if (!obj.is_object() || !obj.contains(key)) {
    throw ConfigError(prefix + key + ": missing required field");
  }
}

void RejectUnknownKeys(const json& obj,
                       const std::set<std::string>& allowed,
                       const std::string& prefix) {
  if (!obj.is_object()) {
    throw ConfigError(prefix + ": expected JSON object");
  }
  for (const auto& item : obj.items()) {
    if (allowed.find(item.key()) == allowed.end()) {
      throw ConfigError(prefix + item.key() + ": unknown field");
    }
  }
}

std::string RequireString(const json& obj, const std::string& key, const std::string& prefix) {
  RequireKey(obj, key, prefix);
  const auto& val = obj.at(key);
  if (!val.is_string()) {
    throw ConfigError(prefix + key + ": must be a string");
  }
  return val.get<std::string>();
}

int64_t RequireInt(const json& obj, const std::string& key, const std::string& prefix) {
  RequireKey(obj, key, prefix);
  const auto& val = obj.at(key);
  if (!val.is_number_integer()) {
    throw ConfigError(prefix + key + ": must be an integer");
  }
  return val.get<int64_t>();
}

double RequireNumber(const json& obj, const std::string& key, const std::string& prefix) {
  RequireKey(obj, key, prefix);
  const auto& val = obj.at(key);
  if (!val.is_number()) {
    throw ConfigError(prefix + key + ": must be a number");
  }
  return val.get<double>();
}

bool IsValidApId(const std::string& id) {
  return id.size() == 3 && id[0] == 'a' && id[1] == 'p' && id[2] >= '1' && id[2] <= '4';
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
    RejectUnknownKeys(j,
                      {"schema_version",
                       "scenario_name",
                       "option",
                       "office",
                       "aps",
                       "wired",
                       "bottleneck",
                       "traffic",
                       "sim"},
                      "");

    Config cfg;
    cfg.schemaVersion = RequireString(j, "schema_version", "");
    if (cfg.schemaVersion != "1.0") {
      throw ConfigError("schema_version: '" + cfg.schemaVersion + "' invalid (must be '1.0')");
    }

    cfg.scenarioName = RequireString(j, "scenario_name", "");
    if (cfg.scenarioName.empty() || cfg.scenarioName.size() > 100) {
      throw ConfigError("scenario_name: length must be between 1 and 100");
    }

    cfg.option = RequireString(j, "option", "");
    if (cfg.option.empty() || cfg.option.size() > 20) {
      throw ConfigError("option: length must be between 1 and 20");
    }

    // 0. Validate office dimensions (20m x 10m)
    RequireKey(j, "office", "");
    const auto& office = j.at("office");
    RejectUnknownKeys(office, {"width_m", "depth_m"}, "office.");
    int64_t widthM = RequireInt(office, "width_m", "office.");
    int64_t depthM = RequireInt(office, "depth_m", "office.");
    if (widthM != 20 || depthM != 10) {
      throw ConfigError("office: dimensions must be width_m=20 and depth_m=10");
    }

    // 1. Validate APs
    RequireKey(j, "aps", "");
    const auto& apsJson = j.at("aps");
    if (!apsJson.is_array() || apsJson.empty() || apsJson.size() > 4) {
      throw ConfigError("aps: must contain 1 to 4 APs");
    }

    std::set<std::string> seenPositions;
    std::set<std::string> seenIds;
    for (size_t i = 0; i < apsJson.size(); ++i) {
      std::string prefix = "aps[" + std::to_string(i) + "].";
      const auto& apObj = apsJson[i];
      RejectUnknownKeys(apObj, {"id", "position", "channel"}, prefix);

      ApCfg ap;
      ap.id = RequireString(apObj, "id", prefix);
      ap.position = RequireString(apObj, "position", prefix);
      int64_t chVal = RequireInt(apObj, "channel", prefix);

      if (!IsValidApId(ap.id)) {
        throw ConfigError(prefix + "id: '" + ap.id + "' invalid (must match ^ap[1-4]$)");
      }
      if (!seenIds.insert(ap.id).second) {
        throw ConfigError(prefix + "id: duplicate AP id '" + ap.id + "'");
      }
      if (!seenPositions.insert(ap.position).second) {
        throw ConfigError(prefix + "position: duplicate position '" + ap.position + "'");
      }
      MapApPosition(ap.position, ap.x, ap.y, prefix + "position");

      if (chVal != 36 && chVal != 40 && chVal != 44 && chVal != 48) {
        throw ConfigError(prefix + "channel: " + std::to_string(chVal) +
                          " invalid (must be 36, 40, 44, or 48)");
      }
      ap.channel = static_cast<int>(chVal);
      cfg.aps.push_back(ap);
    }

    // 2. Validate wired LAN
    RequireKey(j, "wired", "");
    const auto& wired = j.at("wired");
    RejectUnknownKeys(wired, {"desktops", "lan_mbps", "lan_delay_ms"}, "wired.");

    int64_t desksVal = RequireInt(wired, "desktops", "wired.");
    cfg.lanMbps = RequireNumber(wired, "lan_mbps", "wired.");
    cfg.lanDelayMs = RequireNumber(wired, "lan_delay_ms", "wired.");

    if (desksVal < 0 || desksVal > 10) {
      throw ConfigError("wired.desktops: must be between 0 and 10");
    }
    cfg.desktops = static_cast<int>(desksVal);

    if (cfg.lanMbps != 100.0 && cfg.lanMbps != 1000.0) {
      throw ConfigError("wired.lan_mbps: must be 100 or 1000");
    }
    if (cfg.lanDelayMs < 0.0 || cfg.lanDelayMs > 10.0) {
      throw ConfigError("wired.lan_delay_ms: must be between 0 and 10");
    }

    // 3. Validate bottleneck link
    RequireKey(j, "bottleneck", "");
    const auto& bn = j.at("bottleneck");
    RejectUnknownKeys(bn, {"bandwidth_mbps", "delay_ms", "queue_packets"}, "bottleneck.");

    cfg.bnMbps = RequireNumber(bn, "bandwidth_mbps", "bottleneck.");
    cfg.bnDelayMs = RequireNumber(bn, "delay_ms", "bottleneck.");
    int64_t qVal = RequireInt(bn, "queue_packets", "bottleneck.");

    if (cfg.bnMbps < 1.0 || cfg.bnMbps > 1000.0) {
      throw ConfigError("bottleneck.bandwidth_mbps: must be between 1 and 1000");
    }
    if (cfg.bnDelayMs < 1.0 || cfg.bnDelayMs > 100.0) {
      throw ConfigError("bottleneck.delay_ms: must be between 1 and 100");
    }
    if (qVal < 10 || qVal > 1000) {
      throw ConfigError("bottleneck.queue_packets: must be between 10 and 1000");
    }
    cfg.bnQueuePackets = static_cast<int>(qVal);

    // 4. Validate traffic
    RequireKey(j, "traffic", "");
    const auto& tr = j.at("traffic");
    RejectUnknownKeys(tr, {"load", "wifi_users", "profiles"}, "traffic.");

    cfg.load = RequireString(tr, "load", "traffic.");
    int64_t wifiUsersVal = RequireInt(tr, "wifi_users", "traffic.");

    if (cfg.load != "low" && cfg.load != "high") {
      throw ConfigError("traffic.load: must be 'low' or 'high'");
    }
    if (wifiUsersVal < 1 || wifiUsersVal > 40) {
      throw ConfigError("traffic.wifi_users: must be between 1 and 40");
    }
    cfg.wifiUsers = static_cast<int>(wifiUsersVal);

    RequireKey(tr, "profiles", "traffic.");
    const auto& profs = tr.at("profiles");
    if (!profs.is_array() || profs.empty()) {
      throw ConfigError("traffic.profiles: must be a non-empty array");
    }

    std::set<std::string> seenProfileTypes;
    int totalSessions = 0;
    for (size_t i = 0; i < profs.size(); ++i) {
      std::string prefix = "traffic.profiles[" + std::to_string(i) + "].";
      RejectUnknownKeys(profs[i], {"type", "sessions"}, prefix);

      ProfileCfg p;
      p.type = RequireString(profs[i], "type", prefix);
      int64_t sessVal = RequireInt(profs[i], "sessions", prefix);

      if (p.type != "web" && p.type != "file") {
        throw ConfigError(prefix + "type: '" + p.type + "' invalid (must be 'web' or 'file')");
      }
      if (!seenProfileTypes.insert(p.type).second) {
        throw ConfigError(prefix + "type: duplicate profile type '" + p.type + "'");
      }
      if (sessVal < 0 || sessVal > 40) {
        throw ConfigError(prefix + "sessions: must be between 0 and 40");
      }
      p.sessions = static_cast<int>(sessVal);
      totalSessions += p.sessions;
      cfg.profiles.push_back(p);
    }

    if (totalSessions > cfg.wifiUsers + cfg.desktops) {
      throw ConfigError("traffic.profiles: total sessions (" + std::to_string(totalSessions) +
                        ") exceeds total clients (" +
                        std::to_string(cfg.wifiUsers + cfg.desktops) + ")");
    }

    // 5. Validate simulation parameters
    RequireKey(j, "sim", "");
    const auto& sim = j.at("sim");
    RejectUnknownKeys(sim, {"duration_s", "warmup_s", "seed", "run"}, "sim.");

    int64_t durVal = RequireInt(sim, "duration_s", "sim.");
    cfg.warmupS = RequireNumber(sim, "warmup_s", "sim.");
    int64_t seedVal = RequireInt(sim, "seed", "sim.");
    int64_t runVal = RequireInt(sim, "run", "sim.");

    if (durVal < 10 || durVal > 120) {
      throw ConfigError("sim.duration_s: must be between 10 and 120");
    }
    cfg.durationS = static_cast<int>(durVal);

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