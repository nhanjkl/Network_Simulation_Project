// Traffic generators theo traffic profile (scenarios/traffic-profiles.json).
#include "traffic.h"

#include "ns3/applications-module.h"
#include "ns3/core-module.h"

#include <algorithm>

namespace {

constexpr uint16_t kWebPortBase = 5000;
constexpr uint16_t kFilePortBase = 6000;
constexpr uint32_t kWebPacketBytes = 1000;
const char* const kWebRate = "1Mbps";
constexpr double kWebOnMeanS = 1.0;
constexpr double kWebOffMeanS = 2.0;
constexpr uint64_t kFileBytes = 20000000;
constexpr double kFileStartSpreadS = 2.0;
constexpr double kStopBeforeEndS = 2.0;
// Stream cố định để cùng seed/run cho cùng kết quả (topology dùng từ 100).
constexpr int64_t kTrafficStream = 10000;

int Sessions(const Config& cfg, const std::string& type) {
  for (const auto& p : cfg.profiles) {
    if (p.type == type) {
      return p.sessions;
    }
  }
  return 0;
}

ns3::Ptr<ns3::ExponentialRandomVariable> Exponential(double mean, int64_t stream) {
  auto rv = ns3::CreateObject<ns3::ExponentialRandomVariable>();
  rv->SetAttribute("Mean", ns3::DoubleValue(mean));
  rv->SetStream(stream);
  return rv;
}

} // namespace

std::vector<FlowTag> InstallTraffic(const Config& cfg, const Topology& topo) {
  const int web = Sessions(cfg, "web");
  const int file = Sessions(cfg, "file");
  if (static_cast<uint32_t>(web + file) > topo.clients.GetN()) {
    throw ConfigError("traffic.profiles: total sessions exceed the number of clients");
  }
  const double start = cfg.warmupS;
  const double stop = cfg.durationS - kStopBeforeEndS;
  if (start >= stop) {
    throw ConfigError("sim.warmup_s: must be less than duration_s - 2");
  }

  auto fileStart = ns3::CreateObject<ns3::UniformRandomVariable>();
  fileStart->SetStream(kTrafficStream);
  int64_t stream = kTrafficStream + 1;

  std::vector<FlowTag> tags;
  // Gán lần lượt theo topo.clients: web trước, file sau, mỗi máy tối đa 1 phiên.
  for (int k = 0; k < web + file; ++k) {
    const bool isWeb = k < web;
    const uint16_t port = isWeb ? kWebPortBase + k + 1 : kFilePortBase + (k - web) + 1;
    const ns3::Address remote = ns3::InetSocketAddress(topo.serverAddr, port);

    ns3::PacketSinkHelper sink("ns3::TcpSocketFactory",
                               ns3::InetSocketAddress(ns3::Ipv4Address::GetAny(), port));
    ns3::ApplicationContainer sinkApp = sink.Install(topo.server);
    sinkApp.Start(ns3::Seconds(0.0));
    sinkApp.Stop(ns3::Seconds(cfg.durationS));

    ns3::ApplicationContainer app;
    double appStart = start;
    if (isWeb) {
      ns3::OnOffHelper onoff("ns3::TcpSocketFactory", remote);
      onoff.SetAttribute("PacketSize", ns3::UintegerValue(kWebPacketBytes));
      onoff.SetAttribute("DataRate", ns3::DataRateValue(ns3::DataRate(kWebRate)));
      onoff.SetAttribute("OnTime", ns3::PointerValue(Exponential(kWebOnMeanS, stream++)));
      onoff.SetAttribute("OffTime", ns3::PointerValue(Exponential(kWebOffMeanS, stream++)));
      app = onoff.Install(topo.clients.Get(k));
    } else {
      ns3::BulkSendHelper bulk("ns3::TcpSocketFactory", remote);
      bulk.SetAttribute("MaxBytes", ns3::UintegerValue(kFileBytes));
      app = bulk.Install(topo.clients.Get(k));
      appStart = std::min(start + fileStart->GetValue(0.0, kFileStartSpreadS), stop - 0.1);
    }
    app.Start(ns3::Seconds(appStart));
    app.Stop(ns3::Seconds(stop));

    tags.push_back({port, isWeb ? "web" : "file", topo.clientIds.at(k)});
  }
  return tags;
}
