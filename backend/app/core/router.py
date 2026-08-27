# Import osmnx for the nearest-node lookup helper.
import osmnx as ox

# Import networkx for shortest-path computation.
import networkx as nx

# Define the weight dictionaries for each health profile.
PROFILES = {
    # Normal users weight all four environmental factors fairly evenly.
    "Normal": {"aqi": 0.30, "heat": 0.25, "noise": 0.20, "greenery": 0.25},
    # Asthma users strongly prioritise clean air over everything else.
    "Asthma": {"aqi": 0.50, "heat": 0.20, "noise": 0.15, "greenery": 0.15},
    # Senior citizens care most about heat and air quality.
    "Senior Citizen": {"aqi": 0.35, "heat": 0.35, "noise": 0.20, "greenery": 0.10},
    # Runners value air quality and heat, with some green space.
    "Runner": {"aqi": 0.40, "heat": 0.30, "noise": 0.15, "greenery": 0.15},
    # Cyclists care about air, noise, and green space.
    "Cyclist": {"aqi": 0.35, "heat": 0.20, "noise": 0.25, "greenery": 0.20},
}


def edge_health_cost(data, weights):
    # Read the AQI value for this edge, defaulting to zero if missing.
    aqi = data.get("aqi", 0.0)
    # Read the heat (temperature) value, defaulting to zero if missing.
    heat = data.get("heat", 0.0)
    # Read the noise (dB) value, defaulting to zero if missing.
    noise = data.get("noise", 0.0)
    # Read the greenery score, defaulting to zero if missing.
    greenery = data.get("greenery", 0.0)
    # Compute the weighted health cost; greenery subtracts because it helps.
    cost = (aqi * weights["aqi"]) + (heat * weights["heat"]) + (noise * weights["noise"]) - (greenery * weights["greenery"])
    # Return the computed health cost for this edge.
    return cost


def get_three_routes(G, src_lat, src_lng, dst_lat, dst_lng, profile_name):
    # Select the weight dictionary for the requested health profile.
    weights = PROFILES[profile_name]

    # Find the graph node nearest the source (note: X must be longitude).
    src_node = ox.nearest_nodes(G, X=src_lng, Y=src_lat)
    # Find the graph node nearest the destination (note: X must be longitude).
    dst_node = ox.nearest_nodes(G, X=dst_lng, Y=dst_lat)

    # Loop over every directed edge in the graph.
    for u, v, key, data in G.edges(keys=True, data=True):
        # Compute the health cost for this edge using the selected weights.
        cost = edge_health_cost(data, weights)
        # Attach the health cost to the edge so it can be used as a weight.
        G[u][v][key]["health_cost"] = cost

    # Collect every edge's travel time into one list.
    travel_times = [d.get("travel_time", 0.0) for _, _, _, d in G.edges(keys=True, data=True)]
    # Collect every edge's health cost into one list.
    health_costs = [d.get("health_cost", 0.0) for _, _, _, d in G.edges(keys=True, data=True)]
    # Find the smallest travel time across all edges.
    min_tt = min(travel_times)
    # Find the largest travel time across all edges.
    max_tt = max(travel_times)
    # Find the smallest health cost across all edges.
    min_hc = min(health_costs)
    # Find the largest health cost across all edges.
    max_hc = max(health_costs)

    # Loop over every edge again to attach the balanced composite weight.
    for u, v, key, data in G.edges(keys=True, data=True):
        # Read this edge's travel time.
        tt = data.get("travel_time", 0.0)
        # Read this edge's health cost.
        hc = data.get("health_cost", 0.0)
        # Normalise travel time to the 0-1 range (guard against zero spread).
        norm_tt = (tt - min_tt) / (max_tt - min_tt) if max_tt > min_tt else 0.0
        # Normalise health cost to the 0-1 range (guard against zero spread).
        norm_hc = (hc - min_hc) / (max_hc - min_hc) if max_hc > min_hc else 0.0
        # Combine the two normalised values with equal 0.5 weights.
        G[u][v][key]["balanced"] = 0.5 * norm_tt + 0.5 * norm_hc

    # Define a helper that computes one route and its summary statistics.
    def compute_route(weight):
        # Try to compute the shortest path using the given edge weight.
        try:
            # Ask networkx for the shortest path between the two nodes.
            path = nx.shortest_path(G, src_node, dst_node, weight=weight)
        # Catch the case where no path connects the two nodes.
        except (nx.NetworkXNoPath, nx.NodeNotFound):
            # Return None so the caller knows this route is unavailable.
            return None
        # Build the coordinate list from each node's latitude/longitude.
        coords = [[G.nodes[n]["y"], G.nodes[n]["x"]] for n in path]
        # Initialise the running totals for the four environmental factors.
        totals = {"aqi": 0.0, "heat": 0.0, "noise": 0.0, "greenery": 0.0}
        # Initialise the running total for route distance in metres.
        total_length = 0.0
        # Initialise the running total for route travel time in seconds.
        total_time = 0.0
        # Count how many edges the route actually traverses.
        edge_count = len(path) - 1
        # Loop over every consecutive node pair forming an edge.
        for i in range(edge_count):
            # Get the origin node id of this edge.
            u = path[i]
            # Get the destination node id of this edge.
            v = path[i + 1]
            # Use edge key 0 if it exists, otherwise take the first edge key.
            edge_data = G[u][v][0] if 0 in G[u][v] else next(iter(G[u][v].values()))
            # Add each environmental factor's value to its running total.
            for attr in totals:
                # Accumulate this edge's value into the matching total.
                totals[attr] += edge_data.get(attr, 0.0)
            # Add this edge's length in metres to the distance total.
            total_length += edge_data.get("length", 0.0)
            # Add this edge's travel time in seconds to the time total.
            total_time += edge_data.get("travel_time", 0.0)
        # Build the stats dict by averaging each total over the edge count.
        stats = {attr: (totals[attr] / edge_count if edge_count else 0.0) for attr in totals}
        # Return the coords, stats, distance, and travel time for the route.
        return {"coords": coords, "stats": stats, "distance_m": total_length, "time_s": total_time}

    # Compute the fastest route using raw travel time as the weight.
    fastest = compute_route("travel_time")
    # Compute the balanced route using the composite normalised weight.
    balanced = compute_route("balanced")
    # Compute the healthiest route using the raw health cost as the weight.
    healthiest = compute_route("health_cost")

    # Assemble and return all three routes in the requested dictionary.
    return {"fastest": fastest, "balanced": balanced, "healthiest": healthiest}
