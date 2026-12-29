import pickle
from pathlib import Path

import pandas as pd
import streamlit as st

from train import features

HERE = Path(__file__).resolve().parent
RATES = {"India": ("₹", 83.5), "Pakistan": ("Rs ", 280), "China": ("¥", 7.25), "Dubai": ("AED ", 3.67)}

st.set_page_config(page_title="Mobile Price", page_icon="📱", layout="centered")


@st.cache_resource
def load():
    with open(HERE / "gb_model.pkl", "rb") as f:
        return pickle.load(f)


saved = load()
st.title("Mobile Price")
st.write("Pick a brand and set the specs to estimate a phone's launch price.")

left, right = st.columns(2)
with left:
    brand = st.selectbox("Brand", saved["brands"], index=saved["brands"].index("Samsung"))
    ram = st.select_slider("RAM (GB)", [1, 2, 3, 4, 6, 8, 12, 16], value=8)
    storage = st.select_slider("Storage (GB)", [32, 64, 128, 256, 512, 1024], value=256)
    screen = st.slider("Screen size (inches)", 5.0, 8.0, 6.5, 0.1)
with right:
    battery = st.slider("Battery (mAh)", 2000, 7000, 5000, 100)
    back = st.slider("Back camera (MP)", 8, 200, 50)
    front = st.slider("Front camera (MP)", 5, 60, 16)
    weight = st.slider("Weight (g)", 135, 300, 190)
year = st.slider("Launch year", 2016, 2025, 2024)

phone = pd.DataFrame([{
    "Company Name": brand, "RAM": ram, "Storage": storage, "Screen Size": screen, "Battery Capacity": battery,
    "Back Camera": back, "Front Camera": front, "Mobile Weight": weight, "Launched Year": year,
}])
price = float(saved["model"].predict(features(phone, saved["brands"]))[0])

st.metric("Estimated launch price", f"${price:,.0f}")
for column, (country, (sign, rate)) in zip(st.columns(4), RATES.items()):
    column.metric(country, f"{sign}{price * rate:,.0f}")
st.caption("An estimate from past launch prices, using fixed exchange rates and no local tax.")
