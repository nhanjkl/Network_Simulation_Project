// Đọc và kiểm tra cấu hình JSON.
#pragma once

#include <cstdint>
#include <stdexcept>
#include <string>
#include <vector>

class ConfigError : public std::runtime_error {
public:
  using std::runtime_error::runtime_error;
};

struct ApCfg {
  std::string id;
  std::string position;
  int channel;
  double x;
  double y;
};

struct ProfileCfg {
  std::string type; // "web" | "file"
  int sessions;
};

struct Config {
  std::string schemaVersion;
  std::string scenarioName;
  std::string option;
  std::vector<ApCfg> aps;
  int desktops;
  double lanMbps;
  double lanDelayMs;
  double bnMbps;
  double bnDelayMs;
  int bnQueuePackets;
  std::string load;
  int wifiUsers;
  std::vector<ProfileCfg> profiles;
  int durationS;
  double warmupS;
  uint32_t seed;
  uint32_t run;
};

Config LoadConfig(const std::string& path);