// The routing engine for the web page: AdjList compiled to WebAssembly.
// visual-graph/src/engine/index.js loads it. Airports are numbered in the order
// they are added, and only numbers cross the boundary.
#include "../AdjList.h"
#include <emscripten/emscripten.h>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

static AdjList graph;
static std::vector<AdjList::VertexNode*> airports;
static std::unordered_map<std::string, int> numberOf;

// The latest answer, read back through route_stop() and route_km().
static std::vector<int> stops;
static double km = 0;

extern "C" {

// The three letters of the code, packed lowest byte first.
EMSCRIPTEN_KEEPALIVE void add_airport(int code, double lat, double lng) {
    const std::string id = {(char)code, (char)(code >> 8), (char)(code >> 16)};
    graph.insertVertex(id, lat, lng);
    numberOf[id] = (int)airports.size();
    airports.push_back(graph.findVertex(id));
}

EMSCRIPTEN_KEEPALIVE void add_route(int from, int to) {
    graph.insertEdge(airports[from]->ID + airports[to]->ID, airports[from], airports[to]);
}

// Returns how many airports the route passes, both ends included, or 0 for none.
EMSCRIPTEN_KEEPALIVE int find_route(int from, int to, int byDistance) {
    std::vector<std::string> path;
    km = 0;
    if(byDistance){
        std::pair<std::vector<std::string>, double> route = graph.DijkstraPath(airports[from]->ID, airports[to]->ID);
        path = route.first;
        km = route.second;
    } else {
        path = graph.BFSPath(airports[from]->ID, airports[to]->ID);
    }
    stops.clear();
    for(const std::string& id : path){
        stops.push_back(numberOf[id]);
    }
    return (int)stops.size();
}

EMSCRIPTEN_KEEPALIVE int route_stop(int i) { return stops[i]; }

EMSCRIPTEN_KEEPALIVE double route_km() { return km; }

}
