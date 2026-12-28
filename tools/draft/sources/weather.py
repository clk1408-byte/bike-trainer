"""The usual sky, rain, snow and warmth of the month, from the last five years at Open-Meteo. No wind: the rides have no weather wind."""
import datetime, urllib.parse
import numpy as np
NAME, CREDIT = "weather", "Weather history: Open-Meteo.com, CC BY 4.0"

def fetch(ctx):
    y = datetime.date.today().year; lat, lon = ctx.frame.ll(*ctx.route.C[0]); days = {k: [] for k in ("cloud_cover_mean", "precipitation_sum", "snowfall_sum", "temperature_2m_max", "temperature_2m_min")}
    for a in range(y - 5, y):
        u = "https://archive-api.open-meteo.com/v1/archive?" + urllib.parse.urlencode({"latitude": lat, "longitude": lon, "start_date": "%d-%02d-01" % (a, ctx.month), "end_date": "%d-%02d-28" % (a, ctx.month), "daily": ",".join(days), "timezone": "auto"})
        r = ctx.web.json(u)["daily"]
        for k in days: days[k] += [v for v in r[k] if v is not None]
    cloud = np.array(days["cloud_cover_mean"]); rain = np.array(days["precipitation_sum"])
    d = ctx.data[NAME] = {"cloud_percent": round(float(cloud.mean())), "clear_days_percent": round(float((cloud < 30).mean()) * 100), "wet_days_percent": round(float((rain >= 1).mean()) * 100), "snow_days_percent": round(float((np.array(days["snowfall_sum"]) > 0).mean()) * 100), "high_c": round(float(np.mean(days["temperature_2m_max"]))), "low_c": round(float(np.mean(days["temperature_2m_min"])))}
    return "cloud %(cloud_percent)d%%, wet days %(wet_days_percent)d%%, %(low_c)d to %(high_c)d C" % d
