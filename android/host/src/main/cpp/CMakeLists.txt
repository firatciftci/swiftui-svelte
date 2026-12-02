cmake_minimum_required(VERSION 3.22)
project(svelte_native_host CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

if(NOT HERMES_VERSION)
  message(FATAL_ERROR "Pass -DHERMES_VERSION, the version of hermes-compiler in package.json.")
endif()

set(JSI_ROOT "${CMAKE_BINARY_DIR}/../jsi-${HERMES_VERSION}")
set(JSI_FILES jsi.cpp jsi.h jsi-inl.h instrumentation.h hermes-interfaces.h decorator.h threadsafe.h)
foreach(file IN LISTS JSI_FILES)
  if(NOT EXISTS "${JSI_ROOT}/jsi/${file}")
    file(DOWNLOAD
      "https://raw.githubusercontent.com/facebook/hermes/hermes-v${HERMES_VERSION}/API/jsi/jsi/${file}"
      "${JSI_ROOT}/jsi/${file}.part"
      STATUS status TLS_VERIFY ON)
    list(GET status 0 code)
    if(NOT code EQUAL 0)
      message(FATAL_ERROR "Could not download JSI ${file} for Hermes ${HERMES_VERSION}: ${status}")
    endif()
    file(RENAME "${JSI_ROOT}/jsi/${file}.part" "${JSI_ROOT}/jsi/${file}")
  endif()
endforeach()

add_library(jsi SHARED "${JSI_ROOT}/jsi/jsi.cpp")
target_include_directories(jsi PUBLIC "${JSI_ROOT}")
target_compile_options(jsi PRIVATE -Wno-non-virtual-dtor)

find_package(hermes-engine REQUIRED CONFIG)
find_package(fbjni REQUIRED CONFIG)

add_library(svelte_native SHARED hermes_bridge.cpp)
target_link_libraries(svelte_native PRIVATE jsi hermes-engine::hermesvm fbjni::fbjni log)
