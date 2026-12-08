// Tạo AP, STA, liên kết có dây, vị trí, truyền sóng.
#include "topology.h"

#include "ns3/core-module.h"
#include "ns3/csma-module.h"
#include "ns3/internet-module.h"
#include "ns3/mobility-module.h"
#include "ns3/network-module.h"
#include "ns3/point-to-point-module.h"
#include "ns3/wifi-module.h"

#include <cmath>
#include <sstream>
#include <string>
#include <vector>

namespace {

std::string Ipv4ToString(ns3::Ipv4Address addr) {
  std::ostringstream oss;
  addr.Print(oss);
  return oss.str();
}

void SetNodePosition(ns3::Ptr<ns3::Node> node, double x, double y, double z) {
  ns3::Ptr<ns3::ConstantPositionMobilityModel> mob =
      node->GetObject<ns3::ConstantPositionMobilityModel>();
  if (mob) {
    mob->SetPosition(ns3::Vector(x, y, z));
  }
}

} // namespace

Topology BuildTopology(const ::Config& cfg) {
  Topology topo;

  // 1. Create nodes: router, server, APs, Wi-Fi STAs, wired desktops
  ns3::NodeContainer routerNode;
  routerNode.Create(1);

  ns3::NodeContainer serverNode;
  serverNode.Create(1);

  ns3::NodeContainer apNodes;
  apNodes.Create(static_cast<uint32_t>(cfg.aps.size()));

  ns3::NodeContainer staNodes;
  staNodes.Create(static_cast<uint32_t>(cfg.wifiUsers));

  ns3::NodeContainer deskNodes;
  if (cfg.desktops > 0) {
    deskNodes.Create(static_cast<uint32_t>(cfg.desktops));
  }

  topo.server = serverNode.Get(0);

  // 2. Install Internet stack on all nodes
  ns3::InternetStackHelper internet;
  internet.Install(routerNode);
  internet.Install(serverNode);
  internet.Install(apNodes);
  internet.Install(staNodes);
  if (cfg.desktops > 0) {
    internet.Install(deskNodes);
  }

  // 3. Install mobility model and assign coordinates in the 20m x 10m office
  ns3::MobilityHelper mobility;
  mobility.SetMobilityModel("ns3::ConstantPositionMobilityModel");
  mobility.Install(routerNode);
  mobility.Install(serverNode);
  mobility.Install(apNodes);
  mobility.Install(staNodes);
  if (cfg.desktops > 0) {
    mobility.Install(deskNodes);
  }

  SetNodePosition(routerNode.Get(0), 10.0, 0.2, 1.0);
  SetNodePosition(serverNode.Get(0), 22.0, 5.0, 1.0);

  for (size_t k = 0; k < cfg.aps.size(); ++k) {
    SetNodePosition(apNodes.Get(k), cfg.aps[k].x, cfg.aps[k].y, 2.5);
  }

  ns3::Ptr<ns3::UniformRandomVariable> randX = ns3::CreateObject<ns3::UniformRandomVariable>();
  randX->SetAttribute("Min", ns3::DoubleValue(0.5));
  randX->SetAttribute("Max", ns3::DoubleValue(19.5));

  ns3::Ptr<ns3::UniformRandomVariable> randY = ns3::CreateObject<ns3::UniformRandomVariable>();
  randY->SetAttribute("Min", ns3::DoubleValue(0.5));
  randY->SetAttribute("Max", ns3::DoubleValue(9.5));

  std::vector<double> staX(cfg.wifiUsers);
  std::vector<double> staY(cfg.wifiUsers);
  for (int i = 0; i < cfg.wifiUsers; ++i) {
    staX[i] = randX->GetValue();
    staY[i] = randY->GetValue();
    SetNodePosition(staNodes.Get(i), staX[i], staY[i], 1.0);
  }

  std::vector<double> deskX(cfg.desktops);
  std::vector<double> deskY(cfg.desktops);
  for (int j = 0; j < cfg.desktops; ++j) {
    double x = 2.0 + static_cast<double>(j) * 1.5;
    if (x > 19.0) {
      x = 19.0;
    }
    deskX[j] = x;
    deskY[j] = 1.0;
    SetNodePosition(deskNodes.Get(j), deskX[j], deskY[j], 1.0);
  }

  // 4. Configure Wi-Fi (802.11ac 5 GHz) with one channel object per AP subnet
  ns3::YansWifiChannelHelper channelHelper = ns3::YansWifiChannelHelper::Default();
  std::vector<ns3::Ptr<ns3::YansWifiChannel>> apChannels(cfg.aps.size());
  for (size_t k = 0; k < cfg.aps.size(); ++k) {
    apChannels[k] = channelHelper.Create();
  }

  ns3::YansWifiPhyHelper phy;
  ns3::WifiHelper wifi;
  wifi.SetStandard(ns3::WIFI_STANDARD_80211ac);
  wifi.SetRemoteStationManager("ns3::MinstrelHtWifiManager");

  ns3::WifiMacHelper mac;

  std::vector<ns3::NetDeviceContainer> apWifiDevs(cfg.aps.size());
  for (size_t k = 0; k < cfg.aps.size(); ++k) {
    ns3::Ssid ssid = ns3::Ssid("office-" + cfg.aps[k].id);
    std::string chStr = "{" + std::to_string(cfg.aps[k].channel) + ", 20, BAND_5GHZ, 0}";
    phy.SetChannel(apChannels[k]);
    phy.Set("ChannelSettings", ns3::StringValue(chStr));
    mac.SetType("ns3::ApWifiMac",
                "Ssid", ns3::SsidValue(ssid),
                "BeaconGeneration", ns3::BooleanValue(true));
    apWifiDevs[k] = wifi.Install(phy, mac, apNodes.Get(k));
  }

  std::vector<size_t> staBestAp(cfg.wifiUsers, 0);
  std::vector<std::vector<int>> stasPerAp(cfg.aps.size());
  std::vector<ns3::NetDeviceContainer> staWifiDevs(cfg.wifiUsers);

  for (int i = 0; i < cfg.wifiUsers; ++i) {
    size_t bestAp = 0;
    double bestDistSq = 1e18;
    for (size_t k = 0; k < cfg.aps.size(); ++k) {
      double dx = staX[i] - cfg.aps[k].x;
      double dy = staY[i] - cfg.aps[k].y;
      double distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestAp = k;
      }
    }
    staBestAp[i] = bestAp;
    stasPerAp[bestAp].push_back(i);

    ns3::Ssid ssid = ns3::Ssid("office-" + cfg.aps[bestAp].id);
    std::string chStr = "{" + std::to_string(cfg.aps[bestAp].channel) + ", 20, BAND_5GHZ, 0}";
    phy.SetChannel(apChannels[bestAp]);
    phy.Set("ChannelSettings", ns3::StringValue(chStr));
    mac.SetType("ns3::StaWifiMac",
                "Ssid", ns3::SsidValue(ssid),
                "ActiveProbing", ns3::BooleanValue(false));
    staWifiDevs[i] = wifi.Install(phy, mac, staNodes.Get(i));
  }

  // Assign IPv4 subnets 10.1.<k+1>.0/24 per AP cell
  std::vector<std::string> apIps(cfg.aps.size());
  std::vector<std::string> staIps(cfg.wifiUsers);
  ns3::Ipv4AddressHelper ipv4;

  for (size_t k = 0; k < cfg.aps.size(); ++k) {
    ns3::NetDeviceContainer cellDevs;
    cellDevs.Add(apWifiDevs[k]);
    for (int staIdx : stasPerAp[k]) {
      cellDevs.Add(staWifiDevs[staIdx]);
    }

    std::string base = "10.1." + std::to_string(k + 1) + ".0";
    ipv4.SetBase(base.c_str(), "255.255.255.0");
    ns3::Ipv4InterfaceContainer cellIfs = ipv4.Assign(cellDevs);

    apIps[k] = Ipv4ToString(cellIfs.GetAddress(0));
    for (size_t m = 0; m < stasPerAp[k].size(); ++m) {
      int staIdx = stasPerAp[k][m];
      staIps[staIdx] = Ipv4ToString(cellIfs.GetAddress(static_cast<uint32_t>(m + 1)));
    }
  }

  // 5. Wired CSMA uplinks from each AP to the office router (10.2.<k+1>.0/24)
  ns3::CsmaHelper lanCsma;
  lanCsma.SetChannelAttribute(
      "DataRate", ns3::StringValue(std::to_string(cfg.lanMbps) + "Mbps"));
  lanCsma.SetChannelAttribute(
      "Delay", ns3::StringValue(std::to_string(cfg.lanDelayMs) + "ms"));

  for (size_t k = 0; k < cfg.aps.size(); ++k) {
    ns3::NodeContainer uplinkNodes(routerNode.Get(0), apNodes.Get(k));
    ns3::NetDeviceContainer uplinkDevs = lanCsma.Install(uplinkNodes);
    std::string base = "10.2." + std::to_string(k + 1) + ".0";
    ipv4.SetBase(base.c_str(), "255.255.255.0");
    ipv4.Assign(uplinkDevs);

    topo.links.push_back({cfg.aps[k].id, "router", "wired", cfg.lanMbps});
  }

  // 6. Wired CSMA LAN for desktop PCs (10.3.1.0/24)
  std::vector<std::string> deskIps(cfg.desktops);
  if (cfg.desktops > 0) {
    ns3::NodeContainer deskLanNodes;
    deskLanNodes.Add(routerNode.Get(0));
    deskLanNodes.Add(deskNodes);

    ns3::NetDeviceContainer deskLanDevs = lanCsma.Install(deskLanNodes);
    ipv4.SetBase("10.3.1.0", "255.255.255.0");
    ns3::Ipv4InterfaceContainer deskIfs = ipv4.Assign(deskLanDevs);

    for (int j = 0; j < cfg.desktops; ++j) {
      std::string deskId = "desk" + std::to_string(j + 1);
      deskIps[j] = Ipv4ToString(deskIfs.GetAddress(static_cast<uint32_t>(j + 1)));
      topo.links.push_back({deskId, "router", "wired", cfg.lanMbps});
    }
  }

  // 7. Bottleneck Point-to-Point WAN link between router and server (10.10.1.0/30)
  ns3::PointToPointHelper p2p;
  p2p.SetDeviceAttribute(
      "DataRate", ns3::StringValue(std::to_string(cfg.bnMbps) + "Mbps"));
  p2p.SetChannelAttribute(
      "Delay", ns3::StringValue(std::to_string(cfg.bnDelayMs) + "ms"));
  p2p.SetQueue("ns3::DropTailQueue<Packet>",
               "MaxSize", ns3::StringValue(std::to_string(cfg.bnQueuePackets) + "p"));

  ns3::NodeContainer wanNodes(routerNode.Get(0), serverNode.Get(0));
  ns3::NetDeviceContainer wanDevs = p2p.Install(wanNodes);

  ipv4.SetBase("10.10.1.0", "255.255.255.252");
  ns3::Ipv4InterfaceContainer wanIfs = ipv4.Assign(wanDevs);

  std::string routerWanIp = Ipv4ToString(wanIfs.GetAddress(0));
  topo.serverAddr = wanIfs.GetAddress(1);
  std::string serverWanIp = Ipv4ToString(topo.serverAddr);

  topo.links.push_back({"router", "server", "bottleneck", cfg.bnMbps});

  // 8. Build global IPv4 routing tables
  ns3::Ipv4GlobalRoutingHelper::PopulateRoutingTables();

  // 9. Populate ordered clients (sta1..staN then desk1..deskM) and metadata
  for (int i = 0; i < cfg.wifiUsers; ++i) {
    std::string staId = "sta" + std::to_string(i + 1);
    std::string apId = cfg.aps[staBestAp[i]].id;
    topo.clients.Add(staNodes.Get(i));
    topo.clientIds.push_back(staId);
    topo.nodes.push_back({staId, "sta", staX[i], staY[i], staIps[i], apId});
    topo.links.push_back({staId, apId, "wifi", 0.0});
  }

  for (int j = 0; j < cfg.desktops; ++j) {
    std::string deskId = "desk" + std::to_string(j + 1);
    topo.clients.Add(deskNodes.Get(j));
    topo.clientIds.push_back(deskId);
    topo.nodes.push_back({deskId, "desktop", deskX[j], deskY[j], deskIps[j], ""});
  }

  for (size_t k = 0; k < cfg.aps.size(); ++k) {
    topo.nodes.push_back(
        {cfg.aps[k].id, "ap", cfg.aps[k].x, cfg.aps[k].y, apIps[k], ""});
  }

  topo.nodes.push_back({"router", "router", 10.0, 0.2, routerWanIp, ""});
  topo.nodes.push_back({"server", "server", 22.0, 5.0, serverWanIp, ""});

  return topo;
}