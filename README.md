# Learning Bytes

How data and AI platforms work inside: an end-to-end path from data engineering to forward deployed engineering (FDE).

Live site: https://jthiruveedula.github.io/learning-bytes/

## Layout

```
index.html              home page and track map
assets/ask-course.js    course search index used by the "ask" panel
tracks/
  01-storage/           object storage, Parquet, Iceberg, Delta, compaction
  02-engines/           Spark, Beam/Dataflow, Flink, vectorized engines
  03-query/             BigQuery, Snowflake, Trino, DuckDB
  04-streaming/         Kafka, Pub/Sub/Kinesis/Event Hubs, watermarks, CDC
  05-oltp/              Spanner, Bigtable, DynamoDB, Cosmos DB, AlloyDB/Aurora
  06-orchestration/     Airflow, ADF/Glue/Data Fusion, dbt, modelling
  07-governance/        catalogs, lineage, quality contracts
  08-backend/           HTTP APIs, concurrency, queues, auth, testing
  09-cloud/             IAM, networking, private access, IaC
  10-ml/                model training, boosted trees, feature stores, MLOps
  11-genai/             vector indexes, RAG, serving, agents, evals
  12-fde/               discovery through capstone
scripts/build.sh        flattens everything into the published site
scripts/check_links.py  fails the build on any missing page link
```

Pages link to each other by bare filename, so the published site is flat. The folders exist only in the repo; `scripts/build.sh` copies every file into one directory and checks links before GitHub Actions deploys it.

## Adding or updating a lesson

1. Put the HTML file in its track folder (filenames must stay unique across folders).
2. If the course index changed, replace `assets/ask-course.js`.
3. Check locally: `./scripts/build.sh /tmp/lb-site` and open `/tmp/lb-site/index.html`.
4. Push to `main`; the workflow builds, checks links, and deploys.
