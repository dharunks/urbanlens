# Import the Path class so we can build a cross-platform file path.
from pathlib import Path

# Import OSMnx, the library that downloads and processes street networks.
import osmnx as ox

# Resolve the cached GraphML path to backend/data/chennai_graph.graphml.
GRAPHML_PATH = Path(__file__).parent.parent.parent / "data" / "chennai_graph.graphml"


def load_graph():
    # Assume we need to download the graph until a usable cache is proven.
    G = None
    # If a cached GraphML file already exists, try to load it.
    if GRAPHML_PATH.exists():
        # Try to load the graph from the cached GraphML file.
        try:
            # Load the graph from the cached GraphML file.
            G = ox.load_graphml(GRAPHML_PATH)
        # Catch a corrupted or truncated cached GraphML file.
        except Exception:
            # Print a message explaining that the cache is being rebuilt.
            print("Cached graph file is corrupted - re-downloading...")
    # If there is no usable cached graph, download the network.
    if G is None:
        # Download Chennai's walking road network via a Nominatim place query.
        G = ox.graph_from_place("Chennai, India", network_type="walk")
        # Save the downloaded graph to disk so future runs reuse the cache.
        ox.save_graphml(G, GRAPHML_PATH)

    # Estimate a plausible travel speed for every edge based on its road type.
    G = ox.add_edge_speeds(G)
    # Compute the travel time in seconds for every edge from speed and length.
    G = ox.add_edge_travel_times(G)

    # Count the number of nodes (intersections) in the graph.
    node_count = G.number_of_nodes()
    # Count the number of edges (street segments) in the graph.
    edge_count = G.number_of_edges()

    # Print the summary counts for the loaded graph.
    print(f"Chennai walk graph: {node_count} nodes, {edge_count} edges")

    # Return the finished graph so callers can use it.
    return G
