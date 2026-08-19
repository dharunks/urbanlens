# Import fetch_aqi to get the current citywide AQI value for Chennai.
from app.services.api_fetcher import fetch_aqi

# Import fetch_temperature to get the current citywide temperature for Chennai.
from app.services.api_fetcher import fetch_temperature

# Import assign_greenery_scores to attach a greenery score (0-100) per edge.
from app.core.greenery_scorer import assign_greenery_scores

# Import assign_noise_scores to attach a noise score (dB) per edge.
from app.core.noise_scorer import assign_noise_scores


def prepare_graph(G):
    # Fetch the current Chennai AQI value as a single float.
    aqi_value = fetch_aqi()
    # Fetch the current Chennai temperature value as a single float.
    heat_value = fetch_temperature()
    # Attach a noise score to every edge in the graph (mutates G in place).
    G = assign_noise_scores(G)
    # Attach a greenery score to every edge in the graph (mutates G in place).
    G = assign_greenery_scores(G)
    # Loop over every edge in the graph with its key and attribute data.
    for u, v, key, _ in G.edges(keys=True, data=True):
        # Store the citywide AQI value on this edge (same for all edges).
        G[u][v][key]["aqi"] = aqi_value
        # Store the citywide temperature value on this edge (same for all).
        G[u][v][key]["heat"] = heat_value
    # Return the fully scored graph with all four environmental attributes.
    return G
