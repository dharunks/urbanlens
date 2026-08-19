# Import OSMnx for downloading green-area features and projecting data.
import osmnx as ox

# Import Point so we can build geometry points for edge midpoints.
from shapely.geometry import Point

# Import STRtree for fast nearest-neighbour distance lookups.
from shapely.strtree import STRtree

# Define the OSM tag filters used to identify green areas in the city.
GREEN_TAGS = {
    "leisure": ["park", "garden", "nature_reserve"],
    "landuse": ["forest", "grass", "recreation_ground"],
    "natural": ["wood", "scrub", "grassland"],
}


def assign_greenery_scores(G):
    # Try to download green-area features for Chennai from OpenStreetMap.
    try:
        # Fetch every feature that matches the green-area tag filters.
        green_gdf = ox.features_from_place("Chennai, India", tags=GREEN_TAGS)
    # If the place query fails or returns no data, record that we have none.
    except Exception:
        # Set the green-area frame to None so we handle it as an empty result.
        green_gdf = None

    # Project the graph to UTM so node coordinates are in metres, not degrees.
    G_proj = ox.project_graph(G)
    # If we have green-area data, project it to the same CRS as the graph.
    if green_gdf is not None and not green_gdf.empty:
        # Project the green-area GeoDataFrame to UTM metres.
        green_gdf_proj = ox.projection.project_gdf(green_gdf)
        # Keep only polygonal geometries (ignore any points or lines).
        green_geoms = [g for g in green_gdf_proj.geometry if g.geom_type in ("Polygon", "MultiPolygon")]
    # If no green areas were found at all, use an empty geometry list.
    else:
        # Use an empty list so the spatial index has nothing to query.
        green_geoms = []

    # If there are no green areas, every edge gets the default low score.
    if not green_geoms:
        # Loop over every edge in the original graph.
        for u, v, key, _ in G.edges(keys=True, data=True):
            # Assign the default low greenery score of 20.
            G[u][v][key]["greenery"] = 20
        # Return the graph with the default scores applied.
        return G

    # Build a spatial index over the green geometries for fast queries.
    tree = STRtree(green_geoms)

    # Loop over every directed edge in the projected graph.
    for u, v, key, _ in G_proj.edges(keys=True, data=True):
        # Read the projected x (easting) coordinate of the origin node.
        ux = G_proj.nodes[u]["x"]
        # Read the projected y (northing) coordinate of the origin node.
        uy = G_proj.nodes[u]["y"]
        # Read the projected x (easting) coordinate of the destination node.
        vx = G_proj.nodes[v]["x"]
        # Read the projected y (northing) coordinate of the destination node.
        vy = G_proj.nodes[v]["y"]
        # Build the midpoint between the two endpoints as a Point geometry.
        midpoint = Point((ux + vx) / 2.0, (uy + vy) / 2.0)
        # Find the index of the nearest green geometry to the midpoint.
        nearest_idx = tree.nearest(midpoint)
        # Measure the straight-line distance in metres to that green area.
        distance = midpoint.distance(green_geoms[nearest_idx])
        # If a green area lies within 100 metres, score the edge 80.
        if distance <= 100:
            score = 80
        # Else, if a green area lies within 300 metres, score the edge 50.
        elif distance <= 300:
            score = 50
        # Otherwise, score the edge with the low default of 20.
        else:
            score = 20
        # Store the greenery score on the matching edge of the original graph.
        G[u][v][key]["greenery"] = score

    # Return the original graph with all greenery scores attached.
    return G
