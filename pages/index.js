import Head from '../components/Head';
import LiveDemo from '../components/LiveDemo';
import CountUp from '../components/CountUp';
import DecentralizedQuerying from '../components/DecentralizedQuerying';

export default function Home() {
  return (
    <div className="container">
      <Head
          title={'A high-performance knowledge graph querying framework'}
          description={'Fast and flexible SPARQL and GraphQL over decentralized RDF on the Web.'}
      />

      <main id="software" className="home">
        <div className={"intro"}>
          <img src="/img/comunica_red_no_fill.svg" alt="Comunica" className="comunica-logo" />
          <h1 className="title">A high-performance knowledge graph querying framework</h1>
        </div>

        <p className="description">
          Flexible in-process SPARQL and GraphQL over decentralized RDF on the Web.
        </p>

        <LiveDemo />

        <DecentralizedQuerying />

        <section className="home-section features">
          <p className="home-overline">Why Comunica</p>
          <div className="features-grid features-grid-2">
            <a href="/performance/" className="feature">
              <span className="feature-badge"><span className="feature-glyph" style={{ '--icon': 'url(/img/performance.svg)' }} /></span>
              <h3>High-performance</h3>
              <p>Streaming query execution that delivers results as soon as they are found, continuously benchmarked against other engines.</p>
              <span className="feature-link">See the benchmarks &rarr;</span>
            </a>
            <a href="/docs/query/advanced/specifications/" className="feature">
              <span className="feature-badge"><span className="feature-glyph" style={{ '--icon': 'url(/img/spec.svg)' }} /></span>
              <h3>Spec-compliant</h3>
              <p>Fully compliant with SPARQL 1.2 and RDF 1.2, and continuously tested against the W3C test suites.</p>
              <span className="feature-link">Supported specifications &rarr;</span>
            </a>
            <a href="/docs/query/getting_started/query_app/" className="feature">
              <span className="feature-badge"><span className="feature-glyph" style={{ '--icon': 'url(/img/web.svg)' }} /></span>
              <h3>In-process</h3>
              <p>A JavaScript library that runs inside your application, in the browser or on Node.js. No server needed.</p>
              <span className="feature-link">Query from an app &rarr;</span>
            </a>
            <a href="/docs/modify/" className="feature">
              <span className="feature-badge"><span className="feature-glyph" style={{ '--icon': 'url(/img/modular.svg)' }} /></span>
              <h3>Modular</h3>
              <p>Hundreds of composable modules that you can configure or extend to fit your use case.</p>
              <span className="feature-link">Modify Comunica &rarr;</span>
            </a>
          </div>
        </section>

        <section className="home-section">
          <p className="home-overline">Get started</p>
          <div className="tiles">
            <a href="docs/query/" className="tile">
              <h3>Query with Comunica &rarr;</h3>
              <p>Execute your first query</p>
            </a>
            <a href="docs/modify/" className="tile">
              <h3>Modify Comunica &rarr;</h3>
              <p>Configure or extend it</p>
            </a>
            <a href="docs/query/advanced/solid" className="tile">
              <h3>Query Solid pods &rarr;</h3>
              <p>Query data in Solid pods</p>
            </a>
            <a href="docs/query/advanced/mcp/" className="tile">
              <h3>Comunica MCP &rarr;</h3>
              <p>Use it from AI agents</p>
            </a>
            <a href="https://opencollective.com/comunica-association" className="tile">
              <h3>Donate &rarr;</h3>
              <p>Sponsor on Open Collective</p>
            </a>
            <a href="contribute/" className="tile">
              <h3>Contribute &rarr;</h3>
              <p>Help with development</p>
            </a>
          </div>
        </section>

        <section className="home-section">
          <p className="home-overline">Used by</p>
          <p className="home-lead">
            Highly <a href="/performance/">performant</a>, production-ready, and <a href="/docs/query/usage/">widely used in a variety of commercial, governmental, and academic contexts</a>.
          </p>
          <div className="stats">
            <a href="https://github.com/comunica/comunica/network/dependents" className="stat">
              <CountUp value={1700} suffix="+" />
              <span>dependents on GitHub</span>
            </a>
            <a href="https://www.npmjs.com/package/@comunica/core" className="stat">
              <CountUp value={900000} suffix="+" />
              <span>monthly npm downloads</span>
            </a>
            <a href="/docs/modify/advanced/buses/" className="stat">
              <CountUp value={300} suffix="+" />
              <span>core framework modules</span>
            </a>
          </div>
        </section>

        <section className="home-section">
          <p className="home-overline">Supported by</p>
          <p className="home-lead">
            Comunica is a community-driven project, sustained by the <a href="/association/">Comunica Association</a>.
            If you are using Comunica, <a href="https://opencollective.com/comunica-association">becoming a sponsor or member</a> is a way to make Comunica sustainable in the long-term.
          </p>
          <div className="sponsor-panel">
            <div className="sponsor-tier">
              <h3>Board members</h3>
              <p>Directly contributing, or donating € 2500 / month</p>
              <div className="sponsor-logos sponsor-logos-member">
                <a href="https://www.ugent.be/ea/idlab/en">
                  <img src="img/members/idlab.png" alt="IDLab - Internet Technology and Data Science Lab" />
                </a>
              </div>
            </div>
            <div className="sponsor-tier">
              <h3>Bronze sponsors</h3>
              <p>Donating € 250 / month</p>
              <div className="sponsor-logos sponsor-logos-bronze">
                <a href="https://netwerkdigitaalerfgoed.nl/">
                  <img src="https://user-images.githubusercontent.com/440384/134636829-f730230c-bfec-4d40-86d1-67f28479cdcc.png" alt="Netwerk Digitaal Erfgoed" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
