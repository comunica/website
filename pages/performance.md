---
title: 'Performance'
description: 'Insights into the performance of Comunica.'
---

Besides flexibility, performance is of high importance of Comunica.
That is why we keep a close eye to it through continuous performance tracking and large scale benchmarks.

## Continuous performance tracking

To keep track of the evolution of Comunica's performance,
we enable continuous performance tracking into our continuous integration.
For various benchmarks, we can observe the evolution of execution times across our commit history,
together with the number of HTTP requests, the time to load datasets in memory, and the sizes of the browser bundles.
This allows us to easily identify which changes have a positive or negative impact on performance.

For considering the performance for different aspects, we have included the following benchmarks:

- WatDiv (in-memory)
- WatDiv (TPF)
- Berlin SPARQL Benchmark (in-memory), with 1 000 and with 10 000 products
- Berlin SPARQL Benchmark (TPF)
- LDBC Social Network Benchmark, Interactive and Business Intelligence workloads (in-memory)
- LargeRDFBench (federated): a sample of its 9 datasets, each in its own SPARQL endpoint, with source selection through COUNT queries, ASK queries, or VoID descriptions
- Custom web queries: manually crafted queries to test for specific edge cases over the live Web

This allows us to inspect performance as follows:

<div class="docs-intro-img">
  <a href="https://comunica.github.io/comunica-performance-results/comunica/master/benchmarks-total/"><img src="/img/blog/2026-09-14-release_5_4/continuous-perf.png" alt="Continuous performance" style="width:100%" /></a>
</div>

_Fluctuations in the graph are mainly caused by confounding variables in the GitHub Actions environment, such as running on different hardware and runner versions._

These results can be inspected in [more close detail](https://github.com/comunica/comunica-performance-results) together with execution times per query separately.

## Federated performance

Comunica in the first place aims to query over decentralized Knowledge Graphs,
such as a federation of SPARQL endpoints that each hold a part of the data.
To see how it performs in that setting,
we run the [LargeRDFBench benchmark](https://github.com/dice-group/LargeRDFBench) over its 9 datasets, each in its own SPARQL endpoint,
and compare Comunica to the [federation engine of RDF4J](https://rdf4j.org/documentation/programming/federation/) (FedX).

Comunica is included in four configurations,
which differ in how they select the sources of each triple pattern and estimate its cardinality:

- **COUNT + VoID**: the default configuration, which comes first in the results, and takes cardinalities from [VoID descriptions](https://www.w3.org/TR/void/) of the sources,
  and only sends COUNT queries to the sources for the patterns that these do not cover.
- **COUNT**: the same default configuration over sources without VoID descriptions, which sends COUNT queries to the sources.
- **ASK** and **ASK + VoID**: without COUNT queries, which only checks with ASK queries which sources have results,
  and orders joins with heuristics, or with the cardinalities of the VoID descriptions.

The results below start with [QLever](https://github.com/ad-freiburg/qlever/) endpoints as federation members,
followed by [Oxigraph](https://github.com/oxigraph/oxigraph) endpoints,
as SPARQL endpoints differ in how fast they answer the many small queries of a federation engine.
The engines and the sources run on one machine, where a request takes less than a millisecond.
On the Web, sources are elsewhere, and each request takes at least one round trip more.
That is why we also add a delay of 100, 50 or 20 ms per round trip between the engines and the sources,
which is about the delay to a source across an ocean, on the same continent, and in the same region.

<federated-performance>
</federated-performance>

### Setup

The following federation engines were compared:

- [Comunica](https://github.com/comunica/comunica/tree/master/engines/query-sparql#readme) (`@comunica/query-sparql` v5.6.0), in the four configurations above.
- [FedX](https://rdf4j.org/documentation/programming/federation/) (RDF4J v6.1.0): A Java-based federation engine, with its default configuration, behind a minimal SPARQL endpoint.

The following engines were used as federation members, each with one of the 9 datasets of 165 million triples in total:

- [QLever](https://github.com/ad-freiburg/qlever/) (v0.7.0): A C++-based engine, without its result cache.
- [Oxigraph](https://github.com/oxigraph/oxigraph) (v0.5.13): A Rust-based engine, with its RocksDB-based store on disk in read-only mode.

The queries are the 23 queries S1 to S14 and C1 to C9 of LargeRDFBench.
Before each query, all engines clear their caches, so that no query benefits from an earlier one.
The VoID descriptions are generated with SPARQL aggregate queries over each source, with the same statistics as the descriptions of Comunica's own SPARQL endpoint with `--emitVoid`.
The delays are added with [Toxiproxy](https://github.com/Shopify/toxiproxy): half of the round trip in each direction, with a jitter of 10%.

C7 has 134 results over Oxigraph and 92 over QLever, which merges literals with the same value and different datatypes, instead of the 112 of the LargeRDFBench results, which were obtained over other copies of the data.
Over QLever, FedX is slow on some queries, as QLever reads all triples of a predicate for the `VALUES` clauses with `UNDEF` that FedX sends for its bound joins,
so that its times hardly depend on the delay, and queries close to the timeout fail at some delays and not at others.

Each federation engine and each federation member runs in its own Docker container, limited to one CPU core,
on a machine with 128 GB of memory and a 24-core 2.40 GHz CPU.
Every query times out after 300 seconds, and is executed three times after one warm-up round.
These experiments were last executed in December 2026,
and are [fully reproducible](https://github.com/comunica/experiments-federated/tree/master/experiments/largerdfbench).

## Centralized performance

Despite Comunica focusing on query execution over decentralized Knowledge Graphs,
it's still possible to use Comunica to query over a single centralized Knowledge Graph,
such as an RDF file that it loads into memory.

To see how it compares to other engines in that setting,
we run three benchmarks at several dataset sizes:
the [WatDiv benchmark](https://dsg.uwaterloo.ca/watdiv/),
the [Berlin SPARQL benchmark (BSBM)](http://wbsg.informatik.uni-mannheim.de/bizer/berlinsparqlbenchmark/),
and the Interactive workload of the [LDBC Social Network Benchmark (SNB)](https://ldbcouncil.org/benchmarks/snb/).

The interactive table and chart below indicate how Comunica compares to other engines.
When looking at these results, keep in mind that Comunica in the first place focuses on decentralized data,
so these results merely aim to put Comunica's baseline performance in perspective.

<centralized-performance>
</centralized-performance>

### Setup

The following engines were compared:

- [Comunica Memory](https://github.com/comunica/comunica/tree/master/engines/query-sparql-file#readme) (`@comunica/query-sparql-file` v5.5.0), using an [in-memory triple store](https://github.com/rubensworks/rdf-stores.js).
- [Comunica HDT](https://github.com/comunica/comunica-feature-hdt) (the same version, with `@comunica/actor-query-source-identify-hdt` v5.0.1), using an [HDT-based triple store](https://www.rdfhdt.org/). Not included in LDBC SNB.
- [Oxigraph](https://github.com/oxigraph/oxigraph) (v0.5.13): A Rust-based engine running natively, with its RocksDB-based store on disk, and with its in-memory store.
  This could also be run in the browser through WebAssembly, but was not part of these experiments.
  Preliminary tests indicate that through WebAssembly Oxigraph has a 10 to 15% slowdown of query execution and a 60% slowdown of ingestion.
- [Jena Fuseki](https://jena.apache.org/) (v6.2.0): A Java-based engine, with its TDB2 store on disk, and with its in-memory store.
- [Blazegraph](https://blazegraph.com/) (v2.1.5): A Java-based engine.
- [GraphDB](https://graphdb.ontotext.com/) (v10.8.14): A Java-based engine.
- [Virtuoso](https://vos.openlinksw.com/owiki/wiki/VOS/VOSSPARQL) (v7.2.17): An engine that translates SPARQL queries to SQL.
- [QLever](https://github.com/ad-freiburg/qlever/) ([24 October 2026](https://github.com/ad-freiburg/qlever/commit/afc421d)): A C++-based engine. Not included in BSBM due to QLever not yet supporting SPARQL/XML.

Each engine runs in its own Docker container, limited to one CPU core,
on a machine with 128 GB of memory and a 24-core 2.40 GHz CPU.
In-memory engines can use up to 100 GB of memory, and every query times out after 300 seconds.
For WatDiv and LDBC SNB, each query is executed three times after one warm-up round.
For BSBM, the times come from ten query mixes after five warm-up mixes.
These experiments were last executed in November 2026,
and are [fully reproducible](https://github.com/comunica/Experiments-Centralized).

[A write-up of earlier experiments with Comunica v4 can be found here.](https://www.rubensworks.net/blog/2025/04/22/cost-modularity-sparql/)
