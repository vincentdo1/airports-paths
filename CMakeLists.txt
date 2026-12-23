cmake_minimum_required(VERSION 3.21)
project(airport_routing LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Debug)
endif()

# GCC/Clang spelling, so guard it: MSVC would choke on the unknown flags.
if(CMAKE_CXX_COMPILER_ID MATCHES "GNU|Clang")
  add_compile_options(-Wall -Wextra)
endif()

# The routing engine for the web page, built with the "wasm" preset. It goes
# straight into the frontend, where it is committed so npm needs no C++ tools.
if(EMSCRIPTEN)
  add_executable(engine wasm/engine.cpp AdjList.cpp Algorithms.cpp)
  target_compile_options(engine PRIVATE -flto -fno-exceptions -fno-rtti)
  target_link_options(engine PRIVATE -O3 -flto --no-entry -sSTANDALONE_WASM -sFILESYSTEM=0)
  set_target_properties(engine PROPERTIES SUFFIX ".wasm"
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_SOURCE_DIR}/visual-graph/src/engine)
  return()
endif()

option(ENABLE_SANITIZERS "Build with AddressSanitizer and UndefinedBehaviorSanitizer" OFF)
if(ENABLE_SANITIZERS)
  if(CMAKE_CXX_COMPILER_ID MATCHES "GNU|Clang")
    add_compile_options(-fsanitize=address,undefined -fno-omit-frame-pointer)
    add_link_options(-fsanitize=address,undefined)
  else()
    message(WARNING "ENABLE_SANITIZERS is only supported for GCC/Clang; ignoring")
  endif()
endif()

find_package(Threads REQUIRED)

add_library(airport_core STATIC AdjList.cpp Algorithms.cpp)

add_library(threadpool STATIC ThreadPool.cpp)
target_link_libraries(threadpool PUBLIC Threads::Threads)

add_executable(server server.cpp)
target_link_libraries(server PRIVATE airport_core threadpool)
if(WIN32)
  target_link_libraries(server PRIVATE ws2_32)
endif()

add_executable(main main.cpp)
target_link_libraries(main PRIVATE airport_core)

enable_testing()

add_library(catch_main STATIC catch/catchmain.cpp)
target_include_directories(catch_main PUBLIC catch)

# Suites load data by relative path, so run from the repo root. 'test' is a
# reserved target name, hence test_adjlist.
function(add_catch_test target source)
  add_executable(${target} tests/${source}.cpp)
  target_link_libraries(${target} PRIVATE catch_main ${ARGN})
  add_test(NAME ${target} COMMAND ${target} WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
endfunction()

add_catch_test(test_adjlist test        airport_core)
add_catch_test(test_alg     test_alg    airport_core)
add_catch_test(testRouting  testRouting airport_core)
add_catch_test(testPool     testPool    threadpool)

add_catch_test(testBFS      testBFS     airport_core)

add_executable(route_answers tests/route_answers.cpp)
target_link_libraries(route_answers PRIVATE airport_core)
add_test(
  NAME route_answers
  COMMAND route_answers tests/route_answers.txt
  WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}
)

# needs a POSIX shell and curl
if(UNIX)
  add_test(
    NAME api_integration
    COMMAND bash ${CMAKE_SOURCE_DIR}/tests/api_test.sh $<TARGET_FILE:server>
    WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}
  )
endif()
