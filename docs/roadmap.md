# Learning Bytes roadmap (Phase 1)

Written 2026-12-21 against commit `ff664dc`. Scope: plan only, no code changes. It builds on [learning-audit.md](learning-audit.md) and [lb-visuals.md](lb-visuals.md) and does not repeat items already fixed there.

## 1. Executive summary

- The site is a strong static course (76 track pages, 444 quiz questions, simulators, predict prompts, CI-gated deploy), but it forgets everything the learner does.
- 131 findings: 36 high, 77 medium, 18 low impact. 123 are confirmed against the source, 8 are unverified.
- Fix first: stale or wrong claims, guessable quizzes, dead FDE links, keyboard navigation. These are mostly small edits.
- Phase 2: an on-device learner model (localStorage, FSRS review scheduling, simple mastery tracking). No backend, no PII, no CDN.
- Analytics: ship none. If the owner approves later, GoatCounter with aggregate events only.
- Phase 3: one recurring company (Kestrel Lifts) and one order (4217), piloted on storage-04, engines-06 and genai-01.
- Phase 4: HyperFrames; a 30 s Storage trailer and a 60 s storage-04 explainer, each under 5 MB, captioned, with transcript.
- Delivery: one feature branch and PR per phase, plus a fixes PR before Phase 2 so learner data is not collected from guessable quizzes.

## 2. Current state

### Strengths

- Every one of the 76 track pages carries quiz data (`lbq-kb` JSON), 444 questions in total.
- Lessons teach through incidents, simulators and predict prompts, not only text ([storage-04 incident](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L956)).
- A shared visual kit already exists, including predict-then-reveal and an incident timeline ([lb-visuals.md](lb-visuals.md?plain=1#L45)).
- The prior audit found all 75 lessons it reviewed respect reduced motion and label their large diagrams.
- Deploy depends on the build job ([pages.yml:28](../.github/workflows/pages.yml?plain=1#L28)), which checks chat data sync and links ([build.sh:12](../scripts/build.sh?plain=1#L12), [build.sh:24](../scripts/build.sh?plain=1#L24)).
- Reading routes ([index.html:739](../index.html?plain=1#L739)) and a course chat that runs in the browser with no backend ([index.html:2566](../index.html?plain=1#L2566)).
- No tracking today ([index.html:642](../index.html?plain=1#L642)).

### Top problems

1. Nothing the learner does is kept. Opening a page counts as reading it ([be-01:2179](../tracks/08-backend/be-01-http-api.html?plain=1#L2179), [index.html:826](../index.html?plain=1#L826)); quiz, predict and simulator results are dropped.
2. Quizzes can be passed by pattern. In Storage the longest option is correct in 39 of 42 questions; several quizzes are almost all option B ([oltp-01:2757](../tracks/05-oltp/oltp-01-spanner.html?plain=1#L2757), [engines-06:2735](../tracks/02-engines/engines-06-managed-spark.html?plain=1#L2735)).
3. Some content is wrong or stale: Delta 4.5 ([storage-04:728](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L728)), an incident that cannot happen under its own plan ([engines-01:634](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L634)), a missing Bedrock capacity tier ([genai-05:1099](../tracks/11-genai/genai-05-platforms.html?plain=1#L1099)).
4. The FDE track points at things that are not there: eight labs need a missing folder ([fde-01:1308](../tracks/12-fde/fde-01-discovery.html?plain=1#L1308)) and 34 links are dead ([fde-01:1422](../tracks/12-fde/fde-01-discovery.html?plain=1#L1422)).
5. The landing page promises one system followed through the course ([index.html:507](../index.html?plain=1#L507)), but lessons each invent their own.
6. Keyboard use is fragile: arrow keys leave the page while a button has focus, and the focus ring has low contrast.
7. Pages are heavy: shared code is inlined in every lesson (about 155 KB gzip each) and the chat corpus is one 4.8 MB file.
8. From the prior audit, still relevant: older lessons are long and text-heavy, stories come late, and diagram text is tiny on phones ([scorecard](learning-audit.md?plain=1#L35), [weakest lessons](learning-audit.md?plain=1#L121)).

Not measured: nobody has run Lighthouse on this site yet. No build, link check or Lighthouse run was done for this document.

## 3. Findings ranked by impact and effort

Order inside each group: high/S, medium/S, high/M, low/S, medium/M, high/L, medium/L, low/M (quick wins first). Effort: S, M, L. "confirmed" means checked against the source by a second pass; "unverified" means not yet settled, so check before acting. Line numbers are as of `ff664dc`. In `08-backend-02`, the poison-job part of the claim is wrong (that knob exists, be-04 line 1195); only the sender-side failure part is open.

Quick wins (high impact, small effort): `01-storage-delta-450-stale`, `03-query-01`, `04-streaming-01`, `05-oltp-01`, `06-orchestration-01`, `07-governance-01`, `12-fde-2`, `shell-01`, `story-08`, `story-10`.

### Accuracy (19)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| 01-storage-delta-450-stale | Lesson says Delta 4.5 is unreleased; 4.5.0 is out, with S3 conditional writes | [storage-04:728](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L728), [1013](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L1013); [storage-05:581](../tracks/01-storage/storage-05-table-formats-compared.html?plain=1#L581) | high | S | confirmed |
| 03-query-01 | Incident numbers disagree ($2.5K vs about $14K a day) | [query-01:1248](../tracks/03-query/query-01-bigquery.html?plain=1#L1248) | high | S | confirmed |
| 12-fde-2 | 34 "Training" and hands-on links are 404s | [fde-01:1422](../tracks/12-fde/fde-01-discovery.html?plain=1#L1422) | high | S | confirmed |
| 03-query-04 | Running case changes size between hero, scenes and lab | [query-03:756](../tracks/03-query/query-03-warehouses-compared.html?plain=1#L756), [855](../tracks/03-query/query-03-warehouses-compared.html?plain=1#L855), [915](../tracks/03-query/query-03-warehouses-compared.html?plain=1#L915), [1231](../tracks/03-query/query-03-warehouses-compared.html?plain=1#L1231) | medium | S | confirmed |
| 04-streaming-05 | Kafka ELR hedge is out of date; high-watermark rule omits min ISR | [stream-01:1019](../tracks/04-streaming/stream-01-kafka-log.html?plain=1#L1019), [1077](../tracks/04-streaming/stream-01-kafka-log.html?plain=1#L1077), [1106](../tracks/04-streaming/stream-01-kafka-log.html?plain=1#L1106) | medium | S | confirmed |
| 06-orchestration-06 | Sibling lessons name different newest Airflow versions (3.4.0 / 3.4.1) | [orch-02:1008](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html?plain=1#L1008), [1323](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html?plain=1#L1323); [orch-01:1310](../tracks/06-orchestration/orch-01-airflow.html?plain=1#L1310) | medium | S | confirmed |
| 06-orchestration-07 | Unverified statements marked "from memory" published, incl. an acquisition claim | [orch-01:1579](../tracks/06-orchestration/orch-01-airflow.html?plain=1#L1579); [orch-03:897](../tracks/06-orchestration/orch-03-dbt.html?plain=1#L897); [orch-04:1215](../tracks/06-orchestration/orch-04-data-modelling.html?plain=1#L1215) | medium | S | confirmed |
| 07-governance-11 | Lab installs unpinned dependencies against old sample output | [gov-03:1098](../tracks/07-governance/gov-03-quality-contracts.html?plain=1#L1098), [1104](../tracks/07-governance/gov-03-quality-contracts.html?plain=1#L1104) | medium | S | confirmed |
| 11-genai-7 | Gemini 2.5 shown as current in two lessons, retired (2026-10-20) in a third | [genai-06:1634](../tracks/11-genai/genai-06-transformer.html?plain=1#L1634); [genai-03:1342](../tracks/11-genai/genai-03-llm-serving.html?plain=1#L1342); [genai-05:1095](../tracks/11-genai/genai-05-platforms.html?plain=1#L1095) | medium | S | confirmed |
| 02-engines-01 | Hero and incident are impossible under their own plan (broadcast join does not shuffle by store_id) | [engines-01:634](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L634), [889](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L889), [1061](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L1061), [1306](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L1306) | high | M | confirmed |
| 05-oltp-02 | Author verification notes are visible to learners in all five lessons | [oltp-05:887](../tracks/05-oltp/oltp-05-alloydb-aurora.html?plain=1#L887), [1282](../tracks/05-oltp/oltp-05-alloydb-aurora.html?plain=1#L1282); [oltp-02:1116](../tracks/05-oltp/oltp-02-bigtable.html?plain=1#L1116); [oltp-01:1151](../tracks/05-oltp/oltp-01-spanner.html?plain=1#L1151); [oltp-03:1080](../tracks/05-oltp/oltp-03-dynamodb.html?plain=1#L1080); [oltp-04:1018](../tracks/05-oltp/oltp-04-cosmosdb.html?plain=1#L1018) | high | M | confirmed |
| 11-genai-1 | Bedrock comparison omits the Reserved tier | [genai-05:1099](../tracks/11-genai/genai-05-platforms.html?plain=1#L1099); [genai-03:1345](../tracks/11-genai/genai-03-llm-serving.html?plain=1#L1345) | high | M | confirmed |
| 04-streaming-11 | Two different Pub/Sub Lite shutdown dates | [stream-01:1174](../tracks/04-streaming/stream-01-kafka-log.html?plain=1#L1174), [1579](../tracks/04-streaming/stream-01-kafka-log.html?plain=1#L1579); [stream-02:950](../tracks/04-streaming/stream-02-pubsub-kinesis-eventhubs.html?plain=1#L950) | low | S | confirmed |
| 04-streaming-12 | Labs use three Kafka image versions | [stream-05:1183](../tracks/04-streaming/stream-05-cdc.html?plain=1#L1183); [stream-03:1084](../tracks/04-streaming/stream-03-watermarks.html?plain=1#L1084) | low | S | confirmed |
| 07-governance-12 | gov-01 title uses the old Dataplex name | [gov-01:825](../tracks/07-governance/gov-01-catalogs.html?plain=1#L825) | low | S | confirmed |
| 12-fde-10 | Drill quotes 4-12% where the learner computed 4-11% | [fde-07:1465](../tracks/12-fde/fde-07-land-it.html?plain=1#L1465) | low | S | unverified |
| shell-12 | Footer says "Single offline file"; the site is 77 pages | [index:642](../index.html?plain=1#L642) | low | S | confirmed |
| 08-backend-09 | "From memory" notes on published security and cloud claims | [be-05:1266](../tracks/08-backend/be-05-app-auth.html?plain=1#L1266), [1516](../tracks/08-backend/be-05-app-auth.html?plain=1#L1516); [be-04:1490](../tracks/08-backend/be-04-queues-streaming.html?plain=1#L1490) | medium | M | confirmed |
| 10-ml-9 | Code samples openly not executed | [ml-05:1401](../tracks/10-ml/ml-05-neural-networks-embeddings.html?plain=1#L1401), [1427](../tracks/10-ml/ml-05-neural-networks-embeddings.html?plain=1#L1427); [ml-02:1323](../tracks/10-ml/ml-02-boosted-trees.html?plain=1#L1323) | low | M | confirmed |

### Quizzes (26)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| 04-streaming-01 | Correct answer is almost always the second option | [stream-01:3448](../tracks/04-streaming/stream-01-kafka-log.html?plain=1#L3448); [stream-02:2781](../tracks/04-streaming/stream-02-pubsub-kinesis-eventhubs.html?plain=1#L2781); [stream-03:3465](../tracks/04-streaming/stream-03-watermarks.html?plain=1#L3465) | high | S | confirmed |
| 05-oltp-01 | Spanner and Bigtable quizzes are 5 of 6 option B | [oltp-01:2757](../tracks/05-oltp/oltp-01-spanner.html?plain=1#L2757); [oltp-02:2869](../tracks/05-oltp/oltp-02-bigtable.html?plain=1#L2869) | high | S | confirmed |
| 06-orchestration-01 | orch-02 quiz: 5 of 6 correct answers are B | [orch-02:2431](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html?plain=1#L2431) | high | S | confirmed |
| 07-governance-01 | Answer positions are fixed and patterned | [gov-01:2383](../tracks/07-governance/gov-01-catalogs.html?plain=1#L2383); [gov-02:2822](../tracks/07-governance/gov-02-lineage.html?plain=1#L2822); [gov-03:2971](../tracks/07-governance/gov-03-quality-contracts.html?plain=1#L2971) | high | S | confirmed |
| 01-storage-05-quiz-no-decision | Choosing a format or write mode is never graded | [storage-05](../tracks/01-storage/storage-05-table-formats-compared.html) | medium | S | confirmed |
| 03-query-05 | One of three core scenes (storage and retention) has no quiz item | [query-02:2924](../tracks/03-query/query-02-snowflake.html?plain=1#L2924) | medium | S | confirmed |
| 03-query-06 | Single-writer limit is never quizzed | [query-05:3253](../tracks/03-query/query-05-duckdb.html?plain=1#L3253) | medium | S | confirmed |
| 03-query-07 | Distractors are guessable and length hints at the answer | [query-01:3185](../tracks/03-query/query-01-bigquery.html?plain=1#L3185) | medium | S | confirmed |
| 04-streaming-06 | Epoch fencing and sendOffsetsToTransaction are never tested | [stream-04:3075](../tracks/04-streaming/stream-04-exactly-once.html?plain=1#L3075) | medium | S | confirmed |
| 06-orchestration-04 | Two of three orch-03 story beats barely tested | [orch-03:2848](../tracks/06-orchestration/orch-03-dbt.html?plain=1#L2848) | medium | S | confirmed |
| 07-governance-07 | Quiz tests trivia, not START-without-COMPLETE or fail-open loss | [gov-02:2813](../tracks/07-governance/gov-02-lineage.html?plain=1#L2813) | medium | S | confirmed |
| 07-governance-08 | Joke distractors; three taught traps untested | [gov-03:2961](../tracks/07-governance/gov-03-quality-contracts.html?plain=1#L2961) | medium | S | confirmed |
| 08-backend-03 | Quiz skips retry behaviour under load | [be-01:1147](../tracks/08-backend/be-01-http-api.html?plain=1#L1147) | medium | S | confirmed |
| 08-backend-04 | Isolation levels, write skew and injection not checked | [be-03:1143](../tracks/08-backend/be-03-data-access.html?plain=1#L1143) | medium | S | confirmed |
| 08-backend-05 | CSRF, XSS, CORS and token renewal not checked | [be-05:1196](../tracks/08-backend/be-05-app-auth.html?plain=1#L1196) | medium | S | confirmed |
| 09-cloud-04 | State locking, force-unlock and secrets in state not quizzed | [cloud-06:1120](../tracks/09-cloud/cloud-06-infrastructure-as-code.html?plain=1#L1120) | medium | S | confirmed |
| 10-ml-3 | Densest new concepts (embeddings, ANN) get the thinnest quiz | [ml-05:1154](../tracks/10-ml/ml-05-neural-networks-embeddings.html?plain=1#L1154) | medium | S | confirmed |
| 11-genai-8 | Central RAG lesson has only 4 quiz items | [genai-02:1146](../tracks/11-genai/genai-02-rag.html?plain=1#L1146) | medium | S | confirmed |
| journey-09 | No hints and no link back after a wrong answer | [storage-04](../tracks/01-storage/storage-04-delta-lake-log.html) | medium | S | confirmed |
| 01-storage-quiz-length-position-cue | Longest option is correct in 39 of 42 questions; D is correct only twice | [storage-01](../tracks/01-storage/storage-01-object-storage.html); [storage-04:1999](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L1999) | high | M | confirmed |
| 02-engines-02 | Option B scores full marks on engines-06 and nearly so across the track | [engines-06:2735](../tracks/02-engines/engines-06-managed-spark.html?plain=1#L2735) | high | M | confirmed |
| 05-oltp-09 | Spanner quiz skips cross-split 2PC and interleaved tables | [oltp-01:2758](../tracks/05-oltp/oltp-01-spanner.html?plain=1#L2758) | low | S | confirmed |
| 06-orchestration-11 | Weak distractors; late-arriving dimension changes untested | [orch-04:1156](../tracks/06-orchestration/orch-04-data-modelling.html?plain=1#L1156) | low | S | confirmed |
| 09-cloud-08 | IAM foundation lesson has the thinnest quiz; no 403 diagnosis | [cloud-01:1152](../tracks/09-cloud/cloud-01-iam.html?plain=1#L1152) | low | S | confirmed |
| 11-genai-11 | Serving lesson needs two more interview questions | [genai-03:1440](../tracks/11-genai/genai-03-llm-serving.html?plain=1#L1440) | low | S | confirmed |
| 12-fde-5 | Correct answer is the longest in 40-42 of 68 questions; weak distractors | [fde-01](../tracks/12-fde/fde-01-discovery.html) | medium | M | confirmed |

### Flow and UX (26)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| 01-storage-no-prerequisites | No "read this first" on lessons that assume earlier ideas | [storage-03](../tracks/01-storage/storage-03-iceberg-deep-dive.html) | medium | S | confirmed |
| 02-engines-07 | Prerequisites known to the chat data but not shown | [engines-02](../tracks/02-engines/engines-02-spark-shuffle-memory.html) | medium | S | confirmed |
| 03-query-08 | No stated prerequisites in the track | [query-01](../tracks/03-query/query-01-bigquery.html) | medium | S | confirmed |
| 05-oltp-06 | Cosmos lab code walkthrough has no line notes | [oltp-04:2615](../tracks/05-oltp/oltp-04-cosmosdb.html?plain=1#L2615) | medium | S | confirmed |
| 06-orchestration-05 | orch-02 and orch-03 never ask for a guess first | [orch-02](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html); [orch-03](../tracks/06-orchestration/orch-03-dbt.html) | medium | S | confirmed |
| 09-cloud-03 | Title and file numbers contradict the reading order | [cloud-06:978](../tracks/09-cloud/cloud-06-infrastructure-as-code.html?plain=1#L978); [cloud-05:1020](../tracks/09-cloud/cloud-05-secure-delivery.html?plain=1#L1020) | medium | S | confirmed |
| 09-cloud-07 | No lesson says what it assumes | [cloud-01:998](../tracks/09-cloud/cloud-01-iam.html?plain=1#L998) | medium | S | confirmed |
| 10-ml-7 | Prerequisites and reading order inconsistent | [ml-03:939](../tracks/10-ml/ml-03-feature-stores.html?plain=1#L939); [ml-05:1505](../tracks/10-ml/ml-05-neural-networks-embeddings.html?plain=1#L1505) | medium | S | unverified |
| 11-genai-10 | No prerequisites or reading order for search arrivals | [genai-01](../tracks/11-genai/genai-01-vector-indexes.html) | medium | S | confirmed |
| 12-fde-4 | Each page offers two different "next" lessons | [fde-01:1433](../tracks/12-fde/fde-01-discovery.html?plain=1#L1433); [fde-02:1426](../tracks/12-fde/fde-02-agent-app.html?plain=1#L1426) | medium | S | confirmed |
| journey-07 | A stray arrow key leaves the lesson; position not saved | [be-01:2201](../tracks/08-backend/be-01-http-api.html?plain=1#L2201) | medium | S | confirmed |
| journey-12 | First visit has many entry points and no level or goal question | [index](../index.html) | medium | S | unverified |
| shell-04 | No Open Graph or canonical tags | [index:1](../index.html?plain=1#L1) | medium | S | confirmed |
| journey-01 | Opening a lesson marks it read | [be-01:2179](../tracks/08-backend/be-01-http-api.html?plain=1#L2179); [index:826](../index.html?plain=1#L826) | high | M | confirmed |
| journey-06 | A chosen route is lost on the first lesson | [index:739](../index.html?plain=1#L739) | high | M | confirmed |
| journey-08 | Chat does not know the learner's position | [index:2566](../index.html?plain=1#L2566) | high | M | confirmed |
| 01-storage-read-next-gaps | End block does not point forward (04 never leads to 05) | [storage-04](../tracks/01-storage/storage-04-delta-lake-log.html) | low | S | confirmed |
| 04-streaming-10 | Prerequisites and next lesson not stated | [stream-04:730](../tracks/04-streaming/stream-04-exactly-once.html?plain=1#L730) | low | S | unverified |
| 05-oltp-08 | Prerequisites not shown | [oltp-01:3346](../tracks/05-oltp/oltp-01-spanner.html?plain=1#L3346) | low | S | confirmed |
| 06-orchestration-10 | No prerequisites or track rationale | [orch-04](../tracks/06-orchestration/orch-04-data-modelling.html) | low | S | confirmed |
| 08-backend-08 | No entry prerequisites stated | [be-01:1444](../tracks/08-backend/be-01-http-api.html?plain=1#L1444) | low | S | confirmed |
| 11-genai-12 | Sims can be dragged without committing to a guess (lessons 01, 04, 05) | [genai-01](../tracks/11-genai/genai-01-vector-indexes.html); [genai-04](../tracks/11-genai/genai-04-agents.html); [genai-05](../tracks/11-genai/genai-05-platforms.html) | low | S | unverified |
| 04-streaming-04 | Back-half beats reveal outcomes without asking for a guess | [stream-03](../tracks/04-streaming/stream-03-watermarks.html); [stream-04](../tracks/04-streaming/stream-04-exactly-once.html); [stream-05](../tracks/04-streaming/stream-05-cdc.html) | medium | M | confirmed |
| journey-05 | No spaced review or recap loop | [index](../index.html) | medium | M | confirmed |
| shell-08 | A visit counts as progress; no quiz-based completion | [index:1218](../index.html?plain=1#L1218) | medium | M | confirmed |
| shell-09 | Search is home-only, no section links or typo tolerance | [index:940](../index.html?plain=1#L940) | medium | M | confirmed |

### Learner data (15)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| journey-11 | Stored chat and typed values cannot be exported or deleted | [index](../index.html) | medium | S | confirmed |
| 02-engines-03 | No learning signal survives a reload | [engines-01](../tracks/02-engines/engines-01-spark-internals.html) | high | M | confirmed |
| 03-query-02 | Quiz, predict and mission results not stored or emitted | [query-01:3236](../tracks/03-query/query-01-bigquery.html?plain=1#L3236) | high | M | confirmed |
| 05-oltp-03 | A lesson counts as read on load; nothing else is saved | [oltp-01:2791](../tracks/05-oltp/oltp-01-spanner.html?plain=1#L2791) | high | M | confirmed |
| 07-governance-02 | Predict, quiz and mission results are lost | [gov-01:2393](../tracks/07-governance/gov-01-catalogs.html?plain=1#L2393) | high | M | confirmed |
| 08-backend-01 | Predict, sim and mission actions are never saved | [be-01:1662](../tracks/08-backend/be-01-http-api.html?plain=1#L1662), [2179](../tracks/08-backend/be-01-http-api.html?plain=1#L2179) | high | M | confirmed |
| 09-cloud-01 | Predict, quiz and mission results never persisted | [cloud-01:1001](../tracks/09-cloud/cloud-01-iam.html?plain=1#L1001), [2075](../tracks/09-cloud/cloud-01-iam.html?plain=1#L2075) | high | M | confirmed |
| 10-ml-1 | Quiz, gate guesses and missions are not stored | [ml-01:3045](../tracks/10-ml/ml-01-how-models-learn.html?plain=1#L3045) | high | M | confirmed |
| 11-genai-2 | Attempts and replays exist only in the DOM | [genai-05:1315](../tracks/11-genai/genai-05-platforms.html?plain=1#L1315) | high | M | confirmed |
| journey-02 | Quiz answers and scores are discarded | [be-01](../tracks/08-backend/be-01-http-api.html) | high | M | confirmed |
| 01-storage-learner-model-hooks | Quiz, mission and sim actions are lost on reload | [storage-04](../tracks/01-storage/storage-04-delta-lake-log.html) | medium | M | confirmed |
| 04-streaming-08 | Interactions are not saved or emitted | [stream-01](../tracks/04-streaming/stream-01-kafka-log.html) | medium | M | confirmed |
| 06-orchestration-08 | Trackable signals exist in all four lessons but are not saved | [orch-01:1040](../tracks/06-orchestration/orch-01-airflow.html?plain=1#L1040) | medium | M | confirmed |
| 12-fde-6 | Predictions, missions and worksheet text are lost | [fde-01:1658](../tracks/12-fde/fde-01-discovery.html?plain=1#L1658) | medium | M | confirmed |
| journey-03 | Predict guesses and sim exploration are discarded | [be-01](../tracks/08-backend/be-01-http-api.html) | medium | M | confirmed |

### Storytelling (17)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| story-08 | Pilot candidate, Storage: the vanished-orders mystery | [storage-04:956](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L956) | high | S | confirmed |
| story-10 | Pilot candidate, GenAI: a good silent failure is buried below the hero | [genai-01:818](../tracks/11-genai/genai-01-vector-indexes.html?plain=1#L818) | high | S | confirmed |
| 02-engines-06 | engines-05 has no opening incident, team or deadline | [engines-05:669](../tracks/02-engines/engines-05-vectorized-engines.html?plain=1#L669) | medium | S | confirmed |
| 07-governance-06 | gov-01 hook has no scale, consequence or deadline | [gov-01:826](../tracks/07-governance/gov-01-catalogs.html?plain=1#L826) | medium | S | confirmed |
| story-03 | "Priya" means two people in the recurring company | [fde-11:1041](../tracks/12-fde/fde-11-front-end.html?plain=1#L1041) | medium | S | confirmed |
| story-06 | A motion library would fight the beat players and add weight | [lbv:102](lb-visuals.md?plain=1#L102) | medium | S | confirmed |
| story-09 | Pilot candidate, Engines: deadline and money at stake | [engines-06](../tracks/02-engines/engines-06-managed-spark.html) | medium | S | confirmed |
| 04-streaming-03 | stream-03, 04, 05 still have no team, stakes or 3-beat story up front | [stream-04:713](../tracks/04-streaming/stream-04-exactly-once.html?plain=1#L713); [stream-03:683](../tracks/04-streaming/stream-03-watermarks.html?plain=1#L683); [stream-05:869](../tracks/04-streaming/stream-05-cdc.html?plain=1#L869) | high | M | confirmed |
| journey-04 | No end-of-lesson card | [be-01:2174](../tracks/08-backend/be-01-http-api.html?plain=1#L2174) | high | M | confirmed |
| story-02 | Many lessons still open with a definition | [storage-02](../tracks/01-storage/storage-02-parquet-internals.html) | high | M | confirmed |
| 02-engines-08 | One "nightly job" has very different sizes and durations | [engines-06:622](../tracks/02-engines/engines-06-managed-spark.html?plain=1#L622), [661](../tracks/02-engines/engines-06-managed-spark.html?plain=1#L661), [1166](../tracks/02-engines/engines-06-managed-spark.html?plain=1#L1166) | low | S | confirmed |
| 06-orchestration-03 | Followed job changes scenario by cloud; beats do not connect | [orch-02:810](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html?plain=1#L810), [835](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html?plain=1#L835), [1246](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html?plain=1#L1246) | medium | M | confirmed |
| 07-governance-05 | Opening incident and traced cause do not match | [gov-02:892](../tracks/07-governance/gov-02-lineage.html?plain=1#L892), [1046](../tracks/07-governance/gov-02-lineage.html?plain=1#L1046), [1397](../tracks/07-governance/gov-02-lineage.html?plain=1#L1397) | medium | M | confirmed |
| 11-genai-3 | genai-05 hook has no person, consequence or deadline | [genai-05:878](../tracks/11-genai/genai-05-platforms.html?plain=1#L878) | medium | M | confirmed |
| 11-genai-9 | genai-07 and 08 open with a generic problem, no consequence | [genai-07:995](../tracks/11-genai/genai-07-fine-tuning.html?plain=1#L995); [genai-08:906](../tracks/11-genai/genai-08-llm-evals.html?plain=1#L906) | medium | M | confirmed |
| story-07 | Engines lessons share one job but never say so | [engines-01:634](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L634); [engines-06:622](../tracks/02-engines/engines-06-managed-spark.html?plain=1#L622) | medium | M | confirmed |
| story-01 | Landing promises one system across tracks; lessons each invent their own | [index:507](../index.html?plain=1#L507), [547](../index.html?plain=1#L547) | high | L | confirmed |

### Simulators (10)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| 01-storage-04-sim-no-race | The headline failure (two writers, one N.json) is a replay; the learner cannot cause it | [storage-04:666](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L666), [958](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L958) | high | M | confirmed |
| 06-orchestration-02 | Main sim is a calculator with nothing to break or guess | [orch-02:951](../tracks/06-orchestration/orch-02-adf-glue-datafusion.html?plain=1#L951) | high | M | confirmed |
| 01-storage-03-sim-no-maintenance-break | Orphan cleanup and snapshot expiry mistakes are replay only | [storage-03:547](../tracks/01-storage/storage-03-iceberg-deep-dive.html?plain=1#L547), [611](../tracks/01-storage/storage-03-iceberg-deep-dive.html?plain=1#L611), [1070](../tracks/01-storage/storage-03-iceberg-deep-dive.html?plain=1#L1070) | medium | M | confirmed |
| 03-query-09 | Slot simulator has no break-then-fix mission | [query-01:893](../tracks/03-query/query-01-bigquery.html?plain=1#L893) | medium | M | confirmed |
| 07-governance-10 | Sim cannot reproduce "main moved" and other taught failures | [gov-03:946](../tracks/07-governance/gov-03-quality-contracts.html?plain=1#L946), [1003](../tracks/07-governance/gov-03-quality-contracts.html?plain=1#L1003) | medium | M | confirmed |
| 08-backend-02 | Sim cannot reproduce the sender-side failure (commit, then lost or duplicate publish) | [be-04:1137](../tracks/08-backend/be-04-queues-streaming.html?plain=1#L1137), [1195](../tracks/08-backend/be-04-queues-streaming.html?plain=1#L1195) | medium | M | unverified |
| 09-cloud-06 | OIDC sim shows a remaining hole but offers no way to close it | [cloud-02:1153](../tracks/09-cloud/cloud-02-workload-identity.html?plain=1#L1153) | medium | M | confirmed |
| 10-ml-4 | Mixing old and new vectors is a setting, not a failure the learner meets | [ml-05:1186](../tracks/10-ml/ml-05-neural-networks-embeddings.html?plain=1#L1186), [1466](../tracks/10-ml/ml-05-neural-networks-embeddings.html?plain=1#L1466) | medium | M | confirmed |
| 10-ml-5 | No case where rolling back the model does not fix it | [ml-04:1061](../tracks/10-ml/ml-04-mlops-drift.html?plain=1#L1061), [1362](../tracks/10-ml/ml-04-mlops-drift.html?plain=1#L1362) | medium | M | confirmed |
| 11-genai-5 | Tenant-filter failure cannot be reproduced in the main sim | [genai-01:973](../tracks/11-genai/genai-01-vector-indexes.html?plain=1#L973), [1011](../tracks/11-genai/genai-01-vector-indexes.html?plain=1#L1011) | medium | M | unverified |

### Content gaps (6)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| 07-governance-03 | The lab never shows the catalog vending or refusing a token | [gov-01:1077](../tracks/07-governance/gov-01-catalogs.html?plain=1#L1077), [1147](../tracks/07-governance/gov-01-catalogs.html?plain=1#L1147) | high | M | confirmed |
| 04-streaming-09 | CDC lesson omits source schema change and the outbox pattern | [stream-05:3198](../tracks/04-streaming/stream-05-cdc.html?plain=1#L3198) | medium | M | confirmed |
| 05-oltp-07 | No exercise where the learner picks a database for a workload | [oltp-05:1247](../tracks/05-oltp/oltp-05-alloydb-aurora.html?plain=1#L1247) | medium | M | confirmed |
| 09-cloud-05 | Authoring notes ("not re-checked") inside comparison tables | [cloud-01:1209](../tracks/09-cloud/cloud-01-iam.html?plain=1#L1209); [cloud-02:1242](../tracks/09-cloud/cloud-02-workload-identity.html?plain=1#L1242); [cloud-03:1225](../tracks/09-cloud/cloud-03-networking.html?plain=1#L1225); [cloud-04:1222](../tracks/09-cloud/cloud-04-private-access.html?plain=1#L1222) | medium | M | confirmed |
| 04-streaming-02 | Consumer groups and rebalancing are not taught | [stream-01:1438](../tracks/04-streaming/stream-01-kafka-log.html?plain=1#L1438) | high | L | confirmed |
| 12-fde-1 | Eight labs need an fde-capstone folder that is not in the repo or site | [fde-01:1308](../tracks/12-fde/fde-01-discovery.html?plain=1#L1308); [fde-02:1281](../tracks/12-fde/fde-02-agent-app.html?plain=1#L1281); [fde-03:1313](../tracks/12-fde/fde-03-connect-data.html?plain=1#L1313); [fde-04:1334](../tracks/12-fde/fde-04-secure-agents.html?plain=1#L1334); [fde-05:1283](../tracks/12-fde/fde-05-evaluate-optimize.html?plain=1#L1283); [fde-06:1287](../tracks/12-fde/fde-06-ship-operate.html?plain=1#L1287); [fde-07:1317](../tracks/12-fde/fde-07-land-it.html?plain=1#L1317); [fde-08:1290](../tracks/12-fde/fde-08-capstone.html?plain=1#L1290) | high | L | confirmed |

### Accessibility and mobile (4)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| shell-01 | Arrow keys and "h" navigate away while a button or link has focus | [index:1229](../index.html?plain=1#L1229) | high | S | confirmed |
| shell-02 | Focus ring #f59e0b is 2.15:1 on 74 of 76 pages | [index](../index.html) | medium | S | confirmed |
| shell-03 | No skip link | [index:536](../index.html?plain=1#L536) | medium | S | confirmed |
| 02-engines-05 | Figure text still tiny on phones (partly fixed) | [engines-01:71](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L71), [703](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L703), [1042](../tracks/02-engines/engines-01-spark-internals.html?plain=1#L1042) | medium | M | confirmed |

### Performance (3)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| journey-10 | One weak question can download 1.4 MB gzip on a phone | [index:2566](../index.html?plain=1#L2566) | medium | M | confirmed |
| shell-07 | First course-wide chat question downloads a 4.8 MB corpus | [index:2566](../index.html?plain=1#L2566) | medium | M | confirmed |
| shell-06 | CSS, nav and chat engine inlined in every page (about 155 KB gzip per lesson) | [index](../index.html); [stream-03](../tracks/04-streaming/stream-03-watermarks.html) | medium | L | confirmed |

### Video opportunities (2)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| 07-governance-04 | Video candidate: engines apply policy, but a vended token reads whole files | [gov-01:858](../tracks/07-governance/gov-01-catalogs.html?plain=1#L858) | medium | M | unverified |
| 06-orchestration-09 | Video candidate: the scheduler gate (pools, limits, slots) | [orch-01:1037](../tracks/06-orchestration/orch-01-airflow.html?plain=1#L1037), [1213](../tracks/06-orchestration/orch-01-airflow.html?plain=1#L1213) | medium | L | confirmed |

### Tooling and other (3)

| ID | Finding | Evidence | Impact | Effort | Status |
|---|---|---|---|---|---|
| 12-fde-3 | Link checker never checks relative links with a path | [build:24](../scripts/build.sh?plain=1#L24) | medium | S | confirmed |
| shell-10 | Lesson titles and counts are maintained by hand | [index:750](../index.html?plain=1#L750) | medium | M | confirmed |
| shell-11 | CI misses broken CSS/image refs, anchors, HTML, a11y and size | [build:24](../scripts/build.sh?plain=1#L24) | low | M | confirmed |

## 4. Phase 2 spec: learner model and ML

### Principles

Everything runs and stays in the browser. No account, no PII, no free text in learner records, no new runtime CDN. `username.github.io` shares one origin across a user's Pages sites, so every key is prefixed `lb:v1:`. Safari can delete script-written storage after seven days without a visit ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)), so export and import are part of the first release.

### Data model (localStorage)

| Key | Value | Notes |
|---|---|---|
| `lb:v1:meta` | `{schema, created, updated}` | drives migrations |
| `lb:v1:lesson` | `slug -> {opened, furthestSection, done, t}` | `edu-seen` migrates to `opened`, not `done` |
| `lb:v1:cards` | `slug:hash(question) -> {stability, difficulty, due, reps, lapses, last}` | FNV-1a hash of question text; quiz items have no id (`q,o,a,why,s,at,t` only; `t` is the section that teaches the answer, -1 for none), and a text hash survives option shuffling |
| `lb:v1:skill` | `slug -> {p, evidence, weakSection}` | lesson-level mastery |
| `lb:v1:log` | ring buffer of about 2,000 `[t, type, slug, itemKey, value]` | capped |
| `lb:v1:prefs` | `{route, analyticsOptOut}` | |

Estimated total under 250 KB. All reads and writes go through one small module that tolerates blocked or full storage.

Event types: `quiz_answer`, `predict`, `sim_touch`, `mission_won`, `sim_fail_reached`, `sim_fixed`, `lab_open`, `section_seen`, `lesson_done`, `hint_used`. Capture them with delegated listeners on existing controls (`[data-p]`, `[data-lbv=predict]`, `.simctl`, `.xopt`). There are at least four quiz renderers (`Story.quiz` covers 32 pages), so each needs a test.

### Algorithms and why

| Need | Choice | Reasoning |
|---|---|---|
| Spaced review | FSRS via [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) 6.0.1 (MIT, about 12 KB, 5 KB gzip), one vendored pinned file, default parameters, retention target 0.9. Wrong = Again, right = Good. Same-day repeats are not fresh evidence. | Small and maintained. Caveat: in [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark) (9,999 Anki collections) the FSRS-6 result (log loss 0.346, AUC 0.703, against 0.337 / 0.700 for a moving average) is with fitted parameters, so it is not proof that defaults are better here. |
| Fallback | [SM-2](https://super-memory.org/english/ol/sm2.htm): intervals 1, 6, then I x EF; EF' = EF + (0.1 - (5-q)(0.08 + (5-q) x 0.02)), floor 1.3 | If vendoring is rejected. |
| Mastery | Bayesian Knowledge Tracing, about 20 lines of own code: prior 0.3, slip 0.1, guess 0.25, learn 0.15 ([parameter guidance](https://learninganalytics.upenn.edu/MOOT/slides/W004V005.pdf), [pyBKT](https://github.com/CAHLR/pyBKT)) | Works for one learner. From 0.3, correct answers give 0.67, 0.90, 0.97; one wrong answer gives 0.20. |
| Labels | "practised", "shaky", "solid" (solid: p >= 0.85 with at least 2 different items) | No false precision. |
| Unit | Lesson, keeping the section of a missed question as the weak spot | Sections have too few items. |
| Evidence | Quiz answers and mission wins count. Hinted answers and pre-teaching predict guesses do not. | A guess made before teaching says nothing about mastery. |
| Not used: Elo / IRT | | One learner cannot calibrate item difficulty ([Pelanek](https://www.fi.muni.cz/~xpelanek/publications/CAE-elo.pdf)). |
| Not used yet: embeddings | | [transformers.js](https://github.com/huggingface/transformers.js/releases) with [MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2) costs about 171 KB JS, 3.7-6.6 MB WASM and a 23 MB model. Revisit only if it beats lexical search Hit@3 by 10 points on 100 labelled questions; then opt-in, self-hosted, in a Web Worker. |

The starting parameters are choices to be checked against on-device results, not measured values.

### Features

1. Next-lesson recommendation with the reason shown, in this order: due reviews; unfinished lesson; missing prerequisite (small hand-written map); next step on the saved route; next unread (existing `nextPage()`, [index.html:827](../index.html?plain=1#L827)).
2. Review block on the home page: up to 10 due cards, from a question bank generated at build time and loaded only when opened.
3. End-of-lesson card: score, missed points with links, next step.
4. Hints: a button built from the question's `at` / `s` fields plus "Show me where". It never reveals the answer.
5. "Your data" panel: view, export, import, delete (includes chat history).
6. One "Before this" strip per lesson, from the same prerequisite map.

### Chat bot upgrade

Shipped in v1.8.0, except MiniSearch, which was not needed. The plan was:

- Pass the learner's position, `{section, missedQuestion}`, to `askEngine` ([index.html:2566](../index.html?plain=1#L2566)); add the chips "Explain this section" and "Hint for the question I missed".
- Move the inlined engine (about 98 KB) into one deferred file.
- Split `assets/ask-course.js` (4.8 MB, 1.44 MB gzip) into a manifest (about 310 KB) and per-track shards, loaded on demand.
- MiniSearch 7.2.0 ([npm](https://www.npmjs.com/package/minisearch), about 6 KB) only if it replaces existing search code and simplifies it.

### Delivery of shared code

Pages are self-contained today, so first add a script in `scripts/` that stamps a shared script tag into every page, with a `--check` mode wired into `build.sh`. Files stay flat in `assets/` because the build copies `assets/*` without subfolders.

### Analytics option (needs owner approval)

Default: none. If approved: [GoatCounter](https://www.goatcounter.com/) (about 3.5 KB, free hosted tier for reasonable public use, aggregate counts, [custom events](https://www.goatcounter.com/help/events)).

| Option | Script size | Cost | Custom events |
|---|---|---|---|
| GoatCounter | 3.5 KB | free for reasonable public use | yes |
| [Plausible](https://plausible.io/#pricing) | 1.3 KB | from $9 / month, EU hosted | yes |
| [Umami](https://umami.is/pricing) | 4.3 KB | free cloud to 100k events (1 site, 6 months) or self-host | yes |
| [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/) | 10.3 KB | free | no |

Events allowed: quiz completed (per lesson), review started, next-step recommendation clicked. No mastery data, no question text, no identifiers. Ship with a privacy note, an opt-out and the delete button. Cookieless does not automatically mean consent-free ([EDPB Guidelines 2/2023](https://edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf), paras 44 and 53); see also [CNIL](https://www.cnil.fr/fr/cookies-solutions-pour-les-outils-de-mesure-daudience) and the [UK DUAA 2025 exception](https://www.onetrust.com/blog/uk-duaa-implementation-practical-changes-for-consent-cookies-and-compliance/). The local learner model is likely "strictly necessary" for a feature the learner uses; that is our reading, not legal advice. Per-person retention cannot be measured this way.

### Metrics and how they are measured

| Metric | Where | Target (suggested, not a benchmark) |
|---|---|---|
| Export then import restores the same state | unit test in CI | exact |
| Quiz lint: correct option position and length | CI | no position above 40% per track; correct option longest in under 40% |
| Lighthouse performance, mobile, sample of pages | CI or manual, baseline first | at least 90 |
| Added JavaScript per lesson | CI size check | about 30 KB gzip or less |
| Chat retrieval Hit@3 on 100 labelled questions | dev script | not lower than today |
| First-try correct rate, due-review recall | on device, "Your data" panel | recall near 90% |
| Mastery model log loss against a running average | offline on an exported log | lower |
| Quiz completion, review starts, recommendation clicks | analytics, only if approved | baseline first |

### Acceptance criteria

- Works with storage blocked or full; lessons never break.
- No network request is added by the learner model.
- Old `edu-seen` progress is kept as "opened".
- Recommendation always shows its reason; a new visitor gets a sensible default.
- Export, import and delete work; delete removes every `lb:v1:` key and chat history.
- All four quiz renderers record answers (tests).
- Chat corpus is no longer downloaded whole for a question about the current track.
- Keyboard operable, reduced motion respected, Lighthouse target met.

## 5. Phase 3 spec: storytelling

Status: the three pilots shipped in 1.6.0. The other nine stops and the home page lift shipped in 1.7.0, so order 4217 now has all twelve. The spec below is the pilot spec, kept as written. Still open: chat indexing of the story sections, and checks at phone widths, in print, without JavaScript and with a screen reader on the new pages. CI now runs mobile Lighthouse (`scripts/lighthouse.mjs`) on the home page and the storage-04, engines-06 and genai-01 lessons, median of three runs, 90 minimum: accessibility and best practices block the deploy (as does any failing accessibility audit), performance only warns. No other page is measured.

### Narrative frame

- Company: Kestrel Lifts (invented, already used in the FDE track). Thread: order 4217, 129.00, already the example on the home page ([index.html:507](../index.html?plain=1#L507), [index.html:994](../index.html?plain=1#L994)).
- Each pilot hero gets a short "where you are at Kestrel" strip: which team, what broke, link to the previous stop.
- Stakes climb across stops: a wrong number, then a missed deadline and a bill, then harm to a customer.
- Rename only the pilots first. Real public incidents stay separate and labelled as real. Composite scenarios are labelled as composites.
- Fix the double use of "Priya" ([fde-11:1041](../tracks/12-fde/fde-11-front-end.html?plain=1#L1041)).

Each pilot follows: incident, guess, investigate, explain, fix, prevent.

### Three pilot lessons

| Area | Lesson | Story | Prerequisite fixes in the same PR |
|---|---|---|---|
| Storage | [storage-04 Delta log](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L956) | 4217 is one of the vanished orders. Timeline normal / broke / fix, then predict "which commit won?" | Delta 4.5 claim; add a second writer and commit-mechanism toggle to the simulator |
| Engines | [engines-06 managed Spark](../tracks/02-engines/engines-06-managed-spark.html) | Kestrel's revenue job is due 06:00: who waits, and what deadline and bill each platform gives | all-B quiz; mismatched job sizes |
| GenAI | [genai-01 vector indexes](../tracks/11-genai/genai-01-vector-indexes.html?plain=1#L818) | A small customer asks "how do I change my password?" and gets a shrug while dashboards stay green. Predict why; pay off in the filtered-search part | move the hook into the hero; tenant filter in the main simulator |

The prior audit chose engines-06, 01 and 04 as visual-rework pilots. The story pilots differ because one per area is wanted; engines-06 is in both.

### Motion approach

- No GSAP or Motion library. They would compete with the existing beat players.
- Use the existing `lbv-*` patterns ([lb-visuals.md](lb-visuals.md?plain=1#L102)); add one opt-in `data-reveal` on `lbv-timeline` (IntersectionObserver or CSS `animation-timeline`), opacity only, visible by default, off under reduced motion.
- No scroll pinning on beats, simulators, knobs, predicts or quizzes.
- Timeline: 4 to 8 events, `data-phase` normal / broke / fix, about 30 words each.

### Performance and accessibility budget

Lighthouse performance at least 90; reveal code at most 2 KB gzip; at most 10 KB gzip of new markup per pilot; no new network requests; CLS below 0.1; LCP below 2.5 s; SVG text at least 12 px at 343 px width; controls at least 44 px; printing shows everything.

### Acceptance criteria

- A reader can state who is affected, what broke and what is at stake from the first screen on a phone.
- One guess is asked before the explanation in each pilot.
- Order 4217 or Kestrel appears in all three, and each links to the previous stop.
- Budget above met; no regressions in existing sims and quizzes; page readable with JavaScript off where it is today.

## 6. Phase 4 spec: video

### Stack

| Tool | Verdict | Reason |
|---|---|---|
| [HyperFrames](https://github.com/heygen-com/hyperframes) | chosen | Apache-2.0; scenes are plain HTML, CSS and JS like the site; has a three.js path. Risk: young project, so pin the version (0.10.59). Needs Node 22.19+ and ffmpeg. Set `HYPERFRAMES_NO_TELEMETRY` or `DO_NOT_TRACK` ([CLI docs](https://hyperframes.heygen.com/packages/cli)). |
| [Remotion](https://www.remotion.dev/docs/license) | runner-up | Mature, good [three support](https://www.remotion.dev/docs/three), but source-available: free for individuals and organisations of up to 3 employees, paid above that. |
| [Motion Canvas](https://github.com/motion-canvas/motion-canvas) | no | Weaker fit for this HTML and 3D workflow. |

Check licence text and prices at the source before adopting; they were read through a summarising tool.

### Pilot A: Storage track trailer, 30 s, 720p30

| Time | Shot | On screen and narration |
|---|---|---|
| 0-4 s | Title over the order 4217 ticket | "One order. Where does it actually live?" |
| 4-9 s | 3D flyover starts | Camera passes over object-store buckets (storage-01) |
| 9-13 s | 3D flyover | Dives into a Parquet file: row groups and column chunks (storage-02) |
| 13-18 s | 3D flyover | Climbs the Iceberg metadata tree (storage-03) |
| 18-22 s | 3D flyover | Follows numbered `_delta_log` commit files (storage-04); one order block disappears |
| 22-26 s | 3D flyover, pull back | Formats side by side, then small files merging (storage-05, 06) |
| 26-30 s | End card | "Seven lessons. Find out where 4217 went." |

3D rules: camera on a `THREE.CatmullRomCurve3`, position computed only from timeline time (`hf-seek`), no `Math.random` or wall clock, flat materials, original geometry.

### Pilot B: storage-04 explainer, about 60 s, "Which commit won?"

| Time | Shot | On screen and narration |
|---|---|---|
| 0-6 s | Two green job ticks, then a missing row | Both jobs report success; 0.3% of orders are gone ([storage-04:529](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L529)) |
| 6-16 s | `_delta_log` as numbered files | A commit is the creation of the next numbered JSON file |
| 16-28 s | Two writers side by side | Both read the same version and both prepare the next one |
| 28-36 s | Both PUTs return 200 | Storage that is not told to refuse overwrites keeps only the last write |
| 36-40 s | Pause card | "Which commit won? Guess now." |
| 40-48 s | Loser's Parquet files greyed out | The data files exist, but the log no longer refers to them |
| 48-60 s | Three fix cards | One shared commit service, or S3 conditional writes, or a catalog. Stop the second writer and re-run lost batches. Never mix LogStores. |

Match every claim to the lesson text ([storage-04:956](../tracks/01-storage/storage-04-delta-lake-log.html?plain=1#L956)) after its Delta 4.5 fix.

### Files and hosting

- Sources in `video/` (not copied by the build); master renders are not committed; commit final encodes only. No Git LFS (Pages does not serve it).
- Flat files in `assets/`, for example `vid-storage-trailer.av1.mp4`, `.h264.mp4`, `.jpg`, `.en.vtt`.
- Each file under 5 MB: about 1.3 Mbps for 30 s, 670 kbps for 60 s, 440 kbps for 90 s. Pages limits: 1 GB site, 100 GB per month ([limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)). If exceeded later, Cloudflare R2 ([pricing](https://developers.cloudflare.com/r2/pricing/), needs a custom domain).
- Extend `check_links.py` to cover video, poster and caption references.

```sh
ffmpeg -i master.mp4 -c:v libsvtav1 -preset 6 -crf 35 -g 150 -pix_fmt yuv420p -c:a aac -b:a 64k -ac 1 -movflags +faststart name.av1.mp4
ffmpeg -i master.mp4 -c:v libx264 -preset slow -crf 26 -maxrate 600k -bufsize 1200k -profile:v high -pix_fmt yuv420p -c:a aac -b:a 64k -ac 1 -movflags +faststart name.h264.mp4
ffmpeg -ss 2 -i master.mp4 -frames:v 1 -q:v 4 name.jpg
```

Source order AV1 then H.264 ([support](https://caniuse.com/av1)), with codec strings `av01.0.05M.08, mp4a.40.2` and `avc1.64001f, mp4a.40.2`. These commands have only been tried on a short test pattern; check size and quality on real renders (use about 350k maxrate for 90 s).

### Accessibility

- `<video controls preload="none" playsinline>` with a poster and a captions track; no autoplay ([lazy loading](https://web.dev/articles/lazy-loading-video)).
- Transcript in a `<details>` block below the player.
- Narration says what the diagrams show, so no separate audio description is needed (WCAG 1.2.2, 1.2.3, 1.2.5: [quick reference](https://www.w3.org/WAI/WCAG22/quickref/), [media guide](https://www.w3.org/WAI/media/av/)).
- Nothing flashes more than 3 times a second.

### Acceptance criteria

- Both videos under 5 MB per encode, play on current Safari, Chrome and Firefox.
- Captions accurate, transcript present, original visuals and audio only, licences recorded.
- Page performance unchanged until the learner presses play (no video bytes before that).
- A render is reproducible from the committed sources with one command.

## 7. Content fixes backlog

IDs refer to section 3. Larger visual and story reworks are already planned in [learning-audit.md](learning-audit.md?plain=1#L321) and are not repeated here.

Work items that close many findings at once:

- Quiz shuffle plus lint: `01-storage-quiz-length-position-cue`, `02-engines-02`, `04-streaming-01`, `05-oltp-01`, `06-orchestration-01`, `07-governance-01`, `12-fde-5`. Shuffling fixes position; length cues still need rewritten distractors.
- One learner event logger (Phase 2): the learner-data rows in section 3.
- One "Before this" strip (Phase 2): the prerequisite rows.
- `shell-01` with `journey-07`; `shell-07` with `journey-10`.
- Video candidates `06-orchestration-09` and `07-governance-04` wait for open decision 10.

| Track | Accuracy | Simulators | Quizzes | Content gaps and story |
|---|---|---|---|---|
| 01 Storage | `-delta-450-stale` | `-04-sim-no-race`, `-03-sim-no-maintenance-break` | length and position cues, `-05-quiz-no-decision` | `-read-next-gaps`, `-no-prerequisites` |
| 02 Engines | `-01`, `-08` | | `-02` | `-05` (phone text), `-06`, `-07` |
| 03 Query | `-01`, `-04` | `-09` | `-05`, `-06`, `-07` | `-08` |
| 04 Streaming | `-05`, `-11`, `-12` | | `-01`, `-06` | `-02` consumer groups (large), `-03`, `-04`, `-09`, `-10` |
| 05 OLTP | `-02` visible author notes | | `-01`, `-09` | `-06`, `-07` capstone, `-08` |
| 06 Orchestration | `-06`, `-07` | `-02` | `-01`, `-04`, `-11` | `-03`, `-05`, `-10` |
| 07 Governance | `-05`, `-11`, `-12` | `-10`, lab `-03` | `-01`, `-07`, `-08` | `-06` |
| 08 Backend | `-09` source notes | `-02` | `-03`, `-04`, `-05` | `-08` |
| 09 Cloud | `-05` author notes | `-06` | `-04`, `-08` | `-03` numbering, `-07` |
| 10 ML | `-9` unrun code | `-4`, `-5` | `-3` | `-7` |
| 11 GenAI | `-1`, `-7` | `-5`, `-12` | `-8` | `-3`, `-9`, `-10`, `-11` |
| 12 FDE | `-10` | | `-5` | `-1` missing app, `-2` and `-3` dead links, `-4` two next steps |
| Shell (all pages) | `shell-12` footer claim | | | `shell-01` to `-04`, `-06`, `-08` to `-11`; `journey-12` first-visit chooser (unverified) |

In each row the track prefix of the ID is omitted (for example `-02` under 05 OLTP means `05-oltp-02`).

## 8. Patterns adopted from research

| Pattern | Where we use it | Sources |
|---|---|---|
| Predict, then reveal | pilots, video pause card | [Nicky Case](https://blog.ncase.me/explorable-explanations-4-more-design-patterns/), [Distill](https://distill.pub/2020/communicating-with-interactive-articles/) |
| Attempt before teaching (pretest) | hero guess; not counted as mastery | [Brilliant](https://brilliant.org/about/), [review](https://link.springer.com/doi/10.1007/s10648-023-09814-5) |
| Question first, concrete before abstract | story pilots | [Nicky Case](https://blog.ncase.me/how-i-make-an-explorable-explanation/) |
| Direct manipulation; shared colours with a non-colour cue | simulators, video | [Red Blob Games](https://www.redblobgames.com/making-of/little-things/), [circle drawing](https://www.redblobgames.com/making-of/circle-drawing/), [Ciechanowski](https://ciechanow.ski/mechanical-watch/) |
| Learner-paced steps, details on demand | timelines, transcripts | [Distill](https://distill.pub/2020/communicating-with-interactive-articles/) |
| Retrieval practice and spacing | review block | [Dunlosky 2013](https://www.psychologicalscience.org/journals/pspi/1529100612453266/), [Roediger and Karpicke 2006](https://pubmed.ncbi.nlm.nih.gov/16507066/) (seen as summary only), [Cepeda 2006](https://www.yorku.ca/ncepeda/publications/CPVWR2006.html) |
| Spaced review without accounts | local cards | [Matuschak notes](https://notes.andymatuschak.org/zHLWyC5LVXZLWE9RmoC1gua) (third party) |
| Interleaved review (mixed evidence) | review queue mixes lessons | [Rohrer and Taylor](https://doi.org/10.1007/S11251-007-9015-8), [mixed results](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6813467/) |
| Worked examples, then fade support | hints, later labs | [worked examples](https://en.wikipedia.org/wiki/Worked-example_effect), [expertise reversal](https://www.uky.edu/~gmswan3/EDC608/Kalyuga2007_Article_ExpertiseReversalEffectAndItsI.pdf), [fading](https://link.springer.com/doi/10.1007/s11251-009-9107-8) |
| Active learning beats lecture (classroom evidence) | overall direction | [Freeman 2014](https://pmc.ncbi.nlm.nih.gov/articles/4060654) |
| Prerequisite map | next step, "Before this" | [Exercism syllabus](https://exercism.org/docs/building/tracks/syllabus) |
| Capstone per path (later) | OLTP and FDE backlog | [Boot.dev](https://www.boot.dev/about) |
| Runnable code in the page (later, not in this plan) | candidate for query lessons | [DuckDB in Pyodide](https://duckdb.org/2024/10/02/pyodide), [Josh Comeau](https://www.joshwcomeau.com/react/next-level-playground/) |

Guardrail: an interaction has to earn its cost in bytes and reader effort.

## 9. Open decisions for the owner

1. Third-party analytics? Default: none in Phase 2; GoatCounter if approved later.
2. If analytics is approved, what consent posture? Default: privacy note and opt-out, and a legal view for EU and UK visitors first.
3. The missing `fde-capstone` app: publish it? Default: publish as a zip if you have it; otherwise remove the "ships with the course" claim and make the labs stand alone.
4. The dead `fde-training` links? Default: remove now, restore if that site is published.
5. Use Kestrel Lifts course-wide? Default: yes, as a strip only; rename the pilots first.
6. Arrow keys and `h`? Default: arrows act only when focus is on the page body; remove `h`.
7. What counts as "completed"? Default: all quiz questions answered; where there is no quiz, the end is reached.
8. Move shared CSS and chat engine out of the pages (dropping "self-contained" and fixing the footer)? Default: yes.
9. Video stack? Default: HyperFrames.
10. Video subjects? Default: Storage trailer and storage-04 explainer. Alternatives: gov-01 token handshake, orch-01 scheduler gates.
11. Narration voice? Default: locally run text-to-speech whose licence allows redistribution; your own recording as the alternative.
12. Video hosting? Default: the repo's `assets/`; R2 only if limits are hit.
13. On-device embeddings? Default: not now.
14. Ship a fixes PR before Phase 2? Default: yes. Quiz shuffle must land before learner data is collected.
15. Cloud lesson numbers contradict the reading order. Default: renumber the headings to match the path, keep file names and URLs.

## 10. Sequencing

Sizes are estimates. Each PR is a feature branch, merged only when the build passes.

| PR | Contents | Size |
|---|---|---|
| 1 | This roadmap | S |
| 2 | Baseline Lighthouse run. Accuracy fixes, FDE links, quiz shuffle and lint, arrow keys, focus ring, skip link, link-check extension, Dependabot config | M |
| 3 | Phase 2: stamping script, storage module and migration, event capture, mastery and FSRS, review and end cards, hints, "Your data", chat context and corpus split | L (may split into 3a data, 3b features, 3c chat) |
| 4 | Phase 3: three story pilots with their prerequisite fixes | M |
| 5 | Phase 4: video sources, two videos, players, captions, transcripts | M |
| later | FDE app, consumer groups section, OLTP capstone, remaining medium items per track, audit rework list | L |

Gate between phases: Lighthouse performance at least 90, link check passes, quizzes and simulators on touched pages still work.
