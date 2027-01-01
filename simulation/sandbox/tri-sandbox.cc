// Sandbox của Trí: n máy -> router -> server, dùng chung traffic.cc và results.cc.
//   --mode=tcp  : web + file qua InstallTraffic
//   --mode=udp  : 1 luồng UDP 5 Mbps để kiểm tra công thức bằng tay
#include "results.h"
#include "traffic.h"

#include "ns3/applications-module.h"
#include "ns3/core-module.h"
#include "ns3/internet-module.h"
#include "ns3/point-to-point-module.h"
#include "ns3/traffic-control-module.h"

#include <iostream>
#include <sstream>

using namespace ns3;

int main(int argc, char* argv[]) {
  std::string mode = "udp";
  std::string out = "/tmp/sandbox/result.json";
  double bnMbps = 10;
  int queue = 100;
  CommandLine cmd(__FILE__);
  cmd.AddValue("mode", "udp | tcp", mode);
  cmd.AddValue("bn", "Bottleneck Mbps", bnMbps);
  cmd.AddValue("queue", "Bottleneck queue (packets)", queue);
  cmd.AddValue("out", "Path to result.json", out);
  cmd.Parse(argc, argv);

  ::Config cfg{};
  cfg.option = "sandbox";
  cfg.load = "low";
  cfg.durationS = 30;
  cfg.warmupS = 2;
  cfg.seed = 1;
  cfg.run = 1;
  cfg.profiles = {{"web", 2}, {"file", 1}};
  RngSeedManager::SetSeed(cfg.seed);
  RngSeedManager::SetRun(cfg.run);

  NodeContainer clients(3);
  NodeContainer router(1);
  NodeContainer server(1);
  InternetStackHelper().InstallAll();

  Topology topo;
  Ipv4AddressHelper ipv4;
  PointToPointHelper access;
  access.SetDeviceAttribute("DataRate", StringValue("100Mbps"));
  access.SetChannelAttribute("Delay", StringValue("5ms"));
  for (uint32_t i = 0; i < clients.GetN(); ++i) {
    auto devs = access.Install(clients.Get(i), router.Get(0));
    ipv4.SetBase(("10.1." + std::to_string(i + 1) + ".0").c_str(), "255.255.255.0");
    ipv4.Assign(devs);
    topo.clients.Add(clients.Get(i));
    topo.clientIds.push_back("sta" + std::to_string(i + 1));
  }

  PointToPointHelper bottleneck;
  bottleneck.SetDeviceAttribute("DataRate", StringValue(std::to_string(bnMbps) + "Mbps"));
  bottleneck.SetChannelAttribute("Delay", StringValue("5ms"));
  bottleneck.SetQueue("ns3::DropTailQueue<Packet>", "MaxSize",
                      StringValue(std::to_string(queue) + "p"));
  auto wan = bottleneck.Install(router.Get(0), server.Get(0));
  ipv4.SetBase("10.2.1.0", "255.255.255.0");
  auto wanIfs = ipv4.Assign(wan);
  TrafficControlHelper().Uninstall(wan);
  topo.server = server.Get(0);
  topo.serverAddr = wanIfs.GetAddress(1);
  Ipv4GlobalRoutingHelper::PopulateRoutingTables();

  // Sơ đồ tối thiểu để result.json đúng schema.
  auto ipOf = [](Ptr<Node> node) {
    std::ostringstream text;
    node->GetObject<Ipv4>()->GetAddress(1, 0).GetLocal().Print(text);
    return text.str();
  };
  for (uint32_t i = 0; i < clients.GetN(); ++i) {
    topo.nodes.push_back({topo.clientIds[i], "desk", std::nullopt, std::nullopt,
                          ipOf(clients.Get(i)), std::nullopt});
    topo.clientIds[i] = "desk" + std::to_string(i + 1);
    topo.nodes.back().id = topo.clientIds[i];
    topo.links.push_back({topo.clientIds[i], "router", "wired", 100.0});
  }
  topo.nodes.push_back({"router", "router", std::nullopt, std::nullopt, ipOf(router.Get(0)),
                        std::nullopt});
  topo.nodes.push_back({"server", "server", std::nullopt, std::nullopt, ipOf(server.Get(0)),
                        std::nullopt});
  topo.links.push_back({"router", "server", "bottleneck", bnMbps});

  std::vector<FlowTag> tags;
  if (mode == "tcp") {
    tags = InstallTraffic(cfg, topo);
  } else {
    const uint16_t port = 5001;
    PacketSinkHelper sink("ns3::UdpSocketFactory",
                          InetSocketAddress(Ipv4Address::GetAny(), port));
    sink.Install(topo.server).Start(Seconds(0));
    OnOffHelper udp("ns3::UdpSocketFactory", InetSocketAddress(topo.serverAddr, port));
    udp.SetConstantRate(DataRate("5Mbps"), 1000);
    auto app = udp.Install(clients.Get(0));
    app.Start(Seconds(cfg.warmupS));
    app.Stop(Seconds(cfg.durationS - 2));
    tags = {{port, "web", "desk1"}};
  }

  FlowMonitorHelper flowmonHelper;
  Ptr<FlowMonitor> monitor = flowmonHelper.InstallAll();
  Simulator::Stop(Seconds(cfg.durationS));
  Simulator::Run();
  WriteResults(cfg, topo, monitor, flowmonHelper, tags, out, 0);
  Simulator::Destroy();
  std::cout << "Wrote " << out << '\n';
  return 0;
}
