// Điểm vào: đọc đường dẫn cấu hình và đầu ra, điều phối mô phỏng.
#include "config.h"
#include "topology.h"
// #include "traffic.h"   // TODO Trí
// #include "results.h"   // TODO Trí

#include "ns3/core-module.h"
#include <chrono>
#include <exception>
#include <iostream>
#include <string>

int main(int argc, char* argv[]) {
  std::string configPath;
  std::string outPath;

  ns3::CommandLine cmd(__FILE__);
  cmd.AddValue("config", "Path to config.json", configPath);
  cmd.AddValue("out", "Path to output result.json", outPath);
  cmd.Parse(argc, argv);

  try {
    if (configPath.empty() || outPath.empty()) {
      throw ConfigError("Both --config and --out arguments are required");
    }

    Config cfg = LoadConfig(configPath);

    ns3::RngSeedManager::SetSeed(cfg.seed);
    ns3::RngSeedManager::SetRun(cfg.run);

    Topology topo = BuildTopology(cfg);

    // TODO Trí: auto tags = InstallTraffic(cfg, topo);
    // TODO Trí: ns3::FlowMonitorHelper flowmonHelper; ns3::Ptr<ns3::FlowMonitor> monitor = flowmonHelper.InstallAll();

    auto startTime = std::chrono::steady_clock::now();
    ns3::Simulator::Stop(ns3::Seconds(cfg.durationS));
    ns3::Simulator::Run();
    auto endTime = std::chrono::steady_clock::now();

    double wallTimeS = std::chrono::duration<double>(endTime - startTime).count();

    // TODO Trí: WriteResults(cfg, topo, monitor, flowmonHelper, tags, outPath, wallTimeS);
    (void)wallTimeS;

    ns3::Simulator::Destroy();
    return 0;
  } catch (const ConfigError& e) {
    std::cerr << "ConfigError: " << e.what() << '\n';
    return 2;
  } catch (const std::exception& e) {
    std::cerr << "SimulationError: " << e.what() << '\n';
    return 3;
  }
}