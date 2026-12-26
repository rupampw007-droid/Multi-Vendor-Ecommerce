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
