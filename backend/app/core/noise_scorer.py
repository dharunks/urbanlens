# Define the mapping from OSMnx edge highway type to estimated noise in dB.
HIGHWAY_NOISE = {
    # Motorways and their slip roads are the loudest at 85 dB.
    "motorway": 85,
    # Motorway links share the same high noise level of 85 dB.
    "motorway_link": 85,
    # Trunk roads are the next loudest category at 80 dB.
    "trunk": 80,
    # Trunk links match their trunk roads at 80 dB.
    "trunk_link": 80,
    # Primary roads are rated at 72 dB.
    "primary": 72,
    # Primary links match their primary roads at 72 dB.
    "primary_link": 72,
    # Secondary roads are rated at 65 dB.
    "secondary": 65,
    # Secondary links match their secondary roads at 65 dB.
    "secondary_link": 65,
    # Tertiary roads are rated at 60 dB.
    "tertiary": 60,
    # Tertiary links match their tertiary roads at 60 dB.
    "tertiary_link": 60,
    # Residential streets are relatively quiet at 55 dB.
    "residential": 55,
    # Living streets are quieter still at 45 dB.
    "living_street": 45,
    # Footways are very quiet at 35 dB.
    "footway": 35,
    # Paths are equally quiet at 35 dB.
    "path": 35,
    # Cycleways share the same quiet level of 35 dB.
    "cycleway": 35,
    # Park edges (near green areas) are rated at 40 dB.
    "park": 40,
}

# Define the default noise level for any unmatched road type.
DEFAULT_NOISE = 58


def assign_noise_scores(G):
    # Loop over every directed edge with its key and attribute dictionary.
    for u, v, key, data in G.edges(keys=True, data=True):
        # Read the highway attribute from the edge's data.
        highway = data.get("highway")
        # If the highway value is a list, OSM tagged multiple road types.
        if isinstance(highway, list):
            # Take the first item of the list as the road type.
            highway = highway[0]
        # Look up the noise level for this road type in the mapping table.
        noise = HIGHWAY_NOISE.get(highway)
        # If the road type is missing from the table, fall back to default.
        if noise is None:
            # Use the default noise level of 58 dB.
            noise = DEFAULT_NOISE
        # Store the computed noise level on the matching edge.
        G[u][v][key]["noise"] = noise

    # Return the graph with noise levels added to every edge.
    return G
