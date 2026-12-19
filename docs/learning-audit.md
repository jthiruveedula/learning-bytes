# Learning audit

Audit of all 75 lessons in this repo. The Iceberg 101 primer is scored separately at the end. It covers how well each lesson teaches through visuals, stories and active learning.

Date: 2026-12-18. The scorecard reads the rendered pages: each lesson was loaded in headless Chrome and its DOM was measured, so text produced by JavaScript counts.

## How the scores work

Each lens is scored 1 (weak) to 5 (strong). The total is out of 30.

| Lens | Source | 5 means | 1 means |
|---|---|---|---|
| **D** Text density | measured | ≤3,500 words in the lesson and ≤400 words of prose between two visuals | >8,000 words, or >1,200 words of prose with no visual |
| **V** Visual coverage | measured | ≤600 words per large diagram, and fewer than 3 long sections (≥200 words) with no visual and no control | >1,800 words per diagram |
| **S** Story quality | reviewed | one continuous incident: company type, scale, numbers, a normal day, what broke, the repair | mechanism exposition with no scenario |
| **G** Real-world grounding | reviewed | named public incidents or postmortems, sourced numbers | no real systems or numbers |
| **A** Active learning | reviewed | predict-before-reveal prompts and decision-style quiz questions | recall-only quiz, nothing to predict |
| **M** Mobile and accessibility | measured | SVG text ≥11 px at 375 px wide, diagrams labelled, reduced motion respected | SVG text <5 px |

Notes on method:

- *Large diagram* means an SVG with a `viewBox` at least 120 units wide that is not `aria-hidden`.
- Mobile text size is estimated from the smallest SVG `font-size` attribute and the width the diagram renders at. Beat and sim stages keep `min-width:760px` and scroll sideways; other figures render at 343 px. Lessons that size SVG text only through CSS get a neutral 3 on that part.
- **S, G and A** were scored by reviewers reading extracts from every lesson: hero, pieces, beats, simulator, numbers, incidents and the quiz questions. They are judgements, not measurements, and each one carries a line reference.
- All 75 lessons respect `prefers-reduced-motion` and label their large diagrams. The mobile score is mostly about text size.

## Findings

1. **There are two generations of lessons.** Storage, Engines, Query, Streaming, Operational databases, orch-02/03, Governance, ml-01–04 and genai-01/03–09 run 5,000–10,000 words each. The newer lessons run about 3,000 words: Backend, Cloud, FDE, orch-01/04, ml-05 and genai-02/10/11. They score 24–30 here, against 11–21 for the older ones.
2. **The text is in the back half.** The older lessons have good animated beats. Their longest runs of prose with no visual, 800–2,000 words, sit in *options*, *clouds* and *interview*, after the learner has seen the diagrams.
3. **The stories come too late.** Older lessons open with a definition and keep their best incident in section 9, *Incidents*. That incident is usually a composite drawn from docs and issue trackers, and is labelled as one. Moving it to the hero and threading it through the beats is the cheapest big win.
4. **SVG text is unreadable on phones.** Older lessons draw 7–8-unit text in a 1,200-unit `viewBox` that is forced to 760 px, which gives about 4–6 px. The newer lessons are at about 9–12 px.
5. **Few predict prompts.** 20 lessons have no *predict/guess* prompt before a reveal. Quizzes in Storage and Engines lean on recall of defaults.

## Scorecard

Columns: **Prose run** = the longest stretch of prose with no visual between two diagrams, with the section it is in. **Diagrams** = large SVGs. The letters are the lenses defined above.

| Lesson | Words | Prose run (section) | Diagrams | D | V | S | G | A | M | Total |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [storage-01-object-storage](../tracks/01-storage/storage-01-object-storage.html) | 5,865 | 860 (options) | 5 | 3 | 3 | 4 | 3 | 2 | 2 | **17** |
| [storage-02-parquet-internals](../tracks/01-storage/storage-02-parquet-internals.html) | 5,840 | 1,189 (options) | 4 | 2 | 2 | 3 | 3 | 3 | 1 | **14** |
| [storage-03-iceberg-deep-dive](../tracks/01-storage/storage-03-iceberg-deep-dive.html) | 6,839 | 823 (options) | 4 | 2 | 1 | 3 | 3 | 3 | 3 | **15** |
| [storage-04-delta-lake-log](../tracks/01-storage/storage-04-delta-lake-log.html) | 5,140 | 1,090 (options) | 4 | 2 | 3 | 4 | 3 | 3 | 2 | **17** |
| [storage-05-table-formats-compared](../tracks/01-storage/storage-05-table-formats-compared.html) | 6,304 | 1,994 (interview) | 4 | 2 | 1 | 3 | 3 | 2 | 2 | **13** |
| [storage-06-small-files-compaction](../tracks/01-storage/storage-06-small-files-compaction.html) | 6,135 | 963 (options) | 4 | 2 | 1 | 4 | 3 | 3 | 3 | **16** |
| [engines-01-spark-internals](../tracks/02-engines/engines-01-spark-internals.html) | 7,205 | 870 (interview) | 5 | 2 | 1 | 1 | 3 | 3 | 1 | **11** |
| [engines-02-spark-shuffle-memory](../tracks/02-engines/engines-02-spark-shuffle-memory.html) | 7,434 | 875 (options) | 4 | 2 | 1 | 2 | 3 | 3 | 2 | **13** |
| [engines-03-beam-dataflow](../tracks/02-engines/engines-03-beam-dataflow.html) | 6,778 | 819 (interview) | 5 | 2 | 1 | 2 | 4 | 3 | 1 | **13** |
| [engines-04-flink-state](../tracks/02-engines/engines-04-flink-state.html) | 6,634 | 931 (interview) | 4 | 2 | 1 | 2 | 3 | 3 | 1 | **12** |
| [engines-05-vectorized-engines](../tracks/02-engines/engines-05-vectorized-engines.html) | 6,694 | 911 (interview) | 5 | 2 | 2 | 2 | 3 | 3 | 2 | **14** |
| [engines-06-managed-spark](../tracks/02-engines/engines-06-managed-spark.html) | 8,139 | 1,047 (options) | 4 | 1 | 1 | 2 | 3 | 3 | 1 | **11** |
| [query-01-bigquery](../tracks/03-query/query-01-bigquery.html) | 7,554 | 899 (interview) | 6 | 2 | 2 | 3 | 4 | 4 | 2 | **17** |
| [query-02-snowflake](../tracks/03-query/query-02-snowflake.html) | 7,606 | 910 (options) | 5 | 2 | 1 | 3 | 3 | 3 | 2 | **14** |
| [query-03-warehouses-compared](../tracks/03-query/query-03-warehouses-compared.html) | 8,583 | 1,675 (options) | 5 | 1 | 1 | 3 | 3 | 4 | 2 | **14** |
| [query-04-trino](../tracks/03-query/query-04-trino.html) | 7,757 | 990 (interview) | 5 | 2 | 1 | 3 | 3 | 3 | 2 | **14** |
| [query-05-duckdb](../tracks/03-query/query-05-duckdb.html) | 8,520 | 1,097 (clouds) | 4 | 1 | 1 | 3 | 4 | 4 | 2 | **15** |
| [stream-01-kafka-log](../tracks/04-streaming/stream-01-kafka-log.html) | 9,680 | 1,388 (interview) | 4 | 1 | 1 | 3 | 3 | 2 | 2 | **12** |
| [stream-02-pubsub-kinesis-eventhubs](../tracks/04-streaming/stream-02-pubsub-kinesis-eventhubs.html) | 9,295 | 1,356 (options) | 5 | 1 | 1 | 3 | 3 | 3 | 2 | **13** |
| [stream-03-watermarks](../tracks/04-streaming/stream-03-watermarks.html) | 9,854 | 1,072 (options) | 5 | 1 | 1 | 3 | 3 | 4 | 3 | **15** |
| [stream-04-exactly-once](../tracks/04-streaming/stream-04-exactly-once.html) | 8,106 | 999 (interview) | 7 | 1 | 2 | 3 | 4 | 3 | 3 | **16** |
| [stream-05-cdc](../tracks/04-streaming/stream-05-cdc.html) | 9,538 | 1,290 (interview) | 6 | 1 | 1 | 4 | 4 | 3 | 2 | **15** |
| [oltp-01-spanner](../tracks/05-oltp/oltp-01-spanner.html) | 7,922 | 989 (options) | 5 | 2 | 2 | 2 | 4 | 3 | 3 | **16** |
| [oltp-02-bigtable](../tracks/05-oltp/oltp-02-bigtable.html) | 7,551 | 727 (interview) | 7 | 2 | 3 | 3 | 4 | 3 | 2 | **17** |
| [oltp-03-dynamodb](../tracks/05-oltp/oltp-03-dynamodb.html) | 8,210 | 951 (options) | 8 | 1 | 2 | 4 | 5 | 4 | 3 | **19** |
| [oltp-04-cosmosdb](../tracks/05-oltp/oltp-04-cosmosdb.html) | 7,884 | 1,101 (options) | 5 | 2 | 1 | 3 | 4 | 4 | 3 | **17** |
| [oltp-05-alloydb-aurora](../tracks/05-oltp/oltp-05-alloydb-aurora.html) | 7,164 | 937 (clouds) | 7 | 2 | 2 | 2 | 4 | 3 | 3 | **16** |
| [orch-01-airflow](../tracks/06-orchestration/orch-01-airflow.html) | 3,242 | 312 (deeper) | 5 | 5 | 3 | 5 | 3 | 4 | 4 | **24** |
| [orch-02-adf-glue-datafusion](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html) | 7,411 | 817 (interview) | 4 | 2 | 1 | 3 | 3 | 3 | 5 | **17** |
| [orch-03-dbt](../tracks/06-orchestration/orch-03-dbt.html) | 7,707 | 833 (options) | 5 | 2 | 1 | 3 | 3 | 3 | 4 | **16** |
| [orch-04-data-modelling](../tracks/06-orchestration/orch-04-data-modelling.html) | 2,737 | 329 (options) | 5 | 5 | 5 | 5 | 4 | 5 | 5 | **29** |
| [gov-01-catalogs](../tracks/07-governance/gov-01-catalogs.html) | 6,929 | 860 (options) | 4 | 2 | 1 | 2 | 4 | 4 | 3 | **16** |
| [gov-02-lineage](../tracks/07-governance/gov-02-lineage.html) | 6,555 | 794 (clouds) | 5 | 2 | 1 | 3 | 4 | 3 | 5 | **18** |
| [gov-03-quality-contracts](../tracks/07-governance/gov-03-quality-contracts.html) | 7,544 | 912 (options) | 4 | 2 | 1 | 3 | 4 | 3 | 4 | **17** |
| [be-01-http-api](../tracks/08-backend/be-01-http-api.html) | 2,827 | 353 (deeper) | 6 | 5 | 5 | 5 | 5 | 5 | 4 | **29** |
| [be-02-concurrency](../tracks/08-backend/be-02-concurrency.html) | 2,878 | 283 (beat3) | 6 | 5 | 5 | 5 | 4 | 5 | 5 | **29** |
| [be-03-data-access](../tracks/08-backend/be-03-data-access.html) | 2,891 | 354 (options) | 7 | 5 | 5 | 5 | 4 | 5 | 5 | **29** |
| [be-04-queues-streaming](../tracks/08-backend/be-04-queues-streaming.html) | 2,835 | 300 (options) | 6 | 5 | 5 | 4 | 3 | 4 | 3 | **24** |
| [be-05-app-auth](../tracks/08-backend/be-05-app-auth.html) | 3,012 | 321 (options) | 5 | 5 | 4 | 4 | 4 | 4 | 4 | **25** |
| [be-06-ship-service](../tracks/08-backend/be-06-ship-service.html) | 2,748 | 303 (options) | 6 | 5 | 5 | 5 | 5 | 5 | 5 | **30** |
| [be-07-testing](../tracks/08-backend/be-07-testing.html) | 3,080 | 334 (deeper) | 8 | 5 | 4 | 4 | 4 | 4 | 4 | **25** |
| [cloud-01-iam](../tracks/09-cloud/cloud-01-iam.html) | 2,761 | 302 (deeper) | 6 | 5 | 5 | 4 | 4 | 5 | 5 | **28** |
| [cloud-02-workload-identity](../tracks/09-cloud/cloud-02-workload-identity.html) | 3,000 | 454 (deeper) | 5 | 4 | 5 | 4 | 4 | 4 | 5 | **26** |
| [cloud-03-networking](../tracks/09-cloud/cloud-03-networking.html) | 3,015 | 362 (options) | 6 | 5 | 5 | 4 | 4 | 5 | 4 | **27** |
| [cloud-04-private-access](../tracks/09-cloud/cloud-04-private-access.html) | 3,029 | 364 (quiz) | 8 | 5 | 4 | 4 | 4 | 5 | 2 | **24** |
| [cloud-05-secure-delivery](../tracks/09-cloud/cloud-05-secure-delivery.html) | 3,022 | 412 (options) | 7 | 4 | 5 | 4 | 5 | 5 | 3 | **26** |
| [cloud-06-infrastructure-as-code](../tracks/09-cloud/cloud-06-infrastructure-as-code.html) | 2,963 | 403 (clouds) | 8 | 4 | 4 | 4 | 5 | 5 | 4 | **26** |
| [ml-01-how-models-learn](../tracks/10-ml/ml-01-how-models-learn.html) | 7,042 | 783 (interview) | 9 | 2 | 3 | 3 | 3 | 5 | 5 | **21** |
| [ml-02-boosted-trees](../tracks/10-ml/ml-02-boosted-trees.html) | 6,883 | 767 (deeper) | 6 | 2 | 2 | 4 | 3 | 4 | 3 | **18** |
| [ml-03-feature-stores](../tracks/10-ml/ml-03-feature-stores.html) | 6,409 | 852 (clouds) | 5 | 3 | 2 | 4 | 3 | 5 | 2 | **19** |
| [ml-04-mlops-drift](../tracks/10-ml/ml-04-mlops-drift.html) | 6,836 | 676 (pieces) | 5 | 3 | 1 | 3 | 3 | 5 | 2 | **17** |
| [ml-05-neural-networks-embeddings](../tracks/10-ml/ml-05-neural-networks-embeddings.html) | 2,954 | 306 (beat3) | 5 | 5 | 4 | 5 | 2 | 5 | 5 | **26** |
| [genai-01-vector-indexes](../tracks/11-genai/genai-01-vector-indexes.html) | 7,595 | 864 (options) | 7 | 2 | 2 | 1 | 4 | 3 | 3 | **15** |
| [genai-02-rag](../tracks/11-genai/genai-02-rag.html) | 2,878 | 321 (deeper) | 5 | 5 | 5 | 4 | 3 | 4 | 5 | **26** |
| [genai-03-llm-serving](../tracks/11-genai/genai-03-llm-serving.html) | 8,329 | 938 (clouds) | 4 | 1 | 1 | 2 | 4 | 3 | 3 | **14** |
| [genai-04-agents](../tracks/11-genai/genai-04-agents.html) | 8,375 | 1,400 (options) | 6 | 1 | 2 | 3 | 4 | 3 | 3 | **16** |
| [genai-05-platforms](../tracks/11-genai/genai-05-platforms.html) | 6,422 | 742 (clouds) | 4 | 3 | 1 | 2 | 4 | 3 | 3 | **16** |
| [genai-06-transformer](../tracks/11-genai/genai-06-transformer.html) | 4,972 | 875 (clouds) | 5 | 3 | 3 | 4 | 5 | 5 | 3 | **23** |
| [genai-07-fine-tuning](../tracks/11-genai/genai-07-fine-tuning.html) | 7,197 | 1,140 (clouds) | 9 | 2 | 3 | 2 | 3 | 4 | 3 | **17** |
| [genai-08-llm-evals](../tracks/11-genai/genai-08-llm-evals.html) | 6,422 | 657 (interview) | 5 | 3 | 2 | 4 | 3 | 5 | 3 | **20** |
| [genai-09-text-to-sql](../tracks/11-genai/genai-09-text-to-sql.html) | 5,494 | 696 (clouds) | 4 | 3 | 1 | 4 | 4 | 5 | 2 | **19** |
| [genai-10-prompts-context](../tracks/11-genai/genai-10-prompts-context.html) | 2,893 | 270 (deeper) | 6 | 5 | 5 | 5 | 5 | 5 | 4 | **29** |
| [genai-11-document-ingestion](../tracks/11-genai/genai-11-document-ingestion.html) | 3,090 | 333 (beat3) | 6 | 5 | 4 | 5 | 5 | 5 | 3 | **27** |
| [fde-01-discovery](../tracks/12-fde/fde-01-discovery.html) | 2,868 | 373 (lab) | 7 | 5 | 5 | 4 | 3 | 5 | 4 | **26** |
| [fde-02-agent-app](../tracks/12-fde/fde-02-agent-app.html) | 2,935 | 296 (lab) | 6 | 5 | 4 | 4 | 3 | 4 | 4 | **24** |
| [fde-03-connect-data](../tracks/12-fde/fde-03-connect-data.html) | 2,842 | 280 (beat1) | 7 | 5 | 5 | 4 | 3 | 4 | 5 | **26** |
| [fde-04-secure-agents](../tracks/12-fde/fde-04-secure-agents.html) | 2,859 | 325 (lab) | 8 | 5 | 5 | 4 | 3 | 4 | 4 | **25** |
| [fde-05-evaluate-optimize](../tracks/12-fde/fde-05-evaluate-optimize.html) | 2,757 | 331 (lab) | 10 | 5 | 5 | 4 | 3 | 4 | 5 | **26** |
| [fde-06-ship-operate](../tracks/12-fde/fde-06-ship-operate.html) | 2,783 | 300 (beat2) | 8 | 5 | 5 | 4 | 4 | 5 | 5 | **28** |
| [fde-07-land-it](../tracks/12-fde/fde-07-land-it.html) | 2,914 | 407 (beat2) | 9 | 4 | 5 | 4 | 3 | 5 | 5 | **26** |
| [fde-08-capstone](../tracks/12-fde/fde-08-capstone.html) | 3,041 | 285 (interview) | 9 | 5 | 5 | 4 | 3 | 4 | 4 | **25** |
| [fde-09-pass-the-review](../tracks/12-fde/fde-09-pass-the-review.html) | 3,045 | 333 (clouds) | 6 | 5 | 5 | 4 | 5 | 5 | 3 | **27** |
| [fde-10-system-of-record](../tracks/12-fde/fde-10-system-of-record.html) | 3,022 | 323 (deeper) | 6 | 5 | 5 | 4 | 5 | 5 | 4 | **28** |
| [fde-11-front-end](../tracks/12-fde/fde-11-front-end.html) | 3,699 | 409 (quiz) | 6 | 4 | 3 | 4 | 3 | 4 | 3 | **21** |
| [fde-12-run-the-engagement](../tracks/12-fde/fde-12-run-the-engagement.html) | 4,251 | 367 (quiz) | 5 | 4 | 3 | 5 | 2 | 5 | 2 | **21** |

Primer, not counted in the 75: | [iceberg-lakehouse-explainer-final](../tracks/01-storage/iceberg-lakehouse-explainer-final.html) | 2,265 | 1,358 (options) | 0 | 3 | 1 | 2 | 3 | 2 | 3 | **14** |

The primer has no quiz and no large SVG diagram. Its 1,358-word knobs section is one long prose run.

## The 10 weakest lessons

Ranked by total score; ties are broken by word count. Line numbers refer to the source file.

### 1. engines-06-managed-spark — 11/30

File: [`tracks/02-engines/engines-06-managed-spark.html`](../tracks/02-engines/engines-06-managed-spark.html)

- **Density:** 8,139 words. The longest prose run is 1,047 words in `options`, and the longest single block is 248 words in `sim` (L826).
- **Sections of 200+ words with no visual and no control:** `pieces` (L641), `incidents` (L1118), `interview` (L1176).
- **Story:** L hero comparison; Spot 6TB nightly join composite
- **Grounding:** EMR/Dataproc/Databricks/Fabric docs; no real incidents
- **Active learning:** L782: meter simulator; L1165 scenario-ish/pricing quiz
- **Mobile:** smallest SVG text is about 4.8 px at 375 px wide.

**Rework plan.** Run one scenario end to end: the nightly 6 TB join that the pieces section already uses, moved between EMR, Dataproc, Databricks and Fabric. The hero opens on the bill and the missed SLA, not on a product list. Turn **pieces** (L641) into a step-through of one job's life: submit, cluster, Spot loss, retry. Turn the 248-word **sim** explanation (L826) into a predict-then-reveal card. Swap the price comparison prose in **options/clouds** (L833–866) for a numbers-at-scale bar of cost per run. Cut **interview** (L1176) to four scenario questions. Turn **incidents** (L1118) into an incident timeline. Raise the SVG text, which is 4.8 px at 375 px wide.

### 2. engines-01-spark-internals — 11/30

File: [`tracks/02-engines/engines-01-spark-internals.html`](../tracks/02-engines/engines-01-spark-internals.html)

- **Density:** 7,205 words. The longest prose run is 870 words in `interview`, and the longest single block is 173 words in `sim` (L969).
- **Sections of 200+ words with no visual and no control:** `pieces` (L652), `clouds` (L1013), `incidents` (L1257), `interview` (L1315).
- **Story:** L hero: mechanism exposition; incidents only in section 9 composites
- **Grounding:** Docs-sourced configs; incidents explicitly not named postmortems
- **Active learning:** L915: AQE simulator; L1304 mostly recall quiz
- **Mobile:** smallest SVG text is about 4.8 px at 375 px wide.

**Rework plan.** Make the hero one job that slows from minutes to over an hour because a single skewed partition becomes a straggler. Beats 1–3 show the plan, the stages, and the straggler, then AQE skew splitting as the repair. Turn **pieces** (L652) into a step-through of the driver, the DAG, stages, tasks and the shuffle. Swap the **sim** explanation (L969) for predict-then-reveal (*how many tasks will stage 2 run?*). Turn **clouds** (L1013) into a before/after toggle (AQE off/on) plus a short engine table. Turn **incidents** (L1257) into a timeline, and cut **interview** (L1315) from 870 words of prose to scenario questions. Raise the SVG text from 4.8 px.

### 3. stream-01-kafka-log — 12/30

File: [`tracks/04-streaming/stream-01-kafka-log.html`](../tracks/04-streaming/stream-01-kafka-log.html)

- **Density:** 9,680 words. The longest prose run is 1,388 words in `interview`, and the longest single block is 119 words in `beat3` (L1078).
- **Sections of 200+ words with no visual and no control:** `pieces` (L960), `incidents` (L1477), `interview` (L1553).
- **Story:** L1477: composite acks=all lost 40s of orders; orders-0 thread L960
- **Grounding:** L1477: built from Apache JIRA issues and KIPs; Kafka 4.4 docs
- **Active learning:** L960: no predict prompts; mixed quiz with scenario items
- **Mobile:** smallest SVG text is about 6.0 px at 375 px wide.

**Rework plan.** Keep the orders-0 thread (L960), but make it the spine: an `acks=1` producer loses about 40 s of orders during a leader change, and `acks=all` plus `min.insync.replicas` is the repair. That composite is already in **incidents** (L1477), so move it into the hero. Turn **pieces** into a step-through of a write: producer batch, leader, ISR, high watermark. Add predict prompts before every beat (there are none). Turn **interview** (1,388-word prose run, L1553) into a short set of scenario questions. Check the Kafka 4.x version and `linger.ms` default claims against the Apache docs (flagged).

### 4. engines-04-flink-state — 12/30

File: [`tracks/02-engines/engines-04-flink-state.html`](../tracks/02-engines/engines-04-flink-state.html)

- **Density:** 6,634 words. The longest prose run is 931 words in `interview`, and the longest single block is 163 words in `sim` (L812).
- **Sections of 200+ words with no visual and no control:** `pieces` (L621), `clouds` (L852), `incidents` (L1176), `interview` (L1234).
- **Story:** L hero exposition; 22-minute transaction trap composite
- **Grounding:** Flink docs/JIRA-based, no named incident
- **Active learning:** L767: checkpoint simulator; L1223 recall-heavy quiz
- **Mobile:** smallest SVG text is about 4.8 px at 375 px wide.

**Rework plan.** Make the hero the 22-minute "transaction trap" composite from **incidents** (L1176): exactly-once sink, checkpoint timeout, then the repair. Turn **pieces** (L621) into a step-through of a checkpoint barrier moving through operators. Replace the **sim** explanation (L812) with predict-then-reveal on checkpoint duration. Turn **clouds** (L852) into a before/after toggle (aligned vs unaligned checkpoints). Rewrite the recall quiz items (L1223) as decisions. Raise the 4.8 px SVG text.

### 5. stream-02-pubsub-kinesis-eventhubs — 13/30

File: [`tracks/04-streaming/stream-02-pubsub-kinesis-eventhubs.html`](../tracks/04-streaming/stream-02-pubsub-kinesis-eventhubs.html)

- **Density:** 9,295 words. The longest prose run is 1,356 words in `options`, and the longest single block is 188 words in `sim` (L869).
- **Sections of 200+ words with no visual and no control:** `incidents` (L1150), `interview` (L1171), `deeper` (L1180).
- **Story:** L1150: composite tenant throttles whole Kinesis stream
- **Grounding:** L1150: documented behaviour, not named postmortem; real limits cited
- **Active learning:** L685: sim; 1 predict; scenario quiz
- **Mobile:** smallest SVG text is about 6.3 px at 375 px wide.

**Rework plan.** The noisy-tenant composite (L1150), where one tenant throttles a whole Kinesis stream, should open the lesson, and the beats should show partition keys and shard hot spots. Turn the 1,356-word **options** prose run into before/after toggles (on-demand vs provisioned). Replace the **numbers** prose with a numbers-at-scale bar of per-shard/partition limits. Cut **interview/deeper** (L1171–1180).

### 6. engines-02-spark-shuffle-memory — 13/30

File: [`tracks/02-engines/engines-02-spark-shuffle-memory.html`](../tracks/02-engines/engines-02-spark-shuffle-memory.html)

- **Density:** 7,434 words. The longest prose run is 875 words in `options`, and the longest single block is 192 words in `sim` (L913).
- **Sections of 200+ words with no visual and no control:** `pieces` (L603), `clouds` (L959), `incidents` (L1182), `interview` (L1240).
- **Story:** L hero exposition; section 9 composite 'heap was fine' with numbers
- **Grounding:** Docs defaults (819 MiB overhead); no real incidents
- **Active learning:** L845: memory calculator; L1229 mixed recall/calc quiz
- **Mobile:** smallest SVG text is about 5.0 px at 375 px wide.

**Rework plan.** Make the composite "heap was fine" OOM in **incidents** (L1182) the story: an executor killed by YARN/Kubernetes for overhead memory while the heap looked healthy. The memory calculator (L845) stays as the main visual; add a predict step before it. Turn **pieces** (L603) into a step-through of the executor memory layout. Turn the 192-word **sim** block (L913) into a short caption set. Convert **interview** to scenario questions.

### 7. engines-03-beam-dataflow — 13/30

File: [`tracks/02-engines/engines-03-beam-dataflow.html`](../tracks/02-engines/engines-03-beam-dataflow.html)

- **Density:** 6,778 words. The longest prose run is 819 words in `interview`, and the longest single block is 143 words in `sim` (L743).
- **Sections of 200+ words with no visual and no control:** `pieces` (L533), `clouds` (L783), `incidents` (L1044), `interview` (L1111).
- **Story:** L hero exposition; five section-9 composite incidents
- **Grounding:** Two incidents from real linked Beam issues; docs-based
- **Active learning:** L695: windowing playground; L1100 mixed quiz
- **Mobile:** smallest SVG text is about 4.8 px at 375 px wide.

**Rework plan.** Lead with one late-data story, a mobile game's hourly score windows. The lesson already links real Beam issues in **incidents** (L1044); pick one to anchor the scenario and keep it as a cited link. Turn **pieces** (L533) into a step-through, and turn **clouds** (L783) into a short table plus a before/after toggle (Dataflow Prime vs classic). Add predict prompts on the windowing playground (L695).

### 8. storage-05-table-formats-compared — 13/30

File: [`tracks/01-storage/storage-05-table-formats-compared.html`](../tracks/01-storage/storage-05-table-formats-compared.html)

- **Density:** 6,304 words. The longest prose run is 1,994 words in `interview`, and the longest single block is 77 words in `lab` (L833).
- **Sections of 200+ words with no visual and no control:** `pieces` (L586), `incidents` (L1117), `interview` (L1179).
- **Story:** L1117: composite duplicate orders after Paimon scale-out
- **Grounding:** L1117: composite; real Iceberg/Delta/Hudi/Paimon/XTable features
- **Active learning:** L586: no predict prompts; quiz largely recall of defaults/features
- **Mobile:** smallest SVG text is about 6.1 px at 375 px wide.

**Rework plan.** The lesson's longest prose run is 1,994 words in **interview** (L1179). Cut it to five scenario questions. Use the duplicate-orders composite after a Paimon scale-out (L1117) as the hero, and let each beat compare how the four formats handle the same upsert. Turn the feature-by-format prose into a before/after toggle per format pair. The quiz is recall of defaults (L1165); rewrite it as decisions ("which format for CDC upserts at 10k rows/s?").

### 9. query-03-warehouses-compared — 14/30

File: [`tracks/03-query/query-03-warehouses-compared.html`](../tracks/03-query/query-03-warehouses-compared.html)

- **Density:** 8,583 words. The longest prose run is 1,675 words in `options`, and the longest single block is 120 words in `hero` (L747).
- **Sections of 200+ words with no visual and no control:** `pieces` (L769), `incidents` (L1216), `interview` (L1274).
- **Story:** L1216: composite Monday 9am Redshift wall, 8-node RA3, 40M-row dim
- **Grounding:** L1216: documented behaviour; real Redshift/Fabric/BigQuery details, no real incident
- **Active learning:** L892: join-cost lab; 2 predict prompts; scenario quiz (DS_BCAST_INNER)
- **Mobile:** smallest SVG text is about 6.6 px at 375 px wide.

**Rework plan.** The 1,675-word **options** run (L932) is the main problem: convert it to a numbers-at-scale bar (price per TB scanned, per credit, per RA3 node) plus a before/after toggle. The Monday 9 am Redshift wall composite (L1216) should open the lesson and run through the beats. Turn **pieces** (L769) into a step-through.

### 10. genai-03-llm-serving — 14/30

File: [`tracks/11-genai/genai-03-llm-serving.html`](../tracks/11-genai/genai-03-llm-serving.html)

- **Density:** 8,329 words. The longest prose run is 938 words in `clouds`, and the longest single block is 141 words in `lab` (L1245).
- **Sections of 200+ words with no visual and no control:** `pieces` (L860), `incidents` (L1335), `interview` (L1394).
- **Story:** L1335: field incidents composites (p99 TTFT 0.8s to 14s); hero expository
- **Grounding:** L1293: vLLM defaults, Orca, Sarathi papers cited
- **Active learning:** L987: KV-cache sizing calculator; L1383 mixed recall/compute quiz
- **Mobile:** smallest SVG text is about n/a px at 375 px wide.

**Rework plan.** The p99 TTFT jump from 0.8 s to 14 s composite (L1335) is a strong opener, so move it into the hero and run the beats through KV cache, batching and prefill. Turn the **clouds** prose run (938 words, L1064) into a short table plus a numbers-at-scale bar of KV cache per request. Add predict prompts around the KV-cache calculator (L987). Cut the 141-word **lab** block (L1245) to steps.

## Reusable visual patterns

Five patterns cover the gaps the scorecard shows most often: prose-only concept sections, stories that arrive too late, numbers buried in sentences, and no prediction before the answer. They ship as one CSS file and one JS file in `assets/` (`lb-visuals.css` ~6 KB, `lb-visuals.js` ~7 KB, unminified). Usage guide: `docs/lb-visuals.md`.

Shared rules for every pattern:

- **Markup first.** Each pattern is readable with JS off: all steps listed, all panels stacked, the answer shown. JS only adds controls. The script sets `html.lbv-js` before first paint so the enhanced layout is the first one drawn, with no layout shift.
- **Tokens.** Colors and fonts come from the lesson's own variables (`--ink`, `--line`, `--deep`, `--av`, `--ok`, `--bad`, `--sans`, `--mono`), with fallbacks, so a pattern matches any lesson theme.
- **Size.** Text is never below 12 px. Controls are at least 44 px tall. Diagrams inside patterns use a `viewBox` sized so labels render at 12 px or larger on a 375 px phone; when that can't hold, the stage scrolls sideways instead of shrinking.
- **Accessibility.** Native `<button>` and `<input>` elements only, a visible `:focus-visible` ring, `aria-live` for changing captions, a `role="img"` and `aria-label` on every SVG, and no meaning carried by color alone (tags and labels say it in words too).
- **Motion.** Only opacity transitions, all turned off under `prefers-reduced-motion: reduce`.
- **Offline.** No network requests, no fonts or CDNs.
- **Print.** Every hidden panel and answer prints.

| Pattern | Use it for | Interaction | Keyboard | Budget per use |
|---|---|---|---|---|
| `lbv-steps` step-through diagram | a mechanism with an order (write path, commit protocol, shuffle) | Back / Next reveals one part of the diagram and one caption at a time | Tab to the buttons; ← → Home End move between steps when focus is inside | one SVG, at most 7 steps, at most 35 words per caption |
| `lbv-predict` predict, then reveal | the question a learner should guess before the beat explains it | pick a radio, "Lock in my guess", then see right/wrong and the answer | native radios; buttons | 2–4 choices, at most 80 words in the answer |
| `lbv-compare` before / after toggle | two or three options, or the same system before and after a fix | tabs swap panels; panels share one grid cell, so the box never changes height | ARIA tabs with roving tabindex: ← → Home End | 2–3 panels, at most 60 words plus 3 stats each |
| `lbv-scale` numbers at scale | magnitudes that differ by orders (latency, cost, row counts) | static bars, widths from `data-v`, linear or `data-scale="log"` | none needed; the value is always printed as text | 3–8 rows |
| `lbv-timeline` incident timeline | the running story: a normal day, what broke, the repair | static; each event tagged `normal`, `broke` or `fix`, in words and color | none needed | 4–8 events, at most 30 words each |

### Structure

```html
<!-- 1. step-through -->
<figure class="lbv lbv-steps" data-lbv="steps">
  <div class="lbv-stage"><svg viewBox="0 0 640 220" role="img" aria-label="...">
    <g data-step="1">...</g><g data-step="2">...</g>
  </svg></div>
  <ol class="lbv-steplist"><li>First caption</li><li>Second caption</li></ol>
</figure>

<!-- 2. predict -->
<div class="lbv lbv-predict" data-lbv="predict" data-answer="b">
  <p class="lbv-q">What happens to the 3 a.m. query?</p>
  <fieldset><legend class="lbv-sr">Your guess</legend>
    <label><input type="radio" value="a"> ...</label>
    <label><input type="radio" value="b"> ...</label>
  </fieldset>
  <div class="lbv-answer"><p>...</p></div>
</div>

<!-- 3. compare -->
<div class="lbv lbv-compare" data-lbv="compare" aria-label="Row store vs column store">
  <div class="lbv-panels">
    <section class="lbv-panel" data-label="Before">... <ul class="lbv-stats"><li><small>Scan</small><b>412 GB</b></li></ul></section>
    <section class="lbv-panel" data-label="After">...</section>
  </div>
</div>

<!-- 4. scale -->
<figure class="lbv lbv-scale" data-lbv="scale" data-scale="log">
  <ul><li data-v="0.0001" data-tone="ok"><span class="lbv-k">L1 cache</span><span class="lbv-v">~1 ns</span></li>...</ul>
  <figcaption>...</figcaption>
</figure>

<!-- 5. timeline (CSS only) -->
<ol class="lbv lbv-timeline" aria-label="...">
  <li data-phase="normal"><time>09:00</time><span class="lbv-phase">Normal</span><p>...</p></li>
  <li data-phase="broke">...</li><li data-phase="fix">...</li>
</ol>
```

A lesson adds `<link rel="stylesheet" href="lb-visuals.css">` and `<script src="lb-visuals.js"></script>` to its `<head>`. Use the bare filename, like every other asset link: `scripts/build.sh` copies lessons and `assets/` into one flat `_site` folder.

## Pilot choice

The three lowest totals are **engines-06** (11), **engines-01** (11) and **engines-04** (12). They are the pilots. They share one template and one track, so the patterns get tested on lessons that are alike, and the results can be compared.

## Follow-up: remaining lessons ranked for rework

All lessons except the three pilots, weakest first. Scores of 24 and above are already close to the target; a light pass that adds predict prompts and fixes SVG text sizes is enough.

| Rank | Lesson | Total | Main gap |
|---:|---|---:|---|
| 1 | stream-01-kafka-log | 12 | cut prose (D1) |
| 2 | stream-02-pubsub-kinesis-eventhubs | 13 | cut prose (D1) |
| 3 | engines-02-spark-shuffle-memory | 13 | more visuals (V1) |
| 4 | engines-03-beam-dataflow | 13 | more visuals (V1) |
| 5 | storage-05-table-formats-compared | 13 | more visuals (V1) |
| 6 | query-03-warehouses-compared | 14 | cut prose (D1) |
| 7 | genai-03-llm-serving | 14 | cut prose (D1) |
| 8 | query-04-trino | 14 | more visuals (V1) |
| 9 | query-02-snowflake | 14 | more visuals (V1) |
| 10 | engines-05-vectorized-engines | 14 | cut prose (D2) |
| 11 | storage-02-parquet-internals | 14 | mobile text size (M1) |
| 12 | stream-03-watermarks | 15 | cut prose (D1) |
| 13 | stream-05-cdc | 15 | cut prose (D1) |
| 14 | query-05-duckdb | 15 | cut prose (D1) |
| 15 | genai-01-vector-indexes | 15 | lead with a story (S1) |
| 16 | storage-03-iceberg-deep-dive | 15 | more visuals (V1) |
| 17 | genai-04-agents | 16 | cut prose (D1) |
| 18 | stream-04-exactly-once | 16 | cut prose (D1) |
| 19 | oltp-01-spanner | 16 | cut prose (D2) |
| 20 | orch-03-dbt | 16 | more visuals (V1) |
| 21 | oltp-05-alloydb-aurora | 16 | cut prose (D2) |
| 22 | gov-01-catalogs | 16 | more visuals (V1) |
| 23 | genai-05-platforms | 16 | more visuals (V1) |
| 24 | storage-06-small-files-compaction | 16 | more visuals (V1) |
| 25 | oltp-04-cosmosdb | 17 | more visuals (V1) |
| 26 | query-01-bigquery | 17 | cut prose (D2) |
| 27 | oltp-02-bigtable | 17 | cut prose (D2) |
| 28 | gov-03-quality-contracts | 17 | more visuals (V1) |
| 29 | orch-02-adf-glue-datafusion | 17 | more visuals (V1) |
| 30 | genai-07-fine-tuning | 17 | cut prose (D2) |
| 31 | ml-04-mlops-drift | 17 | more visuals (V1) |
| 32 | storage-01-object-storage | 17 | predict prompts and decision quiz (A2) |
| 33 | storage-04-delta-lake-log | 17 | cut prose (D2) |
| 34 | ml-02-boosted-trees | 18 | cut prose (D2) |
| 35 | gov-02-lineage | 18 | more visuals (V1) |
| 36 | oltp-03-dynamodb | 19 | cut prose (D1) |
| 37 | ml-03-feature-stores | 19 | more visuals (V2) |
| 38 | genai-09-text-to-sql | 19 | more visuals (V1) |
| 39 | genai-08-llm-evals | 20 | more visuals (V2) |
| 40 | ml-01-how-models-learn | 21 | cut prose (D2) |
| 41 | fde-12-run-the-engagement | 21 | real-world sources (G2) |
| 42 | fde-11-front-end | 21 | more visuals (V3) |
| 43 | genai-06-transformer | 23 | cut prose (D3) |
| 44 | orch-01-airflow | 24 | more visuals (V3) |
| 45 | cloud-04-private-access | 24 | mobile text size (M2) |
| 46 | fde-02-agent-app | 24 | real-world sources (G3) |
| 47 | be-04-queues-streaming | 24 | real-world sources (G3) |
| 48 | be-07-testing | 25 | more visuals (V4) |
| 49 | fde-08-capstone | 25 | real-world sources (G3) |
| 50 | be-05-app-auth | 25 | more visuals (V4) |
| 51 | fde-04-secure-agents | 25 | real-world sources (G3) |
| 52 | cloud-05-secure-delivery | 26 | mobile text size (M3) |
| 53 | cloud-02-workload-identity | 26 | cut prose (D4) |
| 54 | cloud-06-infrastructure-as-code | 26 | cut prose (D4) |
| 55 | ml-05-neural-networks-embeddings | 26 | real-world sources (G2) |
| 56 | fde-07-land-it | 26 | real-world sources (G3) |
| 57 | genai-02-rag | 26 | real-world sources (G3) |
| 58 | fde-01-discovery | 26 | real-world sources (G3) |
| 59 | fde-03-connect-data | 26 | real-world sources (G3) |
| 60 | fde-05-evaluate-optimize | 26 | real-world sources (G3) |
| 61 | genai-11-document-ingestion | 27 | mobile text size (M3) |
| 62 | fde-09-pass-the-review | 27 | mobile text size (M3) |
| 63 | cloud-03-networking | 27 | lead with a story (S4) |
| 64 | fde-10-system-of-record | 28 | lead with a story (S4) |
| 65 | fde-06-ship-operate | 28 | lead with a story (S4) |
| 66 | cloud-01-iam | 28 | lead with a story (S4) |
| 67 | genai-10-prompts-context | 29 | mobile text size (M4) |
| 68 | be-03-data-access | 29 | real-world sources (G4) |
| 69 | be-02-concurrency | 29 | real-world sources (G4) |
| 70 | be-01-http-api | 29 | mobile text size (M4) |
| 71 | orch-04-data-modelling | 29 | real-world sources (G4) |
| 72 | be-06-ship-service | 30 | none |
| — | iceberg-lakehouse-explainer-final (primer) | 14 | more visuals (V1) |

## Claims flagged by reviewers

The reviewers could not confirm these claims from the lesson text alone. Checked against primary sources on 19 Dec 2026:

- **query-04-trino:** verified. Trino 484 dated 15 Oct 2026 in `docs/src/main/sphinx/release/release-484.md`; the deployment docs require Java 25.
- **query-05-duckdb:** verified. GitHub releases list v2.0.1 on 20 Nov 2026 and v1.5.6 on 28 Sep 2026.
- **stream-01-kafka-log:** verified against the Kafka downloads page and 4.4 config docs: 4.4.0 on 22 Oct 2026, 4.1.0 on 2 Sep 2025, 4.0.0 on 18 Mar 2025; `linger.ms` default 5 (changed from 0 in 4.0); `broker.session.timeout.ms` 9000, `log.cleaner.dedupe.buffer.size` 128 MiB, `offsets.topic.num.partitions` 50, KIP-848 heartbeat 5 s and session 45 s. `leader.imbalance.per.broker.percentage` is absent from the 4.4 broker configs, so the lesson no longer quotes a default for it.
- **query-04-trino (Dataproc):** verified. The Dataproc 3.0 and 2.3 image release pages list the Trino optional component as 480 and 432.
- **Bot-blocked links (403/406/000):** all 15 checked by browser, DOI handle API or the Wayback Machine; all live. One fix: the Fabric native execution engine post moved to community.fabric.microsoft.com (engines-05).
- **Primer visuals (V1):** added a read-path diagram (catalog to data files, with pruning counts) to the wrap-up.
- **cloud-05-secure-delivery:** verified. Advisory GHSA-69fq-xp46-6x23: malicious v0.69.4 public 18:22 to about 21:42 UTC on 19 Mar 2026 (3 h 20 min); trivy-action exposed about 12 hours.
- **genai-04-agents:** MCP `2026-07-28` verified (spec folder in modelcontextprotocol/modelcontextprotocol). The \$40-to-\$900 story has no public source, so the lesson now labels it a composite case.
- **genai-06-transformer:** fixed. The lesson now cites the ruling itself, Moffatt v. Air Canada, 2024 BCCRT 149 (CanLII), with the commentary kept as a second source.
- **fde-02-agent-app:** verified. Foundry hosted-agents docs: idle timeout 2 to 240 minutes, default 15.
- **fde-10-system-of-record:** verified. CNN: £130 million over 75,000 transactions for about 2,000 corporate and commercial customers, blamed on a scheduling issue.
