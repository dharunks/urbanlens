# Import FastAPI and the HTTP exception helper.
from fastapi import FastAPI, HTTPException

# Import the CORS middleware so the React frontend can call this API.
from fastapi.middleware.cors import CORSMiddleware

# Import BaseModel to validate the incoming route request body.
from pydantic import BaseModel

# Import asynccontextmanager to define FastAPI's lifespan lifecycle.
from contextlib import asynccontextmanager

# Import load_graph to fetch the Chennai road network at startup.
from app.core.graph_loader import load_graph

# Import prepare_graph to attach environmental scores to every edge.
from app.core.edge_scorer import prepare_graph

# Import get_three_routes to compute the three route alternatives.
from app.core.router import get_three_routes

# Declare a module-level global that will hold the scored graph.
G = None


# Define the Pydantic model that describes the /route request body.
class RouteRequest(BaseModel):
    # Latitude of the route origin.
    src_lat: float
    # Longitude of the route origin.
    src_lng: float
    # Latitude of the route destination.
    dst_lat: float
    # Longitude of the route destination.
    dst_lng: float
    # Name of the health profile used for scoring (e.g. "Asthma").
    profile: str


# Define the lifespan that runs once at startup and once at shutdown.
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Declare that this function writes to the module-level global G.
    global G
    # Print a message so the logs show graph loading has begun.
    print("Loading Chennai graph...")
    # Load the cached (or freshly downloaded) Chennai walking graph.
    G = load_graph()
    # Print a message so the logs show scoring has begun.
    print("Scoring graph edges...")
    # Attach aqi, heat, noise, and greenery scores to every edge.
    G = prepare_graph(G)
    # Print a message so the logs show the server is ready.
    print("UrbanLens AI is ready.")
    # Yield control back to FastAPI so the app starts serving requests.
    yield


# Create the FastAPI application using the startup/shutdown lifespan.
app = FastAPI(lifespan=lifespan)

# Add the CORS middleware to the application.
app.add_middleware(
    CORSMiddleware,
    # Allow every origin so the React dev server can connect.
    allow_origins=["*"],
    # Allow all HTTP methods (GET, POST, OPTIONS, etc.).
    allow_methods=["*"],
    # Allow all request headers.
    allow_headers=["*"],
)


# Define the health-check endpoint that reports server status.
@app.get("/health")
def health():
    # Return a simple JSON status message for uptime checks.
    return {"status": "running", "message": "UrbanLens AI is ready"}


# Define the route-planning endpoint that returns the three routes.
@app.post("/route")
def route(request: RouteRequest):
    # Read the module-level scored graph into a local variable.
    graph = G
    # Compute the three routes using the requested health profile.
    result = get_three_routes(
        graph,
        request.src_lat,
        request.src_lng,
        request.dst_lat,
        request.dst_lng,
        request.profile,
    )
    # If every route alternative is None, no path connects the two points.
    if result["fastest"] is None and result["balanced"] is None and result["healthiest"] is None:
        # Raise an HTTP 404 error with a clear user-facing message.
        raise HTTPException(status_code=404, detail="No route found between the given coordinates")
    # Otherwise return the three computed routes as JSON.
    return result
