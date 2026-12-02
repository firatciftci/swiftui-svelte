cmake_minimum_required(VERSION 3.22)
project(svelte_native_host CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(ReactAndroid REQUIRED CONFIG)
find_package(hermes-engine REQUIRED CONFIG)

add_library(svelte_native SHARED hermes_bridge.cpp)
target_link_libraries(svelte_native PRIVATE ReactAndroid::jsi hermes-engine::hermesvm log)
