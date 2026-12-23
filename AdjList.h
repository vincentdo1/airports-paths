#pragma once

#include <list>
#include <iostream>
#include <string>
#include <utility>
#include <cmath>
#include <queue>
#include <map>
#include <unordered_map>
#include <vector>

class AdjList
{
  public:
  struct VertexNode;

    struct EdgeNode {
      std::string ID;
      double distance;
      std::pair<VertexNode*, VertexNode*> ends;
    };
    struct VertexNode {
      std::string ID;
      double latitude;
      double longitude;
      std::list<EdgeNode*> edges;
      std::list<EdgeNode*> asEnd;
    };
    std::list<VertexNode*> vertexList;
    std::list<EdgeNode*> edgeList;
    //ctors
    AdjList();
    AdjList(std::string vertexFile, std::string edgeFile);

    //****Rule of 3***
    //dtor
    ~AdjList();

    // Default copying would duplicate owning pointers.
    AdjList& operator =(const AdjList &other) = delete;
    AdjList(const AdjList& rhs) = delete;
    //*******************

    //Calculate distance between two nodes
    double distance(VertexNode* start, VertexNode* end);

    std::string getID(VertexNode* vertex);

    void changeDistance(std::string name, double value);

    void insertEdge(std::string name, VertexNode* start, VertexNode* end);

    void insertVertex(std::string name, double lat , double longt);

    //finding vertex/edge
    VertexNode* findVertex(std::string name);
    EdgeNode* findEdge(std::string name);

    std::map<std::string, double> returnDistances();

    //removing vertex/edge make sure to delete nodes from heap
    void removeVertex(std::string name);
    void removeEdge(std::string name);

    //BFS traversal
    void BFSTraversal();
    void BFSTraversalID(std::string startVertex);

    //Floyd-Warshall's Algorithm
    //first is distrance, second is path
    std::map<std::string, std::map<std::string, std::pair<double, VertexNode*>>> FWAlgorithm();

    //Between-ness centrality
    std::map<std::string, double> BCAlgorithm();

    std::pair<std::string, double> FWSingleOutput(std::string start, std::string end);

    double getShortestDistance(std::string start, std::string end);

    //BFS shortest path (fewest hops) between two airports
    std::vector<std::string> BFSPath(std::string start, std::string end);

    //Dijkstra's shortest path by distance between two airports
    //first is the path in order, second is the total distance
    std::pair<std::vector<std::string>, double> DijkstraPath(std::string start, std::string end);

  private:
    //ID lookups for the two lists. Every insert checks for duplicates, so
    //scanning the lists made loading quadratic in the number of edges.
    std::unordered_map<std::string, VertexNode*> vertexByID;
    std::unordered_map<std::string, EdgeNode*> edgeByID;
};
