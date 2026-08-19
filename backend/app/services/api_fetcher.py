# Import the requests library to make HTTP calls.
import requests

# Import os to read the API key from the environment instead of hardcoding it.
import os

# Import load_dotenv to read variables from the .env file.
from dotenv import load_dotenv

# Load environment variables from the .env file in the working directory.
load_dotenv()

# Read the OpenAQ API key from the OPENAQ_API_KEY environment variable.
OPENAQ_API_KEY = os.environ.get("OPENAQ_API_KEY", "")

# Set the default AQI used whenever the live API call fails or has no data.
DEFAULT_AQI = 85.0

# Set the default temperature used whenever the live API call fails.
DEFAULT_TEMP = 34.0

# Base URL for the OpenAQ v3 locations endpoint.
OPENAQ_URL = "https://api.openaq.org/v3/locations"

# Full URL for the Open-Meteo forecast for Chennai, returning current temp.
WEATHER_URL = "https://api.open-meteo.com/v1/forecast?latitude=13.0827&longitude=80.2707&current=temperature_2m"


def fetch_aqi():
    # Try to fetch live AQI readings from the OpenAQ API.
    try:
        # Send a GET request with the city filter and the API key header.
        response = requests.get(
            OPENAQ_URL,
            params={"city": "Chennai", "limit": 10},
            headers={"X-API-Key": OPENAQ_API_KEY},
            timeout=15,
        )
        # Raise an exception if the request returned an HTTP error status.
        response.raise_for_status()
        # Parse the JSON response body into a Python dictionary.
        data = response.json()
        # Initialise a list to collect all pm25 values found in the response.
        pm25_values = []
        # Loop through every location returned by the API.
        for location in data.get("results", []):
            # Read the numeric id of this location for the measurements call.
            location_id = location.get("id")
            # Skip this location if it has no usable id.
            if not location_id:
                continue
            # Find the numeric id of the pm25 parameter from this location.
            parameter_id = None
            # Loop through the sensors listed for this location.
            for sensor in location.get("sensors", []):
                # Check whether this sensor measures the pm25 parameter.
                if (sensor.get("parameter") or {}).get("name") == "pm25":
                    # Record the pm25 parameter id for the query.
                    parameter_id = sensor["parameter"]["id"]
                    # Stop searching once the pm25 sensor is found.
                    break
            # Skip this location if it does not monitor pm25.
            if parameter_id is None:
                continue
            # Request the latest pm25 measurements for this location.
            meas = requests.get(
                f"{OPENAQ_URL}/{location_id}/measurements",
                params={"parameter_id": parameter_id, "limit": 100},
                headers={"X-API-Key": OPENAQ_API_KEY},
                timeout=15,
            )
            # Skip this location if its measurements request failed.
            if not meas.ok:
                continue
            # Loop through each measurement returned by the API.
            for measurement in meas.json().get("results", []):
                # Try to read the value of this measurement as a float.
                try:
                    # Append the pm25 value as a float to our list.
                    pm25_values.append(float(measurement["value"]))
                # Ignore any measurement that has no usable value.
                except (KeyError, TypeError, ValueError):
                    continue
        # If at least one pm25 value was collected, compute the average.
        if pm25_values:
            # Average all pm25 values to get the citywide AQI estimate.
            chennai_aqi = sum(pm25_values) / len(pm25_values)
        # Otherwise the API returned no usable pm25 data.
        else:
            # Fall back to the default AQI value of 85.
            chennai_aqi = DEFAULT_AQI
    # Catch any network, HTTP, or parsing error from the request.
    except Exception:
        # Fall back to the default AQI value of 85 on failure.
        chennai_aqi = DEFAULT_AQI
    # Return the final AQI value as a single float.
    return chennai_aqi


def fetch_temperature():
    # Try to fetch the current temperature from the Open-Meteo API.
    try:
        # Send a GET request to the Open-Meteo forecast endpoint.
        response = requests.get(WEATHER_URL, timeout=15)
        # Raise an exception if the request returned an HTTP error status.
        response.raise_for_status()
        # Parse the JSON response body into a Python dictionary.
        data = response.json()
        # Read the current temperature in Celsius from the response.
        chennai_temp = float(data["current"]["temperature_2m"])
    # Catch any network, HTTP, or parsing error from the request.
    except Exception:
        # Fall back to the default temperature of 34.0 on failure.
        chennai_temp = DEFAULT_TEMP
    # Return the final temperature value as a single float.
    return chennai_temp
