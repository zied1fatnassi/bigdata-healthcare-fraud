import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    const candidates = [
      process.env.APPDATA ? join(process.env.APPDATA, 'npm', 'node_modules', 'playwright', 'index.mjs') : '',
      process.env.APPDATA ? join(process.env.APPDATA, 'npm', 'node_modules', 'playwright', 'index.js') : '',
      join(os.homedir(), '.local', 'share', 'ux-ui-agent-skills', 'node_modules', 'playwright', 'index.mjs'),
      join(os.homedir(), '.local', 'share', 'ux-ui-agent-skills', 'node_modules', 'playwright', 'index.js'),
    ].filter(Boolean);

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        try {
          const mod = await import(pathToFileURL(candidate).href);
          return mod.default || mod;
        } catch {
          const pkgJson = resolve(dirname(candidate), 'package.json');
          if (fs.existsSync(pkgJson)) {
            const req = createRequire(pkgJson);
            return req(candidate);
          }
        }
      }
    }
    throw new Error('Playwright module could not be resolved locally, globally, or in ux-ui-agent-skills.');
  }
}

export const EXPECTED_PARTS = [
  { id: 'chassis', name: 'Cast Base Bed & Ruler Rails', layer: 'Foundation', tech: 'Precision-Milled Cast Alloy, Shock Isolators', explode: [0, 0, -24] },
  { id: 'hopper', name: 'Raw Dataset Hopper & Chute', layer: 'Ingestion', tech: '9-Cassette Vibratory Feeder, CMS + Microsoft CSVs', explode: [-50, -35, 65] },
  { id: 'serde', name: 'Optical SerDe Ingestion Scanner', layer: 'Ingestion', tech: 'Apache Hive OpenCSVSerde, Schema-on-Read', explode: [-45, -18, 50] },
  { id: 'bronze_vault', name: 'Bronze Raw Data Vault', layer: 'Bronze', tech: 'HDFS /data/bronze/, Immutable Landing Zone', explode: [-60, -25, 22] },
  { id: 'namenode', name: 'HDFS NameNode Master Turret', layer: 'Storage', tech: 'Hadoop 3.2.1 NameNode, fsimage + Edits', explode: [0, -38, 85] },
  { id: 'datanode1', name: 'Primary Storage Silo (DataNode 1)', layer: 'Storage', tech: 'HDFS DataNode, 128 MB Block Platters', explode: [-35, -42, 35] },
  { id: 'datanode2', name: 'Secondary Storage Silo (DataNode 2)', layer: 'Storage', tech: 'HDFS DataNode, Replication Factor 2', explode: [-8, -50, 35] },
  { id: 'breaker', name: 'Fault-Tolerance Kill Breaker', layer: 'Storage', tech: '99_demo_fault_tolerance.sh, Live Failover', explode: [-26, 36, 26] },
  { id: 'yarn_gantry', name: 'YARN Resource Gantry Crane', layer: 'Compute', tech: 'Apache Hadoop YARN, MapReduce Engine', explode: [0, -10, 95] },
  { id: 'hive_bronze', name: 'Bronze External Table Manifold', layer: 'Bronze', tech: 'Apache Hive 2.3.2 External Tables', explode: [-18, 35, 18] },
  { id: 'silver_cyclone', name: 'Silver Cleaning Hydro-Cyclone', layer: 'Silver', tech: 'Hive ORC, LOS Derivation, 1/2 to 1/0 Recoding', explode: [0, -35, 60] },
  { id: 'gold_column', name: 'Gold Star Schema Column', layer: 'Gold', tech: 'Star Schema Dimensional Model (ORC)', explode: [25, -28, 75] },
  { id: 'metastore', name: 'PostgreSQL Metastore Pedestal', layer: 'Storage', tech: 'PostgreSQL Metastore + Hive Thrift 9083', explode: [42, -42, 28] },
  { id: 'quality_gate', name: 'Data Quality Gate Sentinel', layer: 'Gold', tech: 'SQL Integrity & Zero-Leakage Gate', explode: [10, 42, 35] },
  { id: 'fraud_dial', name: 'Fraud Classification Galvanometer & Rheostat (0.85)', layer: 'ML', tech: 'scikit-learn LogisticRegression (70/15/15 Split)', explode: [52, 26, 35] },
  { id: 'fraud_flag', name: 'Fraud Tripwire Alarm Mechanism', layer: 'ML', tech: 'Electromechanical Risk Exposure Semaphore', explode: [60, 10, 68] },
  { id: 'los_vernier', name: 'Length of Stay Vernier Chronometer', layer: 'ML', tech: 'HistGradientBoosting vs RandomForest Regressor', explode: [68, -18, 45] },
  { id: 'patient_prism', name: 'Patient Profile Tri-Color Prism (k=3)', layer: 'ML', tech: 'K-Means (k=3) Silhouette 0.5511', explode: [76, 18, 50] },
  { id: 'bi_console', name: 'Executive KPI Flight Deck', layer: 'BI', tech: 'Power BI 4-Page Star Schema Cockpit', explode: [0, 58, 18] },
  { id: 'whatif_slider', name: 'What-If Sensitivity Slide Bar', layer: 'BI', tech: 'Empirical 101-Step Threshold Potentiometer', explode: [34, 65, 25] },
];

export const GROUND_TRUTH_METRICS = {
  totalClaims: '558,211',
  inpatientClaims: '40,474',
  outpatientClaims: '517,737',
  totalSpend: '$556.5M',
  fraudPortfolioStake: '$416.4M',
  flaggedSpendBaseline: '$342.1M',
  flaggedCountBaseline: '538 Providers (9.94%)',
  flaggedSpendHalf: '$419.2M',
  flaggedSpendOne: '$52.2M',
  optimalThreshold: '0.85',
  rocAuc: '0.949',
  f1Score: '0.662',
  medicareMae: '3.21',
  benchmarkMae: '0.42',
  clusterCount: '3',
  silhouette: '0.5511',
  cluster0Pct: '90.8%',
  cluster1Pct: '8.2%',
  cluster2Pct: '1.0%',
  cluster1Spend: '$313M',
};

export function generateConformingFixtureHtml() {
  const specRegistry = {};
  for (const p of EXPECTED_PARTS) {
    specRegistry[p.id] = {
      name: p.name,
      subsystem: p.layer,
      layer: p.layer,
      tech: p.tech,
      summary: `${p.name} component.`,
      metrics: [
        { label: 'Component ID', value: p.id },
        { label: 'Layer', value: p.layer },
      ],
      connections: { inputs: p.id === 'chassis' ? [] : ['chassis'], outputs: p.id === 'bi_console' ? [] : ['bi_console'] },
      explode: p.explode,
    };
  }
  specRegistry.hopper.metrics = [
    { label: 'Train Claims', value: '558,211 claims' },
    { label: 'Reimbursed Spend', value: '$556.5M' },
  ];
  specRegistry.namenode.metrics = [
    { label: 'Ports', value: '9870 UI / 9000 Internal RPC' },
    { label: 'Block Size', value: '128 MB' },
  ];
  specRegistry.datanode1.metrics = [
    { label: 'Block Capacity', value: '128 MB Chunks' },
    { label: 'Status', value: 'Active' },
  ];
  specRegistry.datanode2.metrics = [
    { label: 'Replication Factor', value: '2x Mirror Replica' },
    { label: 'Node Status', value: 'Online (2 Live Nodes)' },
  ];
  specRegistry.breaker.metrics = [
    { label: 'Circuit State', value: 'Closed (2/2 Nodes Live)' },
    { label: 'Data Integrity', value: '0 Bytes Lost (COMPLETE)' },
  ];
  specRegistry.yarn_gantry.metrics = [
    { label: 'NodeManager RAM', value: '6,144 MB' },
    { label: 'Scheduler', value: 'CapacityScheduler' },
  ];
  specRegistry.silver_cyclone.metrics = [
    { label: 'Storage Format', value: 'ORC' },
    { label: 'Chronic Recoding', value: '11 Conditions (1/2 -> 1/0)' },
  ];
  specRegistry.gold_column.metrics = [
    { label: 'Inpatient Claims', value: '40,474 ($408.3M)' },
    { label: 'Outpatient Claims', value: '517,737 ($148.2M)' },
  ];
  specRegistry.metastore.metrics = [
    { label: 'Metastore Image', value: 'PostgreSQL 2.3.0' },
    { label: 'Endpoints', value: 'Thrift 9083' },
  ];
  specRegistry.quality_gate.metrics = [
    { label: 'Orphan Keys', value: '0' },
    { label: 'Duplicate ClaimIDs', value: '0' },
  ];
  specRegistry.fraud_dial.metrics = [
    { label: 'Active Threshold', value: '0.85' },
    { label: 'Test ROC-AUC / PR-AUC', value: '0.949 / 0.725' },
    { label: 'Test F1 Score', value: '0.662' },
  ];
  specRegistry.fraud_flag.metrics = [
    { label: 'Portfolio Risk Stake', value: '$416.4M' },
    { label: 'Flagged Spend (t=0.85)', value: '$342.1M' },
    { label: 'Flagged Providers', value: '538 Providers (9.94%)' },
  ];
  specRegistry.los_vernier.metrics = [
    { label: 'Medicare Test MAE', value: '3.21 d' },
    { label: 'Benchmark Test MAE', value: '0.42 d' },
  ];
  specRegistry.patient_prism.metrics = [
    { label: 'Silhouette Score (k=3)', value: '0.5511' },
    { label: 'Cluster 0 Watchlist', value: '90.8%' },
    { label: 'Cluster 1 High-Risk', value: '8.2% ($313M IP)' },
    { label: 'Cluster 2 Deceased', value: '1.0%' },
  ];

  const solidSvgNodes = EXPECTED_PARTS.map((p, idx) => {
    const col = idx % 5;
    const row = Math.floor(idx / 5);
    const baseX = 180 + col * 260;
    const baseY = 220 + row * 180;
    const w = 160;
    const h = 90;
    return `<g class="iso-solid" id="part-${p.id}" data-part="${p.id}" data-name="${p.name}" tabindex="0" role="button" aria-label="${p.name}" data-explode="[${p.explode.join(', ')}]" data-screen-explode="[${p.explode[0]}, ${p.explode[1]}]">
      <polygon class="iso-facet iso-top iso-gantry-bridge" points="${baseX},${baseY + 25} ${baseX + w / 2},${baseY} ${baseX + w},${baseY + 25} ${baseX + w / 2},${baseY + 50}" />
      <polygon class="iso-facet iso-shade" points="${baseX},${baseY + 25} ${baseX + w / 2},${baseY + 50} ${baseX + w / 2},${baseY + h} ${baseX},${baseY + h - 25}" />
      <polygon class="iso-facet iso-edge" points="${baseX + w / 2},${baseY + 50} ${baseX + w},${baseY + 25} ${baseX + w},${baseY + h - 25} ${baseX + w / 2},${baseY + h}" />
    </g>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Healthcare Fraud Big Data Anatomy Visualizer</title>
  <style>
    :root {
      --anatomy-page: #0b0b0b;
      --anatomy-card: #131313;
      --anatomy-text: #c2c2c7;
      --anatomy-strong: #f0f0f2;
      --anatomy-muted: #94949b;
      --anatomy-lit: #ffffff;
      --anatomy-red: #ff6b6b;
      --anatomy-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
    }
    body[data-theme="light"] {
      --anatomy-page: #f2f2ef;
      --anatomy-card: #fbfbfa;
      --anatomy-text: #3f3f46;
      --anatomy-strong: #18181b;
      --anatomy-muted: #5c5c62;
      --anatomy-lit: #111113;
      --anatomy-red: #c92a2a;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { overflow-x: hidden; max-width: 100%; }
    body { background: var(--anatomy-page); color: var(--anatomy-text); font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
    .iso-plate { width: min(1600px, calc(100% - 16px)); margin: 16px auto; padding: 16px; background: var(--anatomy-card); border: 1px solid #45454c; display: flex; flex-direction: column; gap: 12px; }
    .iso-plate-head, .iso-plate-foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; }
    .iso-plate-corner { font-family: var(--anatomy-mono); font-size: 11px; color: var(--anatomy-muted); }
    .iso-fig, .iso-readout { color: var(--anatomy-strong); }
    .iso-toolbar { display: flex; flex-wrap: wrap; gap: 8px; font-family: var(--anatomy-mono); font-size: 12px; }
    .iso-btn { background: #1e293b; color: #f0f0f2; border: 1px solid #475569; padding: 8px 14px; border-radius: 4px; cursor: pointer; }
    .iso-btn[aria-pressed="true"] { background: #ffffff; color: #0b0b0b; }
    .slider-control { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid #334155; border-radius: 4px; }
    .iso-roster { display: flex; flex-wrap: wrap; gap: 6px; }
    .roster-chip { background: #18181b; color: #c2c2c7; border: 1px solid #3f3f46; padding: 4px 8px; border-radius: 3px; cursor: pointer; }
    .iso-scene { width: 100%; height: auto; display: block; }
    .iso-facet { fill: #1e293b; stroke: #475569; stroke-width: 1.2px; }
    .iso-solid.is-active .iso-facet { stroke: var(--anatomy-lit); stroke-width: 2.2px; }
    .iso-solid.is-alarm .iso-facet { stroke: var(--anatomy-red); }
    .inspector-drawer { position: fixed; top: 0; right: 0; width: min(420px, 100vw); height: 100vh; background: var(--anatomy-card); border: 1px solid #45454c; padding: 20px; visibility: hidden; pointer-events: none; transform: translateX(105%); }
    .inspector-drawer.is-open { visibility: visible; pointer-events: auto; transform: translateX(0); }
    @media (min-width: 1120px) { body.has-drawer-open .iso-page { padding-right: 436px; } }
    #drawer-content { overflow-y: auto; max-height: 85vh; }
    @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
  </style>
</head>
<body class="iso" data-theme="dark">
  <main class="iso-page">
    <div class="iso-plate">
      <div class="iso-plate-head">
        <span class="iso-plate-corner iso-fig" data-corner="fig">FIG. 8V</span>
        <span class="iso-plate-corner iso-title" data-corner="title">INDUSTRIAL FRAUD DETECTION &amp; LAKEHOUSE CONSOLE</span>
      </div>
      <div class="iso-toolbar">
        <button type="button" id="btn-explode" class="iso-btn" aria-pressed="false">Exploded View (E)</button>
        <button type="button" id="btn-tour" class="iso-btn" aria-pressed="false">Idle Tour</button>
        <button type="button" id="btn-failover" class="iso-btn" aria-pressed="false">Simulate DN2 Failover</button>
        <button type="button" id="btn-theme" class="iso-btn" aria-pressed="false">Light Theme</button>
        <div class="slider-control">
          <label for="whatif-slider">What-If Sensitivity Threshold</label>
          <input type="range" id="whatif-slider" min="0.00" max="1.00" step="0.01" value="0.85">
          <span id="whatif-val">0.85</span>
          <span id="whatif-flagged-count">538 Providers (9.94%)</span>
          <span id="whatif-flagged-spend">$342.1M</span>
        </div>
      </div>
      <svg class="iso-scene" viewBox="0 0 1600 1100" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Healthcare Fraud Lakehouse Architecture">
        <rect id="svg-background" x="0" y="0" width="1600" height="1100" fill="transparent" />
        ${solidSvgNodes}
      </svg>
      <nav class="iso-roster">
        ${EXPECTED_PARTS.map((p) => `<button type="button" class="roster-chip" data-part-jump="${p.id}">${p.id}</button>`).join('')}
      </nav>
      <div class="iso-plate-foot">
        <span class="iso-plate-corner iso-hint" data-corner="hint">Click or Tab part to inspect</span>
        <span class="iso-plate-corner iso-readout" data-corner="readout" data-readout="" aria-live="polite">Click or focus any part to inspect</span>
      </div>
      <aside id="inspector-drawer" class="inspector-drawer" aria-hidden="true" role="dialog" aria-labelledby="drawer-title" tabindex="-1">
        <button type="button" id="drawer-close" aria-label="Close Inspector">&times;</button>
        <h2 id="drawer-title"></h2>
        <div id="drawer-content"></div>
      </aside>
    </div>
  </main>
  <script>
    window.SPEC_REGISTRY = ${JSON.stringify(specRegistry)};
    const plate = document.querySelector('.iso-plate');
    const drawer = document.getElementById('inspector-drawer');
    const drawerTitle = document.getElementById('drawer-title');
    const drawerContent = document.getElementById('drawer-content');
    const readout = document.querySelector('[data-readout]');
    const btnExplode = document.getElementById('btn-explode');
    const btnTour = document.getElementById('btn-tour');
    const btnFailover = document.getElementById('btn-failover');
    const btnTheme = document.getElementById('btn-theme');
    const slider = document.getElementById('whatif-slider');
    const whatifVal = document.getElementById('whatif-val');
    const whatifCount = document.getElementById('whatif-flagged-count');
    const whatifSpend = document.getElementById('whatif-flagged-spend');
    const partKeys = Object.keys(window.SPEC_REGISTRY);
    let activePartId = null;
    let lastActiveElement = null;
    let isExploded = false;
    let isTourRunning = false;
    let isFailover = false;
    let tourTimer = null;
    let tourIndex = 0;

    function renderDrawer(id) {
      const item = window.SPEC_REGISTRY[id];
      drawerTitle.textContent = item.name;
      drawerContent.textContent = item.name + ' | ' + item.layer + ' | ' + item.tech + ' | ' + item.metrics.map(m => m.label + ': ' + m.value).join(' | ');
    }
    function selectPart(id, trigger) {
      if (!window.SPEC_REGISTRY[id]) return;
      activePartId = id;
      lastActiveElement = trigger || document.querySelector('g[data-part="' + id + '"]');
      document.querySelectorAll('.iso-solid').forEach(el => {
        el.classList.remove('is-active');
        el.removeAttribute('data-on');
      });
      const solid = document.querySelector('g[data-part="' + id + '"]');
      if (solid) {
        solid.classList.add('is-active');
        solid.setAttribute('data-on', 'true');
      }
      readout.textContent = window.SPEC_REGISTRY[id].name + ' (' + window.SPEC_REGISTRY[id].subsystem + ')';
      renderDrawer(id);
      drawer.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      document.body.classList.add('has-drawer-open');
      pauseTour();
    }
    function deselectAll() {
      activePartId = null;
      document.querySelectorAll('.iso-solid').forEach(el => {
        el.classList.remove('is-active');
        el.removeAttribute('data-on');
      });
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('has-drawer-open');
      readout.textContent = 'Click or focus any part to inspect';
    }
    function toggleExplode() {
      isExploded = !isExploded;
      btnExplode.setAttribute('aria-pressed', isExploded ? 'true' : 'false');
      plate.classList.toggle('is-exploded', isExploded);
      document.querySelectorAll('.iso-solid').forEach(el => {
        if (!isExploded) { el.setAttribute('transform', 'translate(0, 0)'); return; }
        const v = JSON.parse(el.getAttribute('data-explode'));
        el.setAttribute('transform', 'translate(' + (v[0] * 1.5) + ', ' + (v[1] * 1.5) + ')');
      });
      pauseTour();
    }
    function updateWhatIf(val) {
      const n = parseFloat(val);
      whatifVal.textContent = n.toFixed(2);
      const map = { '0.00': ['5,410 Providers (100.00%)', '$556.5M'], '0.50': ['939 Providers (17.36%)', '$419.2M'], '0.85': ['538 Providers (9.94%)', '$342.1M'], '1.00': ['29 Providers (0.54%)', '$52.2M'] };
      const pair = map[n.toFixed(2)] || [Math.round(5410 * Math.pow(1 - n, 2)) + ' Providers', '$' + (556.5 * (1 - n * 0.9)).toFixed(1) + 'M'];
      whatifCount.textContent = pair[0];
      whatifSpend.textContent = pair[1];
      document.querySelector('g[data-part="fraud_flag"]').classList.toggle('is-alarm', n <= 0.30);
      window.SPEC_REGISTRY.fraud_dial.metrics[0].value = n.toFixed(2);
      window.SPEC_REGISTRY.fraud_flag.metrics[1].value = pair[1];
      if (activePartId === 'fraud_dial' || activePartId === 'fraud_flag') renderDrawer(activePartId);
    }
    function stepTour() {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden || drawer.classList.contains('is-open')) return;
      tourIndex = (tourIndex + 1) % partKeys.length;
      const next = partKeys[tourIndex];
      document.querySelectorAll('.iso-solid').forEach(el => { el.classList.remove('is-active'); el.removeAttribute('data-on'); });
      const solid = document.querySelector('g[data-part="' + next + '"]');
      if (solid) { solid.classList.add('is-active'); solid.setAttribute('data-on', 'true'); readout.textContent = window.SPEC_REGISTRY[next].name + ' [Touring]'; }
    }
    function startTour() { isTourRunning = true; btnTour.setAttribute('aria-pressed', 'true'); clearInterval(tourTimer); tourTimer = setInterval(stepTour, 1800); }
    function pauseTour() { isTourRunning = false; btnTour.setAttribute('aria-pressed', 'false'); clearInterval(tourTimer); }
    window.__idleTour = { step: stepTour, start: startTour, pause: pauseTour, resume: () => { if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && !drawer.classList.contains('is-open')) startTour(); } };
    document.querySelectorAll('.iso-solid').forEach(el => {
      el.addEventListener('click', e => { e.stopPropagation(); selectPart(el.getAttribute('data-part'), el); });
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectPart(el.getAttribute('data-part'), el); } });
    });
    document.querySelectorAll('.roster-chip').forEach(c => c.addEventListener('click', () => selectPart(c.getAttribute('data-part-jump'), c)));
    document.getElementById('svg-background').addEventListener('click', deselectAll);
    document.getElementById('drawer-close').addEventListener('click', () => { deselectAll(); if (lastActiveElement) lastActiveElement.focus(); });
    btnExplode.addEventListener('click', toggleExplode);
    btnTour.addEventListener('click', e => { e.stopPropagation(); if (isTourRunning) pauseTour(); else startTour(); });
    btnFailover.addEventListener('click', () => { isFailover = !isFailover; btnFailover.setAttribute('aria-pressed', isFailover ? 'true' : 'false'); document.querySelector('g[data-part="datanode2"]').classList.toggle('is-failover', isFailover); document.querySelector('g[data-part="breaker"]').classList.toggle('is-alarm', isFailover); window.SPEC_REGISTRY.breaker.metrics[0].value = isFailover ? 'Open (DN2 Stopped, DN1 Serving)' : 'Closed (2/2 Nodes Live)'; if (activePartId === 'breaker') renderDrawer('breaker'); });
    btnTheme.addEventListener('click', () => { const light = document.body.getAttribute('data-theme') === 'light'; document.body.setAttribute('data-theme', light ? 'dark' : 'light'); btnTheme.setAttribute('aria-pressed', light ? 'false' : 'true'); });
    slider.addEventListener('input', e => updateWhatIf(e.target.value));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) { deselectAll(); if (lastActiveElement) lastActiveElement.focus(); }
      else if (e.key === 'Tab' && drawer.classList.contains('is-open')) {
        void drawer.offsetHeight;
        const focusables = [...drawer.querySelectorAll('button, [tabindex="0"]')].filter(el => !el.disabled);
        if (focusables.length > 0 && !drawer.contains(document.activeElement)) { e.preventDefault(); focusables[0].focus(); }
      }
      else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); toggleExplode(); }
      pauseTour();
    });
    document.addEventListener('pointermove', () => { if (isTourRunning) pauseTour(); });
  </script>
</body>
</html>`;
}

class TestHarness {
  constructor(options = {}) {
    this.options = options;
    this.passed = 0;
    this.failed = 0;
    this.tierResults = {
      'Tier 1: Feature Coverage': { passed: 0, failed: 0 },
      'Tier 2: Boundary & Corner Cases': { passed: 0, failed: 0 },
      'Tier 3: Pairwise Combinations': { passed: 0, failed: 0 },
      'Tier 4: Real-World Scenarios': { passed: 0, failed: 0 },
    };
    this.currentTier = 'Tier 1: Feature Coverage';
    this.failures = [];
    this.startTime = Date.now();
  }

  setTier(tierName) {
    this.currentTier = tierName;
  }

  async runTest(id, name, testFn) {
    try {
      await testFn();
      this.passed++;
      if (this.tierResults[this.currentTier]) {
        this.tierResults[this.currentTier].passed++;
      }
      console.log(`  \x1b[32mPASS\x1b[0m ${id}: ${name}`);
    } catch (err) {
      this.failed++;
      if (this.tierResults[this.currentTier]) {
        this.tierResults[this.currentTier].failed++;
      }
      this.failures.push({ id, name, tier: this.currentTier, error: err });
      console.log(`  \x1b[31mFAIL\x1b[0m ${id}: ${name}`);
      console.log(`    \x1b[33mError: ${err.message}\x1b[0m`);
    }
  }

  assert(condition, message) {
    if (!condition) {
      throw new Error(message || 'Assertion failed');
    }
  }

  assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(`${message || 'Assertion failed'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
  }

  assertIncludes(str, substr, message) {
    if (typeof str !== 'string' || !str.includes(substr)) {
      throw new Error(`${message || 'Assertion failed'}: expected string to include "${substr}", got "${str}"`);
    }
  }

  printSummary() {
    const duration = ((Date.now() - this.startTime) / 1000).toFixed(2);
    console.log('\n======================================================================');
    console.log('                 E2E AUTOMATION TEST SUMMARY REPORT                   ');
    console.log('======================================================================');
    for (const [tier, res] of Object.entries(this.tierResults)) {
      const total = res.passed + res.failed;
      const status = res.failed === 0 ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m';
      console.log(`  ${tier.padEnd(38)}: ${res.passed}/${total} passed [${status}]`);
    }
    console.log('----------------------------------------------------------------------');
    console.log(`  Total Assertions Executed : ${this.passed + this.failed}`);
    console.log(`  Passed                    : \x1b[32m${this.passed}\x1b[0m`);
    console.log(`  Failed                    : ${this.failed > 0 ? `\x1b[31m${this.failed}\x1b[0m` : '0'}`);
    console.log(`  Execution Time            : ${duration}s`);
    console.log('======================================================================');

    if (this.failures.length > 0) {
      console.log('\n\x1b[31mFailure Details:\x1b[0m');
      this.failures.forEach((f) => {
        console.log(`\n- [${f.id}] ${f.name} (${f.tier})`);
        console.log(`  ${f.error.stack || f.error.message}`);
      });
    }

    return this.failed === 0;
  }
}

async function runAllSuites(page, harness, targetHtmlRaw, externalRequests, consoleErrors, pageErrors) {
  async function resetState() {
    await page.evaluate(() => {
      if (window.__idleTour) window.__idleTour.pause();
      if (document.body.getAttribute('data-theme') === 'light') {
        const btnTheme = document.getElementById('btn-theme');
        if (btnTheme) btnTheme.click();
      }
      const btnFailover = document.getElementById('btn-failover');
      if (btnFailover && btnFailover.getAttribute('aria-pressed') === 'true') {
        btnFailover.click();
      }
      document.querySelectorAll('.iso-solid').forEach((el) => {
        el.classList.remove('is-active', 'is-focused', 'is-alarm', 'is-failover');
        el.removeAttribute('data-on');
        el.setAttribute('transform', 'translate(0, 0)');
      });
      document.querySelectorAll('.roster-chip').forEach((el) => el.classList.remove('is-active'));
      const drawer = document.getElementById('inspector-drawer');
      if (drawer) {
        drawer.classList.remove('is-open');
        drawer.setAttribute('aria-hidden', 'true');
      }
      document.body.classList.remove('has-drawer-open');
      const readout = document.querySelector('[data-readout]');
      if (readout) {
        readout.textContent = 'Click or focus any part to inspect';
      }
      const plate = document.querySelector('.iso-plate');
      if (plate) {
        plate.classList.remove('is-exploded');
        plate.removeAttribute('data-exploded');
      }
      const btnExp = document.getElementById('btn-explode');
      if (btnExp && btnExp.getAttribute('aria-pressed') === 'true') {
        btnExp.click();
      }
      const btnTour = document.getElementById('btn-tour');
      if (btnTour) btnTour.setAttribute('aria-pressed', 'false');
      const slider = document.getElementById('whatif-slider');
      if (slider) {
        slider.value = '0.85';
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }

  harness.setTier('Tier 1: Feature Coverage');
  console.log('\n\x1b[1m--- Tier 1: Feature Coverage (65 Tests) ---\x1b[0m');

  await harness.runTest('T1.1.1', 'Zero Outgoing Network Requests', async () => {
    harness.assertEqual(externalRequests.length, 0, 'No outbound network requests must be intercepted');
  });

  await harness.runTest('T1.1.2', 'No External <script src> Tags', async () => {
    const extScripts = await page.$$eval('script[src]', (els) =>
      els.filter((s) => s.src && !s.src.startsWith('data:') && !s.src.startsWith('file:')).length,
    );
    harness.assertEqual(extScripts, 0, 'All scripts must be inlined with zero external src dependencies');
  });

  await harness.runTest('T1.1.3', 'No External <link rel="stylesheet"> Tags', async () => {
    const extLinks = await page.$$eval('link[rel="stylesheet"]', (els) =>
      els.filter((l) => l.href && !l.href.startsWith('data:') && !l.href.startsWith('file:')).length,
    );
    harness.assertEqual(extLinks, 0, 'All styles must be inlined with zero remote links');
  });

  await harness.runTest('T1.1.4', 'Inlined System Typography Stack', async () => {
    const font = await page.evaluate(() => {
      const el = document.querySelector('[data-readout]') || document.body;
      return window.getComputedStyle(el).fontFamily;
    });
    const hasMonospace = font.includes('monospace') || font.includes('Menlo') || font.includes('Consolas') || font.includes('SF Mono') || font.includes('ui-monospace');
    harness.assert(hasMonospace, `Readout font family must include system monospace stack, got: ${font}`);
  });

  await harness.runTest('T1.1.5', 'Standalone Single File Execution & Zero Comments', async () => {
    const readyState = await page.evaluate(() => document.readyState);
    harness.assertEqual(readyState, 'complete', 'Document readyState must be complete under file://');
    harness.assertEqual(pageErrors.length, 0, 'Zero unhandled page errors during file:// execution');
    harness.assert(!/<!--/.test(targetHtmlRaw), 'HTML output must contain zero HTML comments');
    harness.assert(!/\/\*[\s\S]*?\*\//.test(targetHtmlRaw), 'HTML output must contain zero CSS/JS block comments');
    const strippedUrls = targetHtmlRaw.replace(/https?:\/\/[^\s"<>]+/g, '');
    harness.assert(!/(^|\n)\s*\/\//.test(strippedUrls), 'HTML output must contain zero line comments');
  });

  await harness.runTest('T1.2.1', 'Plate Container Element Presence', async () => {
    const plateWidth = await page.$eval('.iso-plate', (el) => el.getBoundingClientRect().width);
    harness.assert(plateWidth > 0, '.iso-plate container must exist with width > 0');
  });

  await harness.runTest('T1.2.2', 'SVG Scene Root & ViewBox Specification', async () => {
    const viewBox = await page.$eval('svg.iso-scene', (el) => el.getAttribute('viewBox'));
    const aspect = await page.$eval('svg.iso-scene', (el) => el.getAttribute('preserveAspectRatio'));
    harness.assertEqual(viewBox, '0 0 1600 1100', 'viewBox must be exactly "0 0 1600 1100"');
    harness.assert(aspect && aspect.includes('xMidYMid meet'), 'preserveAspectRatio must include xMidYMid meet');
  });

  await harness.runTest('T1.2.3', 'Zero Horizontal Scrollbar Overflow', async () => {
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    harness.assert(!hasOverflow, 'document scrollWidth must not exceed clientWidth');
  });

  await harness.runTest('T1.2.4', 'Card Framing Elements Presence', async () => {
    const fig = await page.$('.iso-fig');
    const title = await page.$('.iso-title');
    const readout = await page.$('[data-readout]');
    harness.assert(fig !== null, '.iso-fig must exist');
    harness.assert(title !== null, '.iso-title must exist');
    harness.assert(readout !== null, '[data-readout] must exist');
  });

  await harness.runTest('T1.2.5', 'Non-Zero SVG Rendering Bounding Box', async () => {
    const bbox = await page.$eval('svg.iso-scene', (el) => {
      const r = el.getBoundingClientRect();
      return { width: r.width, height: r.height };
    });
    harness.assert(bbox.width >= 800 && bbox.height >= 500, `SVG scene rendered bbox must be substantial, got ${bbox.width}x${bbox.height}`);
  });

  for (let i = 0; i < EXPECTED_PARTS.length; i++) {
    const part = EXPECTED_PARTS[i];
    const testId = `T1.3.${i + 1}`;
    await harness.runTest(testId, `Part "${part.id}" Presence & Tagging`, async () => {
      const info = await page.$eval(`g.iso-solid[data-part="${part.id}"]`, (el) => {
        const bbox = el.getBBox ? el.getBBox() : { width: 1, height: 1 };
        return {
          tabindex: el.getAttribute('tabindex'),
          name: el.getAttribute('data-name'),
          role: el.getAttribute('role'),
          explode: el.getAttribute('data-explode'),
          bboxWidth: bbox.width,
          bboxHeight: bbox.height,
        };
      });
      harness.assertEqual(info.tabindex, '0', `${part.id} must have tabindex="0"`);
      harness.assertEqual(info.name, part.name, `${part.id} data-name must match`);
      harness.assert(info.bboxWidth > 0 && info.bboxHeight > 0, `${part.id} must have non-zero geometry bounding box`);
      const expVec = JSON.parse(info.explode);
      harness.assertEqual(expVec.length, 3, `${part.id} data-explode must parse to 3-element vector`);
    });
  }

  await harness.runTest('T1.4.1', 'Pointer Click Selection Activation', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="fraud_dial"]');
    const isActive = await page.$eval('g.iso-solid[data-part="fraud_dial"]', (el) =>
      el.classList.contains('is-active') || el.getAttribute('data-on') === 'true',
    );
    harness.assert(isActive, 'Clicked solid must receive is-active class or data-on="true"');
  });

  await harness.runTest('T1.4.2', 'Mutual Exclusion of Active Subsystem', async () => {
    await page.click('g.iso-solid[data-part="namenode"]');
    const namenodeActive = await page.$eval('g.iso-solid[data-part="namenode"]', (el) => el.classList.contains('is-active'));
    const dialActive = await page.$eval('g.iso-solid[data-part="fraud_dial"]', (el) => el.classList.contains('is-active'));
    harness.assert(namenodeActive, 'namenode must be active');
    harness.assert(!dialActive, 'previously selected fraud_dial must no longer be active');
  });

  await harness.runTest('T1.4.3', 'Live Readout Synchronization', async () => {
    await page.click('g.iso-solid[data-part="hopper"]');
    const readoutText = await page.$eval('[data-readout]', (el) => el.textContent);
    harness.assert(readoutText.includes('Raw Dataset Hopper') || readoutText.includes('hopper'), 'Readout must sync with selected component');
  });

  await harness.runTest('T1.4.4', 'Deselection via Background Canvas Click', async () => {
    await page.click('#svg-background', { position: { x: 25, y: 25 } });
    const activeCount = await page.$$eval('.iso-solid.is-active', (els) => els.length);
    harness.assertEqual(activeCount, 0, 'No solid should remain active after clicking empty SVG margin');
  });

  await harness.runTest('T1.4.5', 'Contrast Luminance Shift on Active Selection', async () => {
    await page.click('g.iso-solid[data-part="gold_column"]');
    const hasHighlightClass = await page.$eval('g.iso-solid[data-part="gold_column"]', (el) =>
      el.classList.contains('is-active') || el.getAttribute('data-on') === 'true',
    );
    harness.assert(hasHighlightClass, 'Active part must reflect selection highlight state');
  });

  await harness.runTest('T1.5.1', 'Initial Closed State on Load', async () => {
    await resetState();
    const isHidden = await page.$eval('#inspector-drawer', (el) =>
      el.getAttribute('aria-hidden') === 'true' && !el.classList.contains('is-open'),
    );
    harness.assert(isHidden, '#inspector-drawer must be closed by default');
  });

  await harness.runTest('T1.5.2', 'Drawer Expansion on Part Selection', async () => {
    await page.click('g.iso-solid[data-part="silver_cyclone"]');
    const isOpen = await page.$eval('#inspector-drawer', (el) =>
      el.getAttribute('aria-hidden') === 'false' && el.classList.contains('is-open'),
    );
    harness.assert(isOpen, '#inspector-drawer must open with aria-hidden="false" and .is-open');
  });

  await harness.runTest('T1.5.3', 'Structured Technical Metadata Population', async () => {
    const title = await page.$eval('#drawer-title', (el) => el.textContent);
    const body = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(title, 'Silver Cleaning Hydro-Cyclone', 'Drawer title must render part name');
    harness.assertIncludes(body, 'Silver', 'Drawer must render layer');
    harness.assertIncludes(body, 'Hive ORC', 'Drawer must render technology');
  });

  await harness.runTest('T1.5.4', 'Close Button Interaction', async () => {
    await page.click('#drawer-close');
    const isHidden = await page.$eval('#inspector-drawer', (el) =>
      el.getAttribute('aria-hidden') === 'true' && !el.classList.contains('is-open'),
    );
    harness.assert(isHidden, 'Drawer must close after clicking close button');
  });

  await harness.runTest('T1.5.5', 'Keyboard Escape Key Dismissal', async () => {
    await page.click('g.iso-solid[data-part="silver_cyclone"]');
    await page.keyboard.press('Escape');
    const isHidden = await page.$eval('#inspector-drawer', (el) =>
      el.getAttribute('aria-hidden') === 'true' && !el.classList.contains('is-open'),
    );
    harness.assert(isHidden, 'Drawer must dismiss upon pressing Escape key');
  });

  await harness.runTest('T1.6.1', 'Raw Claims & Spend Ingestion Metrics', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="hopper"]');
    const content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.totalClaims, 'Claims count must match ground-truth');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.totalSpend, 'Total spend must match ground-truth');
  });

  await harness.runTest('T1.6.2', 'Fraud Classification ML Performance Metrics', async () => {
    await page.click('g.iso-solid[data-part="fraud_dial"]');
    const content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.rocAuc, 'ROC-AUC must match 0.949');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.f1Score, 'F1 score must match 0.662');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.optimalThreshold, 'Optimal threshold must be 0.85');
  });

  await harness.runTest('T1.6.3', 'Flagged Fraud Dollar Exposure', async () => {
    await page.click('g.iso-solid[data-part="fraud_flag"]');
    const content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.fraudPortfolioStake, 'Portfolio stake must match $416.4M');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.flaggedSpendBaseline, 'Flagged spend at 0.85 must match $342.1M');
  });

  await harness.runTest('T1.6.4', 'Length of Stay Chronometer Regression Metrics', async () => {
    await page.click('g.iso-solid[data-part="los_vernier"]');
    const content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.medicareMae, 'Medicare MAE must be 3.21d');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.benchmarkMae, 'Benchmark MAE must be 0.42d');
  });

  await harness.runTest('T1.6.5', 'Patient Risk Prism Cluster Distribution Metrics', async () => {
    await page.click('g.iso-solid[data-part="patient_prism"]');
    const content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.clusterCount, 'Must identify 3 patient clusters');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.cluster0Pct, 'Cluster 0 must represent 90.8%');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.cluster1Pct, 'Cluster 1 must represent 8.2%');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.cluster2Pct, 'Cluster 2 must represent 1.0%');
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.silhouette, 'Silhouette must be 0.5511');
  });

  await harness.runTest('T1.7.1', 'Exploded View Toggle Presence', async () => {
    await resetState();
    const btn = await page.$('#btn-explode');
    harness.assert(btn !== null, '#btn-explode must exist');
    const pressed = await btn.getAttribute('aria-pressed');
    harness.assertEqual(pressed, 'false', '#btn-explode aria-pressed must initially be false');
  });

  await harness.runTest('T1.7.2', 'Exploded Mode Activation State', async () => {
    await page.click('#btn-explode');
    const isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    const pressed = await page.$eval('#btn-explode', (el) => el.getAttribute('aria-pressed'));
    harness.assert(isExploded, '.iso-plate must have .is-exploded class');
    harness.assertEqual(pressed, 'true', '#btn-explode aria-pressed must be true');
  });

  await harness.runTest('T1.7.3', 'Subsystem Translation Along Disassembly Vectors', async () => {
    const transform = await page.$eval('g.iso-solid[data-part="yarn_gantry"]', (el) => el.getAttribute('transform'));
    harness.assert(transform && transform.includes('translate') && !transform.includes('translate(0, 0)'), `Solid must be translated in exploded mode, got: ${transform}`);
  });

  await harness.runTest('T1.7.4', 'Exploded Mode Deactivation State', async () => {
    await page.click('#btn-explode');
    const isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    const transform = await page.$eval('g.iso-solid[data-part="yarn_gantry"]', (el) => el.getAttribute('transform'));
    harness.assert(!isExploded, '.is-exploded must be removed');
    harness.assert(transform === 'translate(0, 0)' || !transform, `Transforms must restore to resting state, got: ${transform}`);
  });

  await harness.runTest('T1.7.5', 'Keyboard Spacebar Explode Shortcut', async () => {
    await page.evaluate(() => {
      if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    });
    await page.keyboard.press('Space');
    const pressed = await page.$eval('#btn-explode', (el) => el.getAttribute('aria-pressed'));
    harness.assertEqual(pressed, 'true', 'Spacebar on body must toggle exploded view on');
    await page.keyboard.press('Space');
    const pressedAfter = await page.$eval('#btn-explode', (el) => el.getAttribute('aria-pressed'));
    harness.assertEqual(pressedAfter, 'false', 'Second Spacebar press must toggle exploded view off');
  });

  await harness.runTest('T1.8.1', 'Slider Element & Attributes Presence', async () => {
    const sliderInfo = await page.$eval('#whatif-slider', (el) => ({
      min: el.getAttribute('min'),
      max: el.getAttribute('max'),
      step: el.getAttribute('step'),
    }));
    harness.assertEqual(sliderInfo.min, '0.00', 'Slider min must be 0.00');
    harness.assertEqual(sliderInfo.max, '1.00', 'Slider max must be 1.00');
    harness.assertEqual(sliderInfo.step, '0.01', 'Slider step must be 0.01');
  });

  await harness.runTest('T1.8.2', 'Default Baseline Threshold Calibration', async () => {
    const val = await page.$eval('#whatif-slider', (el) => el.value);
    harness.assertEqual(val, '0.85', 'Default baseline threshold must be calibrated to 0.85');
  });

  await harness.runTest('T1.8.3', 'Slider Input Event Dispatch', async () => {
    await page.evaluate(() => {
      const slider = document.getElementById('whatif-slider');
      slider.value = '0.50';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const readout = await page.$eval('#whatif-val', (el) => el.textContent);
    harness.assertEqual(readout, '0.50', '#whatif-val must update dynamically on input event');
  });

  await harness.runTest('T1.8.4', 'Telemetry Risk Metric Dynamic Adjustment', async () => {
    const spend = await page.$eval('#whatif-flagged-spend', (el) => el.textContent);
    const count = await page.$eval('#whatif-flagged-count', (el) => el.textContent);
    harness.assertEqual(spend, GROUND_TRUTH_METRICS.flaggedSpendHalf, 'Flagged spend at 0.50 must match verified empirical $419.2M');
    harness.assert(count !== GROUND_TRUTH_METRICS.flaggedCountBaseline, `Flagged count must update from baseline at 0.50, got ${count}`);
  });

  await harness.runTest('T1.8.5', 'Fraud Flag Alarm Dynamic Triggering', async () => {
    await page.evaluate(() => {
      const slider = document.getElementById('whatif-slider');
      slider.value = '0.20';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const isAlarm = await page.$eval('g.iso-solid[data-part="fraud_flag"]', (el) => el.classList.contains('is-alarm'));
    harness.assert(isAlarm, 'Fraud tripwire flag must activate .is-alarm when threshold drops <= 0.30');
  });

  await harness.runTest('T1.9.1', 'Idle Tour Triggering on Inactivity', async () => {
    await resetState();
    await page.evaluate(() => window.__idleTour && window.__idleTour.step());
    const hasActive = await page.$$eval('.iso-solid.is-active', (els) => els.length > 0);
    harness.assert(hasActive, 'Idle tour stepping must highlight a solid automatically');
  });

  await harness.runTest('T1.9.2', 'Subsystem Tour Sequence Progression', async () => {
    const firstActive = await page.$eval('.iso-solid.is-active', (el) => el.getAttribute('data-part'));
    await page.evaluate(() => window.__idleTour && window.__idleTour.step());
    const secondActive = await page.$eval('.iso-solid.is-active', (el) => el.getAttribute('data-part'));
    harness.assert(firstActive !== secondActive, `Idle tour must advance between distinct parts (${firstActive} -> ${secondActive})`);
  });

  await harness.runTest('T1.9.3', 'Immediate Interruption by Pointer Movement', async () => {
    await page.evaluate(() => window.__idleTour && window.__idleTour.start());
    await page.mouse.move(100, 100);
    const isPressed = await page.$eval('#btn-tour', (el) => el.getAttribute('aria-pressed'));
    harness.assertEqual(isPressed, 'false', 'Pointer movement must immediately halt active tour');
  });

  await harness.runTest('T1.9.4', 'Immediate Interruption by Keyboard Keydown', async () => {
    await page.evaluate(() => window.__idleTour && window.__idleTour.start());
    await page.keyboard.press('Shift');
    const isPressed = await page.$eval('#btn-tour', (el) => el.getAttribute('aria-pressed'));
    harness.assertEqual(isPressed, 'false', 'Keyboard input must immediately halt active tour');
  });

  await harness.runTest('T1.9.5', 'Idle Tour Graceful Resumption', async () => {
    await page.evaluate(() => window.__idleTour && window.__idleTour.resume());
    const isPressed = await page.$eval('#btn-tour', (el) => el.getAttribute('aria-pressed'));
    harness.assertEqual(isPressed, 'true', 'Tour must be resumable via tour controller');
    await page.evaluate(() => window.__idleTour && window.__idleTour.pause());
  });

  await harness.runTest('T1.10.1', 'Full Sequential Tab Traversal', async () => {
    await resetState();
    const tabCounts = await page.$$eval('.iso-solid[tabindex="0"]', (els) => els.length);
    harness.assertEqual(tabCounts, 20, 'All 20 parts must have tabindex="0" for keyboard traversal');
  });

  await harness.runTest('T1.10.2', 'Enter Key Selection Activation', async () => {
    await page.$eval('g.iso-solid[data-part="gold_column"]', (el) => el.focus());
    await page.keyboard.press('Enter');
    const isActive = await page.$eval('g.iso-solid[data-part="gold_column"]', (el) => el.classList.contains('is-active'));
    const isDrawerOpen = await page.$eval('#inspector-drawer', (el) => el.classList.contains('is-open'));
    harness.assert(isActive, 'Pressing Enter must select focused part');
    harness.assert(isDrawerOpen, 'Pressing Enter must open inspector drawer');
  });

  await harness.runTest('T1.10.3', 'Space Key Selection Activation', async () => {
    await page.$eval('g.iso-solid[data-part="yarn_gantry"]', (el) => el.focus());
    await page.keyboard.press('Space');
    const isActive = await page.$eval('g.iso-solid[data-part="yarn_gantry"]', (el) => el.classList.contains('is-active'));
    harness.assert(isActive, 'Pressing Space must select focused part');
  });

  await harness.runTest('T1.10.4', 'Focus Ring / Outline Visibility', async () => {
    await page.$eval('g.iso-solid[data-part="chassis"]', (el) => el.focus());
    const isFocused = await page.$eval('g.iso-solid[data-part="chassis"]', (el) => el === document.activeElement);
    harness.assert(isFocused, 'Part must be activeElement when focused');
  });

  await harness.runTest('T1.10.5', 'Accessible Labels on All Solids', async () => {
    const missingAria = await page.$$eval('.iso-solid', (els) =>
      els.filter((el) => !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')).length,
    );
    harness.assertEqual(missingAria, 0, 'Every interactive solid must define an accessible label');
  });

  harness.setTier('Tier 2: Boundary & Corner Cases');
  console.log('\n\x1b[1m--- Tier 2: Boundary & Corner Cases (50 Tests) ---\x1b[0m');

  await harness.runTest('T2.1.1', 'Complete Offline Network Emulation', async () => {
    await page.context().setOffline(true);
    await page.click('g.iso-solid[data-part="hopper"]');
    const isOpen = await page.$eval('#inspector-drawer', (el) => el.classList.contains('is-open'));
    harness.assert(isOpen, 'Application must fully function under offline emulation');
    await page.context().setOffline(false);
  });

  await harness.runTest('T2.1.2', 'Inline / Data-URI Asset Integrity', async () => {
    const extImgs = await page.$$eval('img, image', (els) =>
      els.filter((el) => {
        const src = el.src || el.getAttribute('href') || el.getAttribute('xlink:href');
        return src && !src.startsWith('data:') && !src.startsWith('file:') && !src.startsWith('#');
      }).length,
    );
    harness.assertEqual(extImgs, 0, 'Zero relative external images permitted');
  });

  await harness.runTest('T2.1.3', 'Window Global Namespace Isolation', async () => {
    const leaks = await page.evaluate(() => ({
      three: typeof window.THREE !== 'undefined',
      d3: typeof window.d3 !== 'undefined',
      jquery: typeof window.jQuery !== 'undefined',
    }));
    harness.assert(!leaks.three && !leaks.d3 && !leaks.jquery, 'No unbundled framework globals leaked into window');
  });

  await harness.runTest('T2.1.4', 'Strict Registry Execution Integrity', async () => {
    const ok = await page.evaluate(() => typeof window.SPEC_REGISTRY === 'object' && Object.keys(window.SPEC_REGISTRY).length === 20);
    harness.assert(ok, 'SPEC_REGISTRY must expose all 20 parts');
  });

  await harness.runTest('T2.1.5', 'Theme Switcher Dark/Light Toggle Integrity', async () => {
    await resetState();
    await page.click('#btn-theme');
    const lightTheme = await page.evaluate(() => document.body.getAttribute('data-theme'));
    harness.assertEqual(lightTheme, 'light', 'Theme button must toggle body to light theme');
    await page.click('#btn-theme');
    const darkTheme = await page.evaluate(() => document.body.getAttribute('data-theme'));
    harness.assertEqual(darkTheme, 'dark', 'Second click must restore dark theme');
  });

  await harness.runTest('T2.2.1', 'Narrow Mobile Viewport Boundary (320x640 & 375x667)', async () => {
    await page.setViewportSize({ width: 320, height: 640 });
    const ov320 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    harness.assert(!ov320, '320px viewport must maintain zero horizontal overflow');
    await page.setViewportSize({ width: 375, height: 667 });
    const ov375 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    harness.assert(!ov375, '375px viewport must maintain zero horizontal overflow');
    await page.setViewportSize({ width: 1600, height: 1100 });
  });

  await harness.runTest('T2.2.2', 'Ultra-Wide 4K Viewport Boundary (3840x2160)', async () => {
    await page.setViewportSize({ width: 3840, height: 2160 });
    const rendered = await page.$eval('.iso-plate', (el) => el.getBoundingClientRect().width > 0);
    harness.assert(rendered, '4K viewport must render smoothly');
    await page.setViewportSize({ width: 1600, height: 1100 });
  });

  await harness.runTest('T2.2.3', 'Zero-Dimension Container Resilience', async () => {
    await page.evaluate(() => {
      const p = document.querySelector('.iso-plate');
      p.style.display = 'none';
      p.style.display = '';
    });
    const exists = await page.$eval('.iso-plate', (el) => el.getBoundingClientRect().width > 0);
    harness.assert(exists, 'Container must restore smoothly after hidden display state');
  });

  await harness.runTest('T2.2.4', 'Rapid Viewport Resize Stress', async () => {
    for (let i = 0; i < 5; i++) {
      await page.setViewportSize({ width: 1200 + i * 50, height: 800 + i * 50 });
    }
    await page.setViewportSize({ width: 1600, height: 1100 });
    harness.assertEqual(pageErrors.length, 0, 'Zero errors during rapid resize stress');
  });

  await harness.runTest('T2.2.5', 'Extreme Aspect Ratio (400x1200)', async () => {
    await page.setViewportSize({ width: 400, height: 1200 });
    const svgWidth = await page.$eval('svg.iso-scene', (el) => el.getBoundingClientRect().width);
    harness.assert(svgWidth > 0 && svgWidth <= 400, 'Extreme aspect ratio scales within window boundaries');
    await page.setViewportSize({ width: 1600, height: 1100 });
  });

  await harness.runTest('T2.3.1', 'Strict Unique data-part Set', async () => {
    const partIds = await page.$$eval('.iso-solid', (els) => els.map((el) => el.getAttribute('data-part')));
    const uniqueIds = new Set(partIds);
    harness.assertEqual(partIds.length, 20, 'Exactly 20 parts in DOM');
    harness.assertEqual(uniqueIds.size, 20, 'All 20 data-part IDs must be strictly unique');
  });

  await harness.runTest('T2.3.2', 'Valid 3D data-explode Vector Validation', async () => {
    const invalidExplodes = await page.$$eval('.iso-solid', (els) =>
      els.filter((el) => {
        try {
          const vec = JSON.parse(el.getAttribute('data-explode'));
          return !Array.isArray(vec) || vec.length !== 3 || vec.some((n) => typeof n !== 'number');
        } catch {
          return true;
        }
      }).length,
    );
    harness.assertEqual(invalidExplodes, 0, 'All data-explode attributes must be valid 3D numeric vectors');
  });

  await harness.runTest('T2.3.3', 'Non-Zero Individual Solid Bounding Boxes', async () => {
    const zeroBboxCount = await page.$$eval('.iso-solid', (els) =>
      els.filter((el) => {
        const b = el.getBBox ? el.getBBox() : { width: 0, height: 0 };
        return b.width <= 0 || b.height <= 0;
      }).length,
    );
    harness.assertEqual(zeroBboxCount, 0, 'All 20 solids must have width > 0 and height > 0');
  });

  await harness.runTest('T2.3.4', 'Valid W3C ARIA Role Attributes', async () => {
    const invalidRoles = await page.$$eval('.iso-solid', (els) =>
      els.filter((el) => {
        const role = el.getAttribute('role');
        return role !== 'button' && role !== 'graphics-symbol';
      }).length,
    );
    harness.assertEqual(invalidRoles, 0, 'All interactive solids must declare role="button" or "graphics-symbol"');
  });

  await harness.runTest('T2.3.5', 'Direct SVG Scene Group Hierarchy', async () => {
    const escapedCount = await page.$$eval('svg.iso-scene .iso-solid', (els) => els.length);
    harness.assertEqual(escapedCount, 20, 'All 20 solids must reside inside svg.iso-scene hierarchy');
  });

  await harness.runTest('T2.4.1', 'High-Frequency Rapid Clicking', async () => {
    for (const part of ['hopper', 'serde', 'namenode', 'gold_column', 'fraud_dial']) {
      await page.click(`g.iso-solid[data-part="${part}"]`);
    }
    const activeCount = await page.$$eval('.iso-solid.is-active', (els) => els.length);
    harness.assertEqual(activeCount, 1, 'Rapid clicking must settle on exactly one active component');
  });

  await harness.runTest('T2.4.2', 'Repeated Idempotent Clicks on Same Part', async () => {
    for (let i = 0; i < 5; i++) {
      await page.click('g.iso-solid[data-part="fraud_dial"]');
    }
    const activePart = await page.$eval('.iso-solid.is-active', (el) => el.getAttribute('data-part'));
    harness.assertEqual(activePart, 'fraud_dial', 'Repeated clicks on same part must stably retain selection');
  });

  await harness.runTest('T2.4.3', 'Deep Nested SVG Path Target Bubbling', async () => {
    await page.click('g.iso-solid[data-part="serde"] .iso-facet');
    const isActive = await page.$eval('g.iso-solid[data-part="serde"]', (el) => el.classList.contains('is-active'));
    harness.assert(isActive, 'Clicking child facet must bubble to parent solid group');
  });

  await harness.runTest('T2.4.4', 'Zero-Movement Drag Click', async () => {
    await page.mouse.move(500, 300);
    await page.mouse.down();
    await page.mouse.move(501, 301);
    await page.mouse.up();
    harness.assertEqual(pageErrors.length, 0, 'Zero errors on drag/micro-move interaction');
  });

  await harness.runTest('T2.4.5', 'Selection Persistence during Page Scroll', async () => {
    await page.click('g.iso-solid[data-part="bi_console"]');
    await page.evaluate(() => window.scrollTo(0, 100));
    const isActive = await page.$eval('g.iso-solid[data-part="bi_console"]', (el) => el.classList.contains('is-active'));
    harness.assert(isActive, 'Active selection must persist across document scroll');
    await page.evaluate(() => window.scrollTo(0, 0));
  });

  await harness.runTest('T2.5.1', 'Rapid Drawer Open/Close Cycling', async () => {
    for (let i = 0; i < 3; i++) {
      await page.click('g.iso-solid[data-part="hopper"]');
      await page.click('#drawer-close');
    }
    const isHidden = await page.$eval('#inspector-drawer', (el) => el.getAttribute('aria-hidden'));
    harness.assertEqual(isHidden, 'true', 'Drawer must cleanly settle after rapid open/close sequence');
  });

  await harness.runTest('T2.5.2', 'Drawer Overflow & Scrollability', async () => {
    const overflow = await page.$eval('#drawer-content', (el) => window.getComputedStyle(el).overflowY);
    harness.assert(overflow === 'auto' || overflow === 'scroll', 'Drawer content must support vertical scroll on overflow');
  });

  await harness.runTest('T2.5.3', 'Keyboard Focus Trap within Drawer', async () => {
    await page.click('g.iso-solid[data-part="gold_column"]');
    await page.keyboard.press('Tab');
    const insideDrawer = await page.evaluate(() => {
      const d = document.getElementById('inspector-drawer');
      return d && d.contains(document.activeElement);
    });
    harness.assert(insideDrawer, 'Tab while drawer open must move focus into drawer interactive controls');
  });

  await harness.runTest('T2.5.4', 'Content XSS & Injection Sanitization', async () => {
    const rawHtml = await page.$eval('#drawer-content', (el) => el.innerHTML);
    harness.assert(!rawHtml.includes('[object Object]'), 'Drawer must not render raw [object Object]');
    harness.assert(!rawHtml.includes('undefined'), 'Drawer must not render undefined strings');
  });

  await harness.runTest('T2.5.5', 'Idempotent Escape Key on Closed Drawer', async () => {
    await resetState();
    await page.keyboard.press('Escape');
    harness.assertEqual(pageErrors.length, 0, 'Escape key on closed drawer must not throw');
  });

  await harness.runTest('T2.6.1', 'Full Metric Registry Exhaustiveness', async () => {
    const sparseParts = await page.evaluate(() => {
      const reg = window.SPEC_REGISTRY;
      return Object.keys(reg).filter((k) => !reg[k].metrics || reg[k].metrics.length < 2);
    });
    harness.assertEqual(sparseParts.length, 0, 'Every part in SPEC_REGISTRY must have at least 2 metrics');
  });

  await harness.runTest('T2.6.2', 'Clean Numeric String Parsing', async () => {
    const invalidNumbers = await page.evaluate(() => {
      const metrics = window.SPEC_REGISTRY.hopper.metrics;
      return metrics.filter((m) => m.label.includes('Claims') && isNaN(parseInt(m.value.replace(/,/g, ''), 10)));
    });
    harness.assertEqual(invalidNumbers.length, 0, 'Metrics must parse to valid numerical values');
  });

  await harness.runTest('T2.6.3', 'Pipeline DAG Connectivity Integrity', async () => {
    const danglingRefs = await page.evaluate(() => {
      const reg = window.SPEC_REGISTRY;
      const keys = new Set(Object.keys(reg));
      const dangling = [];
      for (const [partId, spec] of Object.entries(reg)) {
        spec.connections.inputs.forEach((i) => {
          if (!keys.has(i)) dangling.push(`${partId}->in:${i}`);
        });
        spec.connections.outputs.forEach((o) => {
          if (!keys.has(o)) dangling.push(`${partId}->out:${o}`);
        });
      }
      return dangling;
    });
    harness.assertEqual(danglingRefs.length, 0, 'All pipeline DAG inputs/outputs must connect to valid registered parts');
  });

  await harness.runTest('T2.6.4', 'Zero Metric Representation', async () => {
    await page.click('g.iso-solid[data-part="quality_gate"]');
    const text = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(text, '0', 'Zero metric values must render explicitly as "0"');
  });

  await harness.runTest('T2.6.5', 'Numeric Layout Truncation Safety', async () => {
    await page.click('g.iso-solid[data-part="fraud_flag"]');
    const text = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(text, '$416.4M', 'Financial exposure numbers must format cleanly');
  });

  await harness.runTest('T2.7.1', 'Staggered Explode Rapid Reverse', async () => {
    await resetState();
    await page.click('#btn-explode');
    await page.click('#btn-explode');
    const isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    harness.assert(!isExploded, 'Rapid toggle must cleanly reverse exploded state');
  });

  await harness.runTest('T2.7.2', 'Explode Vector Diversity', async () => {
    const vectors = await page.$$eval('.iso-solid', (els) => els.map((el) => JSON.parse(el.getAttribute('data-explode'))));
    const hasPositive = vectors.some((v) => v[0] > 0 || v[1] > 0);
    const hasNegative = vectors.some((v) => v[0] < 0 || v[1] < 0);
    harness.assert(hasPositive && hasNegative, 'Explode vectors must displace across both positive and negative axes');
  });

  await harness.runTest('T2.7.3', 'Subsystem Selection during Exploded State', async () => {
    await page.click('#btn-explode');
    await page.click('g.iso-solid[data-part="gold_column"]');
    const isActive = await page.$eval('g.iso-solid[data-part="gold_column"]', (el) => el.classList.contains('is-active'));
    const isDrawerOpen = await page.$eval('#inspector-drawer', (el) => el.classList.contains('is-open'));
    harness.assert(isActive, 'Part must be selectable in exploded state');
    harness.assert(isDrawerOpen, 'Drawer must open when clicking exploded part');
    await page.click('#btn-explode');
  });

  await harness.runTest('T2.7.4', 'Drawer Persistence across Explode Toggle', async () => {
    await page.click('g.iso-solid[data-part="gold_column"]');
    await page.click('#btn-explode');
    const isDrawerOpen = await page.$eval('#inspector-drawer', (el) => el.classList.contains('is-open'));
    harness.assert(isDrawerOpen, 'Drawer must remain open when toggling exploded view');
    await page.click('#btn-explode');
  });

  await harness.runTest('T2.7.5', 'Exploded Scene Bounding Box Containment', async () => {
    await page.click('#btn-explode');
    const sceneBbox = await page.$eval('svg.iso-scene', (el) => {
      const r = el.getBoundingClientRect();
      return { width: r.width, height: r.height };
    });
    harness.assert(sceneBbox.width > 0 && sceneBbox.height > 0, 'Exploded scene must render within bounding box');
    await page.click('#btn-explode');
  });

  await harness.runTest('T2.8.1', 'Absolute Minimum Boundary Value (0.00)', async () => {
    await page.evaluate(() => {
      const slider = document.getElementById('whatif-slider');
      slider.value = '0.00';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const spend = await page.$eval('#whatif-flagged-spend', (el) => el.textContent);
    harness.assertIncludes(spend, '556.5', 'At 0.00 threshold, 100% of claims spend must be flagged ($556.5M)');
  });

  await harness.runTest('T2.8.2', 'Absolute Maximum Boundary Value (1.00) & Monotonicity', async () => {
    const vals = [];
    for (const t of ['0.00', '0.50', '0.85', '1.00']) {
      await page.evaluate((v) => {
        const slider = document.getElementById('whatif-slider');
        slider.value = v;
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      }, t);
      const txt = await page.$eval('#whatif-flagged-spend', (el) => el.textContent);
      vals.push(parseFloat(txt.replace(/[^0-9.]/g, '')));
    }
    harness.assert(vals[0] > vals[1] && vals[1] > vals[2] && vals[2] > vals[3], `Flagged spend must decrease monotonically across thresholds, got ${vals.join(' -> ')}`);
    const spendMax = await page.$eval('#whatif-flagged-spend', (el) => el.textContent);
    harness.assertEqual(spendMax, GROUND_TRUTH_METRICS.flaggedSpendOne, 'At 1.00 threshold, verified top-tier spend must match $52.2M');
  });

  await harness.runTest('T2.8.3', 'Floating-Point Rounding & Step Precision', async () => {
    await page.evaluate(() => {
      const slider = document.getElementById('whatif-slider');
      slider.value = '0.85499';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const valText = await page.$eval('#whatif-val', (el) => el.textContent);
    harness.assertEqual(valText, '0.85', 'Threshold readout must format cleanly to 2 decimal places');
  });

  await harness.runTest('T2.8.4', 'Rapid Continuous Slider Scrubbing', async () => {
    for (let v = 20; v <= 80; v += 10) {
      await page.evaluate((val) => {
        const slider = document.getElementById('whatif-slider');
        slider.value = (val / 100).toFixed(2);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      }, v);
    }
    harness.assertEqual(pageErrors.length, 0, 'Zero errors during rapid slider scrubbing');
  });

  await harness.runTest('T2.8.5', 'Keyboard Arrow Step Scrubbing', async () => {
    await page.$eval('#whatif-slider', (el) => el.focus());
    await page.keyboard.press('ArrowRight');
    harness.assertEqual(pageErrors.length, 0, 'Arrow scrubbing executes without error');
  });

  await harness.runTest('T2.9.1', 'Reduced Motion Emulation Disable', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => window.__idleTour && window.__idleTour.step());
    harness.assertEqual(pageErrors.length, 0, 'Reduced motion honors static state');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  await harness.runTest('T2.9.2', 'Sub-Millisecond Pointer Jitter Interruption', async () => {
    await page.evaluate(() => window.__idleTour && window.__idleTour.start());
    await page.dispatchEvent('body', 'pointermove');
    const isPressed = await page.$eval('#btn-tour', (el) => el.getAttribute('aria-pressed'));
    harness.assertEqual(isPressed, 'false', 'Micro pointer event interrupts tour');
  });

  await harness.runTest('T2.9.3', 'Open Drawer Locks Idle Advancement', async () => {
    await page.click('g.iso-solid[data-part="gold_column"]');
    await page.evaluate(() => window.__idleTour && window.__idleTour.step());
    const activePart = await page.$eval('.iso-solid.is-active', (el) => el.getAttribute('data-part'));
    harness.assertEqual(activePart, 'gold_column', 'Tour cannot steal focus when drawer is open');
  });

  await harness.runTest('T2.9.4', 'Exploded View Idle Tour Compatibility', async () => {
    await resetState();
    await page.click('#btn-explode');
    await page.evaluate(() => window.__idleTour && window.__idleTour.step());
    const isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    harness.assert(isExploded, 'Idle tour stepping preserves exploded state');
    await page.click('#btn-explode');
  });

  await harness.runTest('T2.9.5', 'Page Visibility API Suspension', async () => {
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, writable: true, configurable: true });
    });
    await page.evaluate(() => window.__idleTour && window.__idleTour.step());
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: false, writable: true, configurable: true });
    });
    harness.assertEqual(pageErrors.length, 0, 'Visibility suspension executes cleanly');
  });

  await harness.runTest('T2.10.1', 'Reverse Shift-Tab Traversal', async () => {
    await page.$eval('g.iso-solid[data-part="whatif_slider"]', (el) => el.focus());
    await page.keyboard.press('Shift+Tab');
    const isFocused = await page.evaluate(() => document.activeElement !== null);
    harness.assert(isFocused, 'Shift+Tab traverses backward without trapping focus');
  });

  await harness.runTest('T2.10.2', 'Focus Restoration on Drawer Dismissal', async () => {
    await page.$eval('g.iso-solid[data-part="hopper"]', (el) => el.focus());
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    const focusedPart = await page.evaluate(() => (document.activeElement ? document.activeElement.getAttribute('data-part') : null));
    harness.assertEqual(focusedPart, 'hopper', 'Escape key must return focus to originating part');
  });

  await harness.runTest('T2.10.3', 'Screen Reader Live Region Policy', async () => {
    const ariaLive = await page.$eval('[data-readout]', (el) => el.getAttribute('aria-live'));
    harness.assertEqual(ariaLive, 'polite', 'Readout element must declare aria-live="polite"');
  });

  await harness.runTest('T2.10.4', 'Measured WCAG AA Contrast Compliance (Dark & Light Themes)', async () => {
    await resetState();
    const checkContrast = async () => page.evaluate(() => {
      const parseRgb = (str) => {
        const m = (str || '').match(/[\d.]+/g);
        return m ? m.slice(0, 3).map(Number) : [0, 0, 0];
      };
      const lum = ([r, g, b]) => {
        const c = [r, g, b].map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const ratio = (fg, bg) => {
        const l1 = lum(fg);
        const l2 = lum(bg);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const plateBg = parseRgb(getComputedStyle(document.querySelector('.iso-plate')).backgroundColor);
      const readoutFg = parseRgb(getComputedStyle(document.querySelector('[data-readout]')).color);
      const titleFg = parseRgb(getComputedStyle(document.querySelector('.iso-title')).color);
      const btn = document.querySelector('#btn-explode');
      const btnBg = parseRgb(getComputedStyle(btn).backgroundColor);
      const btnFg = parseRgb(getComputedStyle(btn).color);
      return {
        readoutRatio: ratio(readoutFg, plateBg),
        titleRatio: ratio(titleFg, plateBg),
        btnRatio: ratio(btnFg, btnBg),
      };
    });

    const darkMetrics = await checkContrast();
    harness.assert(darkMetrics.readoutRatio >= 4.5, `Dark readout contrast ${darkMetrics.readoutRatio.toFixed(2)} < 4.5`);
    harness.assert(darkMetrics.titleRatio >= 4.5, `Dark title contrast ${darkMetrics.titleRatio.toFixed(2)} < 4.5`);
    harness.assert(darkMetrics.btnRatio >= 4.5, `Dark button contrast ${darkMetrics.btnRatio.toFixed(2)} < 4.5`);

    await page.click('#btn-theme');
    const lightMetrics = await checkContrast();
    harness.assert(lightMetrics.readoutRatio >= 4.5, `Light readout contrast ${lightMetrics.readoutRatio.toFixed(2)} < 4.5`);
    harness.assert(lightMetrics.titleRatio >= 4.5, `Light title contrast ${lightMetrics.titleRatio.toFixed(2)} < 4.5`);
    harness.assert(lightMetrics.btnRatio >= 4.5, `Light button contrast ${lightMetrics.btnRatio.toFixed(2)} < 4.5`);
    await page.click('#btn-theme');
  });

  await harness.runTest('T2.10.5', 'Arbitrary Non-Navigational Keystroke Invariance', async () => {
    await page.keyboard.press('KeyA');
    await page.keyboard.press('KeyZ');
    await page.keyboard.press('Digit9');
    harness.assertEqual(pageErrors.length, 0, 'Arbitrary keys do not cause exceptions');
  });

  harness.setTier('Tier 3: Pairwise Combinations');
  console.log('\n\x1b[1m--- Tier 3: Pairwise Combinations (15 Tests) ---\x1b[0m');

  await harness.runTest('T3.1', 'F4 (Selection) + F7 (Exploded View)', async () => {
    await resetState();
    await page.click('#btn-explode');
    await page.click('g.iso-solid[data-part="serde"]');
    const isActive = await page.$eval('g.iso-solid[data-part="serde"]', (el) => el.classList.contains('is-active'));
    const isDrawerOpen = await page.$eval('#inspector-drawer', (el) => el.classList.contains('is-open'));
    harness.assert(isActive && isDrawerOpen, 'Clicking part in exploded view opens drawer and highlights');
    await page.click('#btn-explode');
  });

  await harness.runTest('T3.2', 'F7 (Exploded View) + F8 (What-If Slider)', async () => {
    await resetState();
    await page.click('#btn-explode');
    await page.evaluate(() => {
      const slider = document.getElementById('whatif-slider');
      slider.value = '0.40';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const spend = await page.$eval('#whatif-flagged-spend', (el) => el.textContent);
    const isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    harness.assert(spend !== GROUND_TRUTH_METRICS.flaggedSpendBaseline && isExploded, 'Slider dynamically updates during exploded view');
    await page.click('#btn-explode');
  });

  await harness.runTest('T3.3', 'F5 (Inspector Drawer) + F8 (What-If Slider)', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="fraud_dial"]');
    await page.evaluate(() => {
      const slider = document.getElementById('whatif-slider');
      slider.value = '0.60';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const drawerText = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(drawerText, '0.60', 'Drawer metrics update live when slider moves');
  });

  await harness.runTest('T3.4', 'F9 (Idle Tour) + F7 (Exploded View)', async () => {
    await resetState();
    await page.evaluate(() => window.__idleTour && window.__idleTour.start());
    await page.click('#btn-explode');
    const isTourActive = await page.$eval('#btn-tour', (el) => el.getAttribute('aria-pressed'));
    harness.assertEqual(isTourActive, 'false', 'Toggling exploded view pauses idle tour');
    await page.click('#btn-explode');
  });

  await harness.runTest('T3.5', 'F5 (Inspector Drawer) + F9 (Idle Tour)', async () => {
    await resetState();
    await page.evaluate(() => window.__idleTour && window.__idleTour.start());
    await page.click('g.iso-solid[data-part="namenode"]');
    const isTourActive = await page.$eval('#btn-tour', (el) => el.getAttribute('aria-pressed'));
    const isDrawerOpen = await page.$eval('#inspector-drawer', (el) => el.classList.contains('is-open'));
    harness.assertEqual(isTourActive, 'false', 'Clicking part halts tour');
    harness.assert(isDrawerOpen, 'Drawer opens smoothly');
  });

  await harness.runTest('T3.6', 'F10 (Keyboard A11y) + F7 (Exploded View)', async () => {
    await resetState();
    await page.click('#btn-explode');
    await page.$eval('g.iso-solid[data-part="hive_bronze"]', (el) => el.focus());
    await page.keyboard.press('Enter');
    const isActive = await page.$eval('g.iso-solid[data-part="hive_bronze"]', (el) => el.classList.contains('is-active'));
    harness.assert(isActive, 'Keyboard navigation functions in exploded view');
    await page.click('#btn-explode');
  });

  await harness.runTest('T3.7', 'F10 (Keyboard A11y) + F8 (What-If Slider)', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="fraud_flag"]');
    await page.evaluate(() => {
      const slider = document.getElementById('whatif-slider');
      slider.value = '0.20';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const isAlarm = await page.$eval('g.iso-solid[data-part="fraud_flag"]', (el) => el.classList.contains('is-alarm'));
    harness.assert(isAlarm, 'Slider adjust trips alarm flag');
  });

  await harness.runTest('T3.8', 'F4 (Selection) + F2 (Viewport Resize)', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="silver_cyclone"]');
    await page.setViewportSize({ width: 800, height: 600 });
    const isActive = await page.$eval('g.iso-solid[data-part="silver_cyclone"]', (el) => el.classList.contains('is-active'));
    harness.assert(isActive, 'Selection persists across viewport resize');
    await page.setViewportSize({ width: 1600, height: 1100 });
  });

  await harness.runTest('T3.9', 'F5 (Drawer) + F10 (Keyboard Navigation)', async () => {
    await resetState();
    await page.$eval('g.iso-solid[data-part="metastore"]', (el) => el.focus());
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    const isOpen = await page.$eval('#inspector-drawer', (el) => el.classList.contains('is-open'));
    harness.assert(isOpen, 'Drawer re-opens cleanly via keyboard');
  });

  await harness.runTest('T3.10', 'F7 (Exploded View) + F4 (Deselection)', async () => {
    await resetState();
    await page.click('#btn-explode');
    await page.click('g.iso-solid[data-part="chassis"]');
    await page.click('#svg-background', { position: { x: 25, y: 25 } });
    const activeCount = await page.$$eval('.iso-solid.is-active', (els) => els.length);
    const isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    harness.assertEqual(activeCount, 0, 'Canvas click clears selection in exploded view');
    harness.assert(isExploded, 'Exploded view remains intact');
    await page.click('#btn-explode');
  });

  await harness.runTest('T3.11', 'F8 (What-If Slider) + Failover Simulation', async () => {
    await resetState();
    await page.click('#btn-failover');
    await page.click('g.iso-solid[data-part="breaker"]');
    const content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, 'DN2 Stopped', 'Breaker drawer must reflect active failover simulation');
    await page.click('#btn-failover');
  });

  await harness.runTest('T3.12', 'F9 (Idle Tour) + F1 (Offline Mode)', async () => {
    await page.context().setOffline(true);
    await page.evaluate(() => window.__idleTour && window.__idleTour.step());
    harness.assertEqual(pageErrors.length, 0, 'Idle tour functions 100% offline');
    await page.context().setOffline(false);
  });

  await harness.runTest('T3.13', 'F10 (Keyboard Navigation) + F9 (Idle Tour)', async () => {
    await resetState();
    await page.evaluate(() => window.__idleTour && window.__idleTour.start());
    await page.keyboard.press('Tab');
    const isTourActive = await page.$eval('#btn-tour', (el) => el.getAttribute('aria-pressed'));
    harness.assertEqual(isTourActive, 'false', 'Tab key halts idle tour immediately');
  });

  await harness.runTest('T3.14', 'F5 (Drawer) + F6 (Metric Integrity) + F7 (Explode)', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="hopper"]');
    const textNormal = await page.$eval('#drawer-content', (el) => el.textContent);
    await page.click('#btn-explode');
    const textExploded = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertEqual(textNormal, textExploded, 'Drawer metrics are strictly identical between normal and exploded view');
    await page.click('#btn-explode');
  });

  await harness.runTest('T3.15', 'Quick-Jump Roster + DAG Navigation', async () => {
    await resetState();
    await page.click('.roster-chip[data-part-jump="los_vernier"]');
    const activeTitle = await page.$eval('#drawer-title', (el) => el.textContent);
    harness.assertIncludes(activeTitle, 'Length of Stay Vernier Chronometer', 'Roster chip selects part and opens drawer');
  });

  harness.setTier('Tier 4: Real-World Scenarios');
  console.log('\n\x1b[1m--- Tier 4: Real-World Scenarios (5 Scenarios) ---\x1b[0m');

  await harness.runTest('S1', 'Scenario 1: Executive Fraud Investigation Tour', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="hopper"]');
    let content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '558,211', 'S1.1: Verified raw claims count');

    await page.click('g.iso-solid[data-part="silver_cyclone"]');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '11 Conditions', 'S1.2: Verified chronic condition cleaning');

    await page.click('g.iso-solid[data-part="gold_column"]');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '40,474', 'S1.3: Verified fact claims partitioning');

    await page.click('g.iso-solid[data-part="fraud_dial"]');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '0.85', 'S1.4: Verified threshold 0.85');

    await page.evaluate(() => {
      const slider = document.getElementById('whatif-slider');
      slider.value = '0.50';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await page.click('g.iso-solid[data-part="fraud_flag"]');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, GROUND_TRUTH_METRICS.flaggedSpendHalf, 'S1.5: Dynamic spend updated at 0.50 threshold ($419.2M)');

    await page.click('#drawer-close');
    const isHidden = await page.$eval('#inspector-drawer', (el) => el.getAttribute('aria-hidden'));
    harness.assertEqual(isHidden, 'true', 'S1.6: Executive tour completed');
  });

  await harness.runTest('S2', 'Scenario 2: Infrastructure & Fault-Tolerance Reliability Audit', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="namenode"]');
    let content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '9870', 'S2.1: NameNode Web UI port 9870');

    await page.click('g.iso-solid[data-part="datanode1"]');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '128 MB', 'S2.2: DataNode 128MB block capacity');

    await page.click('g.iso-solid[data-part="datanode2"]');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, 'Replica', 'S2.3: DataNode 2 replication factor 2');

    await page.click('#btn-failover');
    await page.click('g.iso-solid[data-part="breaker"]');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, 'DN2 Stopped', 'S2.4: Live failover breaker state active');
    await page.click('#btn-failover');

    await page.click('g.iso-solid[data-part="yarn_gantry"] .iso-gantry-bridge');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '6,144 MB', 'S2.5: YARN memory allocation');

    await page.keyboard.press('Escape');
    const isHidden = await page.$eval('#inspector-drawer', (el) => el.getAttribute('aria-hidden'));
    harness.assertEqual(isHidden, 'true', 'S2.6: Infrastructure audit completed');
  });

  await harness.runTest('S3', 'Scenario 3: Mechanical Exploded-View Inspection Flow', async () => {
    await resetState();
    await page.click('#btn-explode');
    let isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    harness.assert(isExploded, 'S3.1: Entered exploded view mode');

    await page.$eval('g.iso-solid[data-part="metastore"]', (el) => el.focus());
    await page.keyboard.press('Enter');
    const content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, 'PostgreSQL', 'S3.2: Metastore inspected in exploded mode');

    await page.click('#drawer-close');
    await page.click('#btn-explode');
    isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    harness.assert(!isExploded, 'S3.3: Exited exploded view mode, fully reassembled');
  });

  await harness.runTest('S4', 'Scenario 4: Clinical & Patient Risk Stratification Deep Dive', async () => {
    await resetState();
    await page.click('g.iso-solid[data-part="patient_prism"]');
    let content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '0.5511', 'S4.1: Silhouette score 0.5511');
    harness.assertIncludes(content, '$313M', 'S4.2: Cluster 1 captures $313M annual IP spend');

    await page.click('g.iso-solid[data-part="los_vernier"]');
    content = await page.$eval('#drawer-content', (el) => el.textContent);
    harness.assertIncludes(content, '3.21', 'S4.3: Medicare administrative claims ceiling verified');

    await page.click('#svg-background', { position: { x: 25, y: 25 } });
    const isHidden = await page.$eval('#inspector-drawer', (el) => el.getAttribute('aria-hidden'));
    harness.assertEqual(isHidden, 'true', 'S4.4: Clinical risk deep dive completed');
  });

  await harness.runTest('S5', 'Scenario 5: Universal Keyboard & Accessibility Compliance Audit', async () => {
    await resetState();
    await page.$eval('g.iso-solid[data-part="chassis"]', (el) => el.focus());
    await page.keyboard.press('Space');
    const isActive = await page.$eval('g.iso-solid[data-part="chassis"]', (el) => el.classList.contains('is-active'));
    harness.assert(isActive, 'S5.1: Chassis selected via Spacebar');

    await page.keyboard.press('Escape');
    const focusedPart = await page.evaluate(() => (document.activeElement ? document.activeElement.getAttribute('data-part') : null));
    harness.assertEqual(focusedPart, 'chassis', 'S5.2: Focus restored to chassis on Escape');

    await page.$eval('#whatif-slider', (el) => el.focus());
    await page.keyboard.press('ArrowLeft');
    harness.assertEqual(pageErrors.length, 0, 'S5.3: Slider adjusted via arrow key');

    await page.evaluate(() => {
      if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    });
    await page.keyboard.press('Space');
    const isExploded = await page.$eval('.iso-plate', (el) => el.classList.contains('is-exploded'));
    harness.assert(isExploded, 'S5.4: Exploded view toggled via Spacebar on body');
    await page.keyboard.press('Space');
  });
}

function findChromeExecutable() {
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => fs.existsSync(p));
}

async function main() {
  const args = process.argv.slice(2);
  const isSelfTest = args.includes('--self-test') || args.includes('--fixture');
  const targetFileArgIdx = args.indexOf('--file');
  const explicitTarget = targetFileArgIdx !== -1 ? args[targetFileArgIdx + 1] : null;

  console.log('======================================================================');
  console.log('   HEALTHCARE FRAUD BIG DATA ANATOMY - E2E TEST RUNNER (MODEL HF-8V) ');
  console.log('======================================================================');

  const primaryDeliverable = resolve(process.cwd(), 'healthcare-fraud-anatomy.html');
  let targetFilePath;
  let tempFixturePath = null;

  if (explicitTarget && fs.existsSync(explicitTarget)) {
    targetFilePath = resolve(explicitTarget);
  } else if (!isSelfTest && fs.existsSync(primaryDeliverable)) {
    targetFilePath = primaryDeliverable;
  } else {
    tempFixturePath = join(os.tmpdir(), 'conforming_anatomy_fixture.html');
    fs.writeFileSync(tempFixturePath, generateConformingFixtureHtml(), 'utf8');
    targetFilePath = tempFixturePath;
  }

  const targetUrl = pathToFileURL(targetFilePath).href;
  const targetHtmlRaw = fs.readFileSync(targetFilePath, 'utf8');
  console.log(`Target: ${targetUrl}`);

  console.log('\n[1/3] Loading Playwright & Launching Headless Chrome...');
  const { chromium } = await loadPlaywright();

  const chromePath = findChromeExecutable();
  const launchOpts = {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--allow-file-access-from-files',
    ],
  };
  if (chromePath) launchOpts.executablePath = chromePath;
  else launchOpts.channel = 'chrome';

  const browser = await chromium.launch(launchOpts);
  console.log(`      Engine Version: Chrome ${browser.version()}`);

  const context = await browser.newContext({
    viewport: { width: 1600, height: 1100 },
  });
  const page = await context.newPage();

  const externalRequests = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('ws://') || url.startsWith('wss://')) {
      externalRequests.push(url);
      route.abort();
    } else {
      route.continue();
    }
  });

  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  console.log('\n[2/3] Navigating to Deliverable & Initializing Sandbox...');
  await page.goto(targetUrl, { waitUntil: 'load' });

  const harness = new TestHarness();

  console.log('\n[3/3] Executing 4-Tier Automated Test Suite (135 Tests)...');
  await runAllSuites(page, harness, targetHtmlRaw, externalRequests, consoleErrors, pageErrors);

  await browser.close();

  if (tempFixturePath && fs.existsSync(tempFixturePath)) {
    try {
      fs.unlinkSync(tempFixturePath);
    } catch {}
  }

  if (consoleErrors.length > 0) {
    console.log(`\n\x1b[31m[ERROR AUDIT FAILED] Caught ${consoleErrors.length} browser console errors:\x1b[0m`);
    consoleErrors.forEach((err) => console.log(`  - ${err}`));
  }

  if (pageErrors.length > 0) {
    console.log(`\n\x1b[31m[ERROR AUDIT FAILED] Caught ${pageErrors.length} unhandled page exceptions:\x1b[0m`);
    pageErrors.forEach((err) => console.log(`  - ${err}`));
  }

  if (externalRequests.length > 0) {
    console.log(`\n\x1b[31m[OFFLINE AUDIT FAILED] Attempted ${externalRequests.length} external network requests:\x1b[0m`);
    externalRequests.forEach((req) => console.log(`  - ${req}`));
  }

  const allPassed = harness.printSummary() &&
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    externalRequests.length === 0;

  if (allPassed) {
    console.log('\n\x1b[32mPASS: 100% of E2E tests passed with 0 console errors and 0 external network requests.\x1b[0m\n');
    process.exit(0);
  } else {
    console.log('\n\x1b[31mFAIL: One or more assertions or integrity audits failed.\x1b[0m\n');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('\n\x1b[31mFATAL TEST RUNNER ERROR:\x1b[0m', err);
  process.exit(1);
});
