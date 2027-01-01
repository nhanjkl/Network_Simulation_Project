// FlowMonitor, tính chỉ số và ghi kết quả (công thức: docs/06-metrics.md).
#include "results.h"
#include "json.hpp"

#include "ns3/internet-module.h"

#include <filesystem>
#include <fstream>
#include <iostream>
#include <map>
#include <sstream>
#include <stdexcept>

using json = nlohmann::ordered_json;

namespace {

// Cộng dồn số đếm thô của một nhóm luồng.
struct Totals {
  int flows = 0;
  uint64_t txPackets = 0;
  uint64_t rxPackets = 0;
  uint64_t jitterSamples = 0; // tổng (rxPackets - 1) của các luồng
  double delaySumS = 0;
  double jitterSumS = 0;
  double throughputMbps = 0;
};

json MeanDelayMs(double delaySumS, uint64_t rx) {
  return rx == 0 ? json(nullptr) : json(delaySumS / rx * 1000.0);
}

json MeanJitterMs(double jitterSumS, uint64_t samples) {
  return samples == 0 ? json(nullptr) : json(jitterSumS / samples * 1000.0);
}

json LossPct(uint64_t tx, uint64_t rx) {
  if (tx == 0) {
    return nullptr;
  }
  return rx >= tx ? json(0.0) : json(static_cast<double>(tx - rx) / tx * 100.0);
}

std::string ToString(ns3::Ipv4Address address) {
  std::ostringstream out;
  address.Print(out);
  return out.str();
}

json TopologyJson(const Topology& topo) {
  json nodes = json::array();
  for (const auto& n : topo.nodes) {
    json node = {{"id", n.id}, {"type", n.type}};
    if (n.x && n.y) {
      node["x"] = *n.x;
      node["y"] = *n.y;
    }
    if (!n.ip.empty()) {
      node["ip"] = n.ip;
    }
    if (n.ap) {
      node["ap"] = *n.ap;
    }
    nodes.push_back(node);
  }
  json links = json::array();
  for (const auto& l : topo.links) {
    json link = {{"from", l.from}, {"to", l.to}, {"kind", l.kind}};
    if (l.mbps) {
      link["mbps"] = *l.mbps;
    }
    links.push_back(link);
  }
  return {{"nodes", nodes}, {"links", links}};
}

} // namespace

void WriteResults(const Config& cfg,
                  const Topology& topo,
                  ns3::Ptr<ns3::FlowMonitor> monitor,
                  ns3::FlowMonitorHelper& flowmonHelper,
                  const std::vector<FlowTag>& tags,
                  const std::string& outPath,
                  double wallTimeS) {
  monitor->CheckForLostPackets();
  auto classifier = ns3::DynamicCast<ns3::Ipv4FlowClassifier>(flowmonHelper.GetClassifier());

  std::map<uint16_t, const FlowTag*> byPort;
  for (const auto& tag : tags) {
    byPort[tag.port] = &tag;
  }

  Totals all;
  std::map<std::string, Totals> byProfile{{"web", {}}, {"file", {}}};
  json flows = json::array();

  for (const auto& [flowId, st] : monitor->GetFlowStats()) {
    const auto tuple = classifier->FindFlow(flowId);
    // Chỉ giữ luồng đi (đích là server, cổng của một phiên). Luồng ACK bị loại ở đây.
    const auto it = byPort.find(tuple.destinationPort);
    if (tuple.destinationAddress != topo.serverAddr || it == byPort.end()) {
      continue;
    }
    const FlowTag& tag = *it->second;

    const uint64_t tx = st.txPackets;
    const uint64_t rx = st.rxPackets;
    const double delayS = st.delaySum.GetSeconds();
    const double jitterS = st.jitterSum.GetSeconds();
    const double firstTx = st.timeFirstTxPacket.GetSeconds();
    const double lastRx = st.timeLastRxPacket.GetSeconds();
    const double interval = lastRx - firstTx;
    const double throughput = (rx > 0 && interval > 0) ? 8.0 * st.rxBytes / interval / 1e6 : 0.0;

    json flow = {{"flow_id", flowId},
                 {"src", ToString(tuple.sourceAddress)},
                 {"dst", ToString(tuple.destinationAddress)},
                 {"protocol", tuple.protocol == 17 ? "UDP" : "TCP"},
                 {"profile", tag.profile},
                 {"node", tag.node},
                 {"tx_packets", tx},
                 {"rx_packets", rx},
                 {"tx_bytes", st.txBytes},
                 {"rx_bytes", st.rxBytes},
                 {"delay_sum_s", delayS},
                 {"jitter_sum_s", jitterS},
                 {"time_first_tx_s", firstTx},
                 {"time_last_rx_s", rx > 0 ? lastRx : 0.0},
                 {"throughput_mbps", throughput},
                 {"mean_delay_ms", MeanDelayMs(delayS, rx)},
                 {"mean_jitter_ms", MeanJitterMs(jitterS, rx > 1 ? rx - 1 : 0)},
                 {"loss_pct", LossPct(tx, rx)}};
    flows.push_back(flow);

    for (Totals* t : {&all, &byProfile[tag.profile]}) {
      t->flows += 1;
      t->txPackets += tx;
      t->rxPackets += rx;
      t->jitterSamples += rx > 1 ? rx - 1 : 0;
      t->delaySumS += delayS;
      t->jitterSumS += jitterS;
      t->throughputMbps += throughput;
    }
  }

  if (flows.size() != tags.size()) {
    std::cerr << "Warning: " << tags.size() - flows.size() << " session(s) sent no packet\n";
  }

  const json loss = LossPct(all.txPackets, all.rxPackets);
  json profiles = json::object();
  for (const std::string name : {"web", "file"}) {
    const Totals& t = byProfile[name];
    profiles[name] = {{"flows", t.flows},
                      {"throughput_mbps", t.throughputMbps},
                      {"mean_delay_ms", MeanDelayMs(t.delaySumS, t.rxPackets)},
                      {"loss_pct", LossPct(t.txPackets, t.rxPackets)}};
  }

  const json result = {
      {"schema_version", "1.0"},
      {"simulator", "ns-3.47"},
      {"run_info",
       {{"run_id", ""},
        {"option", cfg.option},
        {"load", cfg.load},
        {"seed", cfg.seed},
        {"run", cfg.run},
        {"duration_s", cfg.durationS},
        {"wall_time_s", wallTimeS}}},
      {"topology", TopologyJson(topo)},
      {"summary",
       {{"flows", all.flows},
        {"total_throughput_mbps", all.throughputMbps},
        {"mean_delay_ms", MeanDelayMs(all.delaySumS, all.rxPackets)},
        {"mean_jitter_ms", MeanJitterMs(all.jitterSumS, all.jitterSamples)},
        {"loss_pct", loss},
        {"pdr_pct", loss.is_null() ? json(nullptr) : json(100.0 - loss.get<double>())}}},
      {"by_profile", profiles},
      {"flows", flows},
      {"raw_files", {"flowmon.xml"}}};

  const std::filesystem::path out(outPath);
  if (out.has_parent_path()) {
    std::filesystem::create_directories(out.parent_path());
  }
  monitor->SerializeToXmlFile((out.parent_path() / "flowmon.xml").string(), true, true);

  std::ofstream file(out);
  file << result.dump(2) << '\n';
  if (!file) {
    throw std::runtime_error("Cannot write " + outPath);
  }
}
