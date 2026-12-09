// Tạo AP, STA, liên kết có dây, vị trí, truyền sóng.
#pragma once

#include "config.h"
#include "ns3/core-module.h"
#include "ns3/internet-module.h"
#include "ns3/network-module.h"
#include <optional>
#include <string>
#include <vector>

struct NodeInfo {
  std::string id;
  std::string type;               // "ap" | "sta" | "desk" | "switch" | "router" | "server"
  std::optional<double> x;        // required for ap, sta
  std::optional<double> y;        // required for ap, sta
  std::string ip;
  std::optional<std::string> ap;  // only for sta
};

struct LinkInfo {
  std::string from;
  std::string to;
  std::string kind;               // "wifi" | "wired" | "bottleneck"
  std::optional<double> mbps;     // only for wired, bottleneck
};

struct Topology {
  ns3::NodeContainer clients;         // sta1..staN then desk1..deskM, in exact order
  std::vector<std::string> clientIds; // "sta1", ..., "desk1", ...
  ns3::Ptr<ns3::Node> server;
  ns3::Ipv4Address serverAddr;
  std::vector<NodeInfo> nodes;        // for result.topology
  std::vector<LinkInfo> links;
};

Topology BuildTopology(const Config& cfg);
