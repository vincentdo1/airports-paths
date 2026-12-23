// The engine's answers to a fixed set of searches, kept in tests/route_answers.txt.
//   route_answers <file>           fails if the engine answers differently now
//   route_answers <file> --write   records the answers it gives now
// The web page runs a WebAssembly build of this code, and its tests hold that
// build to the same file.
#include "../AdjList.h"
#include <cstdio>
#include <fstream>
#include <iostream>
#include <string>
#include <utility>
#include <vector>

static const int RANDOM_PAIRS = 500;

static std::string join(const std::vector<std::string>& path) {
    std::string out;
    for(const std::string& id : path){
        out += (out.empty() ? "" : " ") + id;
    }
    return out;
}

// "from to|fewest hops|shortest distance|km", with an empty path for no route.
static std::string answer(AdjList& graph, const std::string& from, const std::string& to) {
    std::pair<std::vector<std::string>, double> shortest = graph.DijkstraPath(from, to);
    char km[32];
    std::snprintf(km, sizeof(km), "%.3f", shortest.second);
    return from + " " + to + "|" + join(graph.BFSPath(from, to)) + "|" + join(shortest.first) + "|" + km;
}

int main(int argc, char** argv) {
    if(argc < 2){
        std::cerr << "usage: route_answers <file> [--write]\n";
        return 2;
    }
    AdjList graph("data/nodes500.txt", "data/edges500.txt");
    std::vector<std::string> ids;
    for(AdjList::VertexNode* v : graph.vertexList){
        ids.push_back(v->ID);
    }
    if(ids.empty()){
        return 1;
    }

    std::vector<std::string> now;
    // Same airport twice, then an airport without any routes, both ways round.
    now.push_back(answer(graph, "PEK", "PEK"));
    now.push_back(answer(graph, "MUN", "ORD"));
    now.push_back(answer(graph, "ORD", "MUN"));
    // Spelled out so that every platform picks the same pairs.
    unsigned int state = 2026;
    auto pick = [&]() -> const std::string& {
        state = state * 1103515245u + 12345u;
        return ids[(state >> 16) % ids.size()];
    };
    for(int i = 0; i < RANDOM_PAIRS; i++){
        const std::string& from = pick();
        const std::string& to = pick();
        now.push_back(answer(graph, from, to));
    }

    if(argc > 2 && std::string(argv[2]) == "--write"){
        std::ofstream out(argv[1]);
        for(const std::string& line : now){
            out << line << '\n';
        }
        std::cout << "wrote " << now.size() << " answers\n";
        return out ? 0 : 1;
    }

    std::ifstream in(argv[1]);
    std::vector<std::string> before;
    for(std::string line; std::getline(in, line);){
        if(!line.empty() && line.back() == '\r'){
            line.pop_back();
        }
        before.push_back(line);
    }
    int different = before.size() == now.size() ? 0 : 1;
    for(std::size_t i = 0; i < now.size() && i < before.size(); i++){
        if(now[i] != before[i]){
            different++;
            std::cout << "was " << before[i] << "\nnow " << now[i] << '\n';
        }
    }
    std::cout << now.size() << " answers, " << before.size() << " on file, " << different << " different\n";
    return different == 0 ? 0 : 1;
}
