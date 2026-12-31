// Traffic generators theo traffic profile.
#pragma once

#include "config.h"
#include "topology.h"

#include <cstdint>
#include <string>
#include <vector>

// Một phiên = một luồng đi (client -> server), nhận ra bằng cổng đích.
struct FlowTag {
  uint16_t port;       // web: 5000 + i, file: 6000 + i (i tính từ 1)
  std::string profile; // "web" | "file"
  std::string node;    // "sta3", "desk1", ...
};

// Cài ứng dụng gửi trên client và PacketSink trên server.
// Gọi trước Simulator::Run(). Ném ConfigError nếu không đủ client hoặc thời gian.
std::vector<FlowTag> InstallTraffic(const Config& cfg, const Topology& topo);
