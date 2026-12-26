# Suggested products

Run the regular backend and user UI from the repository README. The gateway
forwards POST /recommendation/api/rank to port 6007. From the repository root run

    node apps/recommendation-service/smoke.cjs

The endpoint accepts JSON with items (up to 100) and history (up to 50).
Each entry carries id, category, subCategory, sale_price and totalSales.
It returns { "ids": [...] } and never writes history to the database.
The UI reranks the first 30 bestsellers, dropping unavailable and saved items.
If there are no usable interests or the ranker fails, it keeps sales order.
Test by adding headphones to a cart, then returning to the homepage.
Items saved before this update need to be in the candidate pool to supply metadata.

## Training

The exported weights are ready to use. To retrain in a Python 3.12 virtual environment run

    python -m pip install torch==2.8.0 --index-url https://download.pytorch.org/whl/cpu
    python apps/recommendation-service/train.py

Rebuild the service after regeneration. The linear model learns from simulated
relevance labels, using category and subcategory matches, price similarity and
log-normalized sales. Node computes the same logits and takes the highest score
across interests. No real customer events were used. Synthetic validation
cannot establish conversion lift. Evaluate on time-separated impressions and
purchases against the sales baseline before a production rollout.

## Optional demo listings

Preview without a database using

    node apps/recommendation-service/seed.cjs

To populate a disposable local MongoDB replica set, configure DATABASE_URL
to point at localhost or 127.0.0.1 with database name marketplace_demo.
Follow the root Prisma setup, create a test shop there, and export its ObjectId
as DEMO_SHOP_ID. With dependencies installed run from the repository root

    node apps/recommendation-service/seed.cjs --apply

The script creates missing demo slugs only. Existing products are left alone.
Listings use the storefront placeholder image. The seeded sales are simulated.

With the gateway and product service running on the seeded local database,
run `node apps/product-service/catalog.smoke.cjs` from the repository root.
The check expects all 18 demo listings on the first page of 100 products.
It checks product details, event filtering, pagination and anonymous access.

## Train on anonymized impressions

Run `python apps/recommendation-service/train.py --csv exposures.csv --output candidate.ts`.
Supply one row per exposure in chronological order. Use exactly this header.

```csv
category_match,subcategory_match,price_affinity,sales,converted
1,1,0.88,0.54,1
0,0,0.31,0.83,0
```

Use category and subcategory flags relative to a prior saved item. Use
(1 + lower price) / (1 + higher price) and log1p(product sales) /
log1p(maximum candidate sales or 1) at display time, before conversion.
Define conversion consistently, for example a purchase within 24 hours.
Include negative examples and exclude incomplete observation windows.
Do not supply user identifiers. The last 20% of rows form the validation set.
Compare the candidate with the existing baseline before replacing src/weights.ts
and rebuilding. The service never trains on customer activity automatically.
