"""Clean the phone data, train the price model and export it for the app and the website.

    python train.py

Reads Mobiles_Dataset.csv. Writes cleaned_mobile_data.csv, gb_model.pkl, metrics.json and docs/*.json.
"""
import json
import pickle
from pathlib import Path

import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import GroupKFold, cross_val_predict

HERE = Path(__file__).resolve().parent
TO_USD = {"Pakistan": 0.00355, "India": 0.0113, "China": 0.1398, "USA": 1.0, "Dubai": 0.2723}
SPECS = ["RAM", "Storage", "Screen Size", "Battery Capacity", "Back Camera", "Front Camera", "Mobile Weight", "Launched Year"]
LARGEST_PHONE = 8.1  # inches; the raw file also lists tablets


def number(column: pd.Series) -> pd.Series:
    """First number in each cell. Commas go first, or "PKR 224,999" would be read as 224."""
    text = column.astype(str).str.replace(",", "", regex=False)
    return pd.to_numeric(text.str.extract(r"(\d+\.?\d*)", expand=False), errors="coerce")


def storage_gb(model: pd.Series) -> pd.Series:
    found = model.str.extract(r"(\d+)\s*(GB|TB)", expand=True)
    return pd.to_numeric(found[0]) * found[1].map({"GB": 1, "TB": 1024})


def clean(raw: pd.DataFrame) -> pd.DataFrame:
    df = pd.DataFrame({"Company Name": raw["Company Name"].str.strip(), "Model Name": raw["Model Name"].str.strip()})
    for column in ["RAM", "Screen Size", "Battery Capacity", "Back Camera", "Front Camera", "Mobile Weight", "Launched Year"]:
        df[column] = number(raw[column])
    df["Storage"] = storage_gb(raw["Model Name"])
    df["Storage"] = df["Storage"].fillna(df["Storage"].median())
    # The middle of the five launch prices, so one mistyped price cannot distort a phone.
    prices = pd.DataFrame({c: number(raw[f"Launched Price ({c})"]) * rate for c, rate in TO_USD.items()})
    df["Price_USD"] = prices.median(axis=1).round(2)
    df = df[df["Screen Size"] <= LARGEST_PHONE].dropna().drop_duplicates().reset_index(drop=True)
    return df


def features(df: pd.DataFrame, brands: list[str]) -> pd.DataFrame:
    X = df[SPECS].astype(float).copy()
    for brand in brands:
        X[f"Brand_{brand}"] = (df["Company Name"] == brand).astype(float)
    return X


def main() -> None:
    df = clean(pd.read_csv(HERE / "Mobiles_Dataset.csv", encoding="latin1"))
    df.to_csv(HERE / "cleaned_mobile_data.csv", index=False)
    brands = sorted(df["Company Name"].unique())
    X, y = features(df, brands), df["Price_USD"]
    model = GradientBoostingRegressor(n_estimators=100, random_state=42)

    # Storage versions of one phone share every other spec, so keep them on the same side of a split.
    family = df["Company Name"] + " " + df["Model Name"].str.replace(r"\s*\d+\s*(GB|TB).*", "", regex=True)
    guess = cross_val_predict(model, X, y, groups=family, cv=GroupKFold(5))
    metrics = {
        "phones": len(df), "brands": len(brands), "families": int(family.nunique()),
        "r2": round(r2_score(y, guess), 3), "mean_abs_error": round(mean_absolute_error(y, guess), 1),
        "median_abs_error": round(float((y - guess).abs().median()), 1),
    }
    model.fit(X, y)
    with open(HERE / "gb_model.pkl", "wb") as f:
        pickle.dump({"model": model, "brands": brands, "specs": SPECS}, f)
    (HERE / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")

    docs = HERE / "docs"
    docs.mkdir(exist_ok=True)
    trees = [{"f": t.feature.tolist(), "t": t.threshold.tolist(), "l": t.children_left.tolist(), "r": t.children_right.tolist(),
              "v": t.value[:, 0, 0].tolist()} for t in (e.tree_ for e in model.estimators_[:, 0])]
    (docs / "model.json").write_text(json.dumps({
        "specs": SPECS, "brands": brands, "base": float(model.init_.constant_[0][0]), "rate": model.learning_rate, "trees": trees, "metrics": metrics}))
    (docs / "phones.json").write_text(json.dumps([[r["Company Name"], r["Model Name"], *(r[s] for s in SPECS), r["Price_USD"]] for r in df.to_dict("records")], ensure_ascii=False), encoding="utf-8")
    print(json.dumps(metrics))


if __name__ == "__main__":
    main()
