// FlowMonitor, tính chỉ số và ghi kết quả (công thức: docs/06-metrics.md).
#pragma once

#include "config.h"
#include "topology.h"
#include "traffic.h"

#include "ns3/flow-monitor-module.h"

#include <string>
#include <vector>

// Gọi sau Simulator::Run() và trước Simulator::Destroy().
// Ghi result.json vào outPath và flowmon.xml cùng thư mục. Ném std::runtime_error nếu không ghi được.
void WriteResults(const Config& cfg,
                  const Topology& topo,
                  ns3::Ptr<ns3::FlowMonitor> monitor,
                  ns3::FlowMonitorHelper& flowmonHelper,
                  const std::vector<FlowTag>& tags,
                  const std::string& outPath,
                  double wallTimeS);
