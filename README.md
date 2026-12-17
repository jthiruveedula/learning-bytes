# Learning Bytes

**How data and AI platforms work inside.** An interactive course that goes from storage and query engines to backend, cloud security, machine learning, GenAI, and forward deployed engineering (FDE).

**[Start the course →](https://jthiruveedula.github.io/learning-bytes/)**

75 lessons across 12 tracks, plus an Iceberg 101 primer. Free, runs in the browser, nothing to install.

## How each lesson works

Most lessons open with a real failure, such as a double charge, a wrong answer from an AI assistant, or a report that changed overnight. Then they zoom in until you find the cause.

- **Story**: a concrete incident told in three beats: a normal day, what broke, the repair.
- **Simulator**: break the system yourself, then fix it.
- **Numbers**: the limits, defaults, and sizes that matter in practice.
- **Clouds**: how AWS, Google Cloud, and Azure each do it.
- **Lab**: a hands-on exercise you run on your own machine.
- **Interview and quiz**: questions to check you can explain it.

## Suggested path

Start with Storage, then branch out. Each track notes what to read first.

- **Data foundations**: Storage, then Engines, Query, and Operational databases
- **Pipelines**: Streaming, Orchestration, then Governance
- **AI**: Machine learning, then GenAI
- **Services**: Backend, then Cloud security
- **Capstone**: Forward deployed engineer, which pulls in Backend, Cloud, and GenAI

## Tracks

### 1. Storage and file formats
*Start here. No prerequisites.*

| Lesson | What you learn |
|---|---|
| [Iceberg 101: the open lakehouse](https://jthiruveedula.github.io/learning-bytes/iceberg-lakehouse-explainer-final.html) | Beginner primer: why a plain Parquet lake breaks and how table metadata fixes it |
| [Object storage: S3 vs GCS vs ADLS](https://jthiruveedula.github.io/learning-bytes/storage-01-object-storage.html) | Key indexes, why folders are fake, why rename is slow |
| [Parquet internals](https://jthiruveedula.github.io/learning-bytes/storage-02-parquet-internals.html) | Row groups, pages, footer statistics, bloom filters, encodings |
| [Iceberg deep dive](https://jthiruveedula.github.io/learning-bytes/storage-03-iceberg-deep-dive.html) | Deletes, concurrent commits, table maintenance |
| [Delta Lake transaction log](https://jthiruveedula.github.io/learning-bytes/storage-04-delta-lake-log.html) | Commit files, log replay, checkpoints, deletion vectors |
| [Table formats compared](https://jthiruveedula.github.io/learning-bytes/storage-05-table-formats-compared.html) | Iceberg, Delta, Hudi, and Paimon side by side |
| [Small files and compaction](https://jthiruveedula.github.io/learning-bytes/storage-06-small-files-compaction.html) | Target file sizes and how each format compacts |

### 2. Data processing engines
*After track 1.*

| Lesson | What you learn |
|---|---|
| [Spark internals](https://jthiruveedula.github.io/learning-bytes/engines-01-spark-internals.html) | Catalyst, whole-stage codegen, stages, AQE |
| [Spark shuffle, memory and spill](https://jthiruveedula.github.io/learning-bytes/engines-02-spark-shuffle-memory.html) | Shuffle files, executor memory regions, spill and OOM |
| [Beam and Dataflow](https://jthiruveedula.github.io/learning-bytes/engines-03-beam-dataflow.html) | Fused stages, watermarks, triggers, deduplication |
| [Flink state and checkpoints](https://jthiruveedula.github.io/learning-bytes/engines-04-flink-state.html) | Keyed state, barriers, unaligned checkpoints, restore |
| [Vectorized engines](https://jthiruveedula.github.io/learning-bytes/engines-05-vectorized-engines.html) | Photon, Velox, DataFusion: column batches, SIMD, Arrow |
| [Managed Spark compared](https://jthiruveedula.github.io/learning-bytes/engines-06-managed-spark.html) | EMR, Dataproc, Databricks, Fabric Spark |

### 3. Query engines and warehouses
*After track 1. Track 2 helps.*

| Lesson | What you learn |
|---|---|
| [BigQuery](https://jthiruveedula.github.io/learning-bytes/query-01-bigquery.html) | Dremel, Capacitor columns, pruning, slots |
| [Snowflake](https://jthiruveedula.github.io/learning-bytes/query-02-snowflake.html) | Micro-partition pruning, caches, Time Travel |
| [Redshift vs Fabric vs BigQuery](https://jthiruveedula.github.io/learning-bytes/query-03-warehouses-compared.html) | How three MPP warehouses run the same join |
| [Trino](https://jthiruveedula.github.io/learning-bytes/query-04-trino.html) | Federated queries across Iceberg and Postgres |
| [DuckDB](https://jthiruveedula.github.io/learning-bytes/query-05-duckdb.html) | In-process analytics: pipelines, morsels, vectors |

### 4. Streaming and CDC
*After tracks 1 and 2.*

| Lesson | What you learn |
|---|---|
| [Kafka log internals](https://jthiruveedula.github.io/learning-bytes/stream-01-kafka-log.html) | Segments, replication, high watermark, acks |
| [Pub/Sub vs Kinesis vs Event Hubs](https://jthiruveedula.github.io/learning-bytes/stream-02-pubsub-kinesis-eventhubs.html) | Partitioned logs versus per-message leases |
| [Watermarks, windows and triggers](https://jthiruveedula.github.io/learning-bytes/stream-03-watermarks.html) | Event time, late data, when a window closes |
| [Exactly-once end to end](https://jthiruveedula.github.io/learning-bytes/stream-04-exactly-once.html) | Idempotent producers, transactions, two-phase commit |
| [CDC: Debezium, Datastream, DMS](https://jthiruveedula.github.io/learning-bytes/stream-05-cdc.html) | From the database log to change events |

### 5. Operational databases
*After track 1.*

| Lesson | What you learn |
|---|---|
| [Spanner and TrueTime](https://jthiruveedula.github.io/learning-bytes/oltp-01-spanner.html) | Paxos groups, commit wait, cross-split transactions |
| [Bigtable and LSM trees](https://jthiruveedula.github.io/learning-bytes/oltp-02-bigtable.html) | Tablets, memtables, SSTables, compaction |
| [DynamoDB partitions](https://jthiruveedula.github.io/learning-bytes/oltp-03-dynamodb.html) | Partition keys, per-partition limits, hot keys |
| [Cosmos DB consistency](https://jthiruveedula.github.io/learning-bytes/oltp-04-cosmosdb.html) | Five consistency levels and what each costs |
| [AlloyDB vs Aurora](https://jthiruveedula.github.io/learning-bytes/oltp-05-alloydb-aurora.html) | Splitting Postgres compute from storage |

### 6. Ingestion and orchestration
*After tracks 2 and 3.*

| Lesson | What you learn |
|---|---|
| [Airflow scheduler internals](https://jthiruveedula.github.io/learning-bytes/orch-01-airflow.html) | Why a ready task waits next to idle workers |
| [ADF vs Glue vs Data Fusion](https://jthiruveedula.github.io/learning-bytes/orch-02-adf-glue-datafusion.html) | What runs under each managed ingestion service |
| [dbt internals](https://jthiruveedula.github.io/learning-bytes/orch-03-dbt.html) | Manifest, graph execution, incremental strategies |
| [Data modelling](https://jthiruveedula.github.io/learning-bytes/orch-04-data-modelling.html) | Grain, facts, dimensions, keeping history |

### 7. Governance and quality
*After tracks 3 and 6.*

| Lesson | What you learn |
|---|---|
| [Data catalogs compared](https://jthiruveedula.github.io/learning-bytes/gov-01-catalogs.html) | Unity Catalog, Dataplex, Lake Formation, Purview |
| [Lineage with OpenLineage](https://jthiruveedula.github.io/learning-bytes/gov-02-lineage.html) | Run events, dataset identity, column lineage |
| [Data quality and contracts](https://jthiruveedula.github.io/learning-bytes/gov-03-quality-contracts.html) | Contracts, write-audit-publish, expectations |

### 8. Backend engineering
*Basic Python.*

| Lesson | What you learn |
|---|---|
| [HTTP APIs with FastAPI](https://jthiruveedula.github.io/learning-bytes/be-01-http-api.html) | Timeouts, retries, idempotency keys |
| [Concurrency](https://jthiruveedula.github.io/learning-bytes/be-02-concurrency.html) | Async, threads, pools, and the call that blocks everyone |
| [Transactions, indexes and caching](https://jthiruveedula.github.io/learning-bytes/be-03-data-access.html) | Lost updates, row locks, stale caches |
| [Background jobs and live streaming](https://jthiruveedula.github.io/learning-bytes/be-04-queues-streaming.html) | Queues, duplicate delivery, live updates |
| [App sign-in and permissions](https://jthiruveedula.github.io/learning-bytes/be-05-app-auth.html) | Tokens, permissions, checking who owns what |
| [Ship a service](https://jthiruveedula.github.io/learning-bytes/be-06-ship-service.html) | Containers, probes, graceful shutdown, rollback |
| [Testing a service](https://jthiruveedula.github.io/learning-bytes/be-07-testing.html) | What unit, integration, and real-database tests prove |

### 9. Cloud security and networking
*After track 8, or experience running a service.*

| Lesson | What you learn |
|---|---|
| [IAM: who can do what](https://jthiruveedula.github.io/learning-bytes/cloud-01-iam.html) | How three clouds decide access |
| [Workload identity, secrets and keys](https://jthiruveedula.github.io/learning-bytes/cloud-02-workload-identity.html) | Replacing long-lived keys with short-lived credentials |
| [Cloud networking](https://jthiruveedula.github.io/learning-bytes/cloud-03-networking.html) | DNS, load balancers, firewalls, routes, NAT |
| [Private access and perimeters](https://jthiruveedula.github.io/learning-bytes/cloud-04-private-access.html) | Private endpoints and data exfiltration controls |
| [Threat models, audit and secure delivery](https://jthiruveedula.github.io/learning-bytes/cloud-05-secure-delivery.html) | Supply chain, signed builds, audit trails |
| [Infrastructure as code](https://jthiruveedula.github.io/learning-bytes/cloud-06-infrastructure-as-code.html) | Plan, apply, state, locks, drift |

### 10. Machine learning
*After track 3.*

| Lesson | What you learn |
|---|---|
| [How a model learns](https://jthiruveedula.github.io/learning-bytes/ml-01-how-models-learn.html) | Gradient descent, learning rate, overfitting |
| [Gradient boosted trees](https://jthiruveedula.github.io/learning-bytes/ml-02-boosted-trees.html) | Residuals, split gain, regularization, early stopping |
| [Feature stores and point-in-time joins](https://jthiruveedula.github.io/learning-bytes/ml-03-feature-stores.html) | Leakage, as-of joins, online and offline stores |
| [MLOps: registry, rollout, drift](https://jthiruveedula.github.io/learning-bytes/ml-04-mlops-drift.html) | Versioning, canary rollout, drift detection |
| [Neural networks and embeddings](https://jthiruveedula.github.io/learning-bytes/ml-05-neural-networks-embeddings.html) | Layers and why embeddings match meaning, not words |

### 11. GenAI
*After lesson 10.1. Tracks 3 and 8 help.*

| Lesson | What you learn |
|---|---|
| [Embeddings and vector indexes](https://jthiruveedula.github.io/learning-bytes/genai-01-vector-indexes.html) | HNSW, IVF, quantization, filtered search |
| [RAG end to end](https://jthiruveedula.github.io/learning-bytes/genai-02-rag.html) | Why retrieval returns the wrong passage, and the fix |
| [LLM serving](https://jthiruveedula.github.io/learning-bytes/genai-03-llm-serving.html) | KV cache, PagedAttention, continuous batching |
| [Agents and tool calling](https://jthiruveedula.github.io/learning-bytes/genai-04-agents.html) | The tool loop, prompt injection, context budgets |
| [Vertex AI vs Bedrock vs Azure AI Foundry](https://jthiruveedula.github.io/learning-bytes/genai-05-platforms.html) | Quotas, capacity, and routing on managed platforms |
| [Inside the transformer](https://jthiruveedula.github.io/learning-bytes/genai-06-transformer.html) | Tokens, attention, sampling, with real arithmetic |
| [Fine-tuning: LoRA, QLoRA, DPO](https://jthiruveedula.github.io/learning-bytes/genai-07-fine-tuning.html) | Adapters, loss masking, preference training |
| [LLM evals and tracing](https://jthiruveedula.github.io/learning-bytes/genai-08-llm-evals.html) | Golden sets, judges, release gates |
| [Text-to-SQL and semantic layers](https://jthiruveedula.github.io/learning-bytes/genai-09-text-to-sql.html) | Why SQL that runs can still be wrong |
| [Prompts and context](https://jthiruveedula.github.io/learning-bytes/genai-10-prompts-context.html) | Rules, examples, and documents in the context window |
| [Document ingestion](https://jthiruveedula.github.io/learning-bytes/genai-11-document-ingestion.html) | Turning PDFs and tables into text you can trust |

### 12. Forward deployed engineer
*After tracks 8, 9 and 11. Everything comes together here.*

One running case follows a lift company's AI assistant from first customer request to production.

| Lesson | What you learn |
|---|---|
| [Discovery](https://jthiruveedula.github.io/learning-bytes/fde-01-discovery.html) | From a vague ask to a scoped use case |
| [Run the engagement](https://jthiruveedula.github.io/learning-bytes/fde-12-run-the-engagement.html) | Plan, ranged estimates, RAID log, weekly cadence, change control |
| [The agent app, end to end](https://jthiruveedula.github.io/learning-bytes/fde-02-agent-app.html) | Streaming, the loop, typed tools, approvals |
| [The front end of the agent app](https://jthiruveedula.github.io/learning-bytes/fde-11-front-end.html) | Streaming UI, screen states, a Pay button that cannot charge twice |
| [Connect the customer's data](https://jthiruveedula.github.io/learning-bytes/fde-03-connect-data.html) | Reading company data without leaking permissions |
| [Secure the agent](https://jthiruveedula.github.io/learning-bytes/fde-04-secure-agents.html) | Which guards stop prompt injection and which don't |
| [Pass the review](https://jthiruveedula.github.io/learning-bytes/fde-09-pass-the-review.html) | Privacy reviews and deleting every copy |
| [Evaluate and optimize](https://jthiruveedula.github.io/learning-bytes/fde-05-evaluate-optimize.html) | Trustworthy scores, one change at a time |
| [Ship and operate](https://jthiruveedula.github.io/learning-bytes/fde-06-ship-operate.html) | Timeouts, retry storms, running it in production |
| [Write back to the system of record](https://jthiruveedula.github.io/learning-bytes/fde-10-system-of-record.html) | Safe writes to the ERP: rate limits, retries, reconciliation |
| [Land it](https://jthiruveedula.github.io/learning-bytes/fde-07-land-it.html) | Demo, fair pilot, readout, handover |
| [Capstone](https://jthiruveedula.github.io/learning-bytes/fde-08-capstone.html) | Build and run the whole app |
