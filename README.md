# Mobile Price

Estimates a phone's launch price from its brand and specs with gradient boosting.

**Live site and dashboard: https://retrod18.github.io/mobile_price_prediction/**

[![Mobile Price website](docs/hero.jpg)](https://retrod18.github.io/mobile_price_prediction/)

## Run locally

```sh
git clone https://github.com/Retrod18/mobile_price_prediction.git
cd mobile_price_prediction
pip install -r requirements.txt
python train.py
streamlit run app.py
```

## Results

Tested with five-fold cross-validation that keeps every storage version of a phone on the same side of the split:

| Measure | Score |
| --- | --- |
| R² | **0.884** |
| Mean error | $96 |
| Median error | $65 |

Trained on 819 phones from 17 brands, launched from 2014 to 2025.

## Fixed

- **Prices were cut at the comma.** `PKR 224,999` was read as 224, so an iPhone 16 was labelled $160 instead of about $799. The first version scored an R² of 0.26 on that data.
- **The saved model had never been trained**, so the app could not predict anything.
- Brand and storage are now inputs, tablets are left out, and the price is the middle of the five launch prices, so one typing mistake in the data cannot distort it.

## Files

| File | What it does |
| --- | --- |
| `train.py` | Cleans the data, tests and trains the model, exports it for the website |
| `app.py` | Streamlit app |
| `docs/` | The live website: the same model running in the browser |
| `task2+3 (1).ipynb` | The original analysis. Its saved outputs come from before the fix |

The phone data is the public "Mobiles Dataset (2025)", copied from [SanjarDeveloper/capstone1](https://github.com/SanjarDeveloper/capstone1).
