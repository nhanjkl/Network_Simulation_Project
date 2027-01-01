file(GLOB office_sim_sources CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/[^.]*.cc)
build_exec(
  EXECNAME office-sim
  EXECNAME_PREFIX scratch_office-sim_
  SOURCE_FILES "${office_sim_sources}"
  LIBRARIES_TO_LINK "${ns3-libs}" "${ns3-contrib-libs}"
  EXECUTABLE_DIRECTORY_PATH ${CMAKE_OUTPUT_DIRECTORY}/scratch/office-sim/
)