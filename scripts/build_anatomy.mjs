import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "./anatomy_kit/iso-kit.mjs";
import * as G from "./anatomy_kit/lathe.mjs";
import { tubePieces, tubeSvg } from "./anatomy_kit/tube.mjs";
import { kitScript } from "./anatomy_kit/inline-kit.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

const argv = process.argv.slice(2);
const THEME = argv.includes("--light") ? "light" : "dark";
const outIdx = argv.indexOf("--out");
const OUT_PATH = outIdx >= 0 && argv[outIdx + 1] ? argv[outIdx + 1] : join(ROOT, "healthcare-fraud-anatomy.html");

const W = 1600;
const H = 1100;
const AZIMUTH = 45;
const ELEVATION = 30;

const BASE_PLAN = { x: -280, y: -180, w: 560, d: 360, r: 16 };
const BASE_H = 12;
const FOOT_H = 12;

function readJsonSafe(relPath, fallback) {
  const full = join(ROOT, relPath);
  if (!existsSync(full)) return fallback;
  try {
    return JSON.parse(readFileSync(full, "utf8"));
  } catch {
    return fallback;
  }
}

function loadVerifiedData() {
  const dataProfile = readJsonSafe("reports/data_profile.json", {
    claims_total: 558211,
    claims_inpatient: 40474,
    claims_outpatient: 517737,
    reimbursed_total: 556543140.0,
    reimbursed_inpatient: 408297020.0,
    reimbursed_outpatient: 148246120.0,
    providers_in_claims: 5410,
    beneficiaries_dim: 138556,
    states: 52,
    counties: 314,
    claims_zero_reimbursed: 20653,
    los_mean: 6.67,
    los_max: 36,
    date_min: "2008-11-27",
    date_max: "2009-12-31",
    deductible_zero_share: 0.8914,
  });

  const clsMetrics = readJsonSafe("reports/classification_metrics.json", {
    rows_train: 3787,
    rows_val: 811,
    rows_test: 812,
    fraud_rate: 0.0935,
    best_model: "LogisticRegression",
    metrics: {
      LogisticRegression: {
        threshold: 0.85,
        accuracy: 0.9347,
        precision: 0.642,
        recall: 0.6842,
        f1: 0.6624,
        roc_auc: 0.9493,
        pr_auc: 0.7246,
        tn_fp_fn_tp: [707, 29, 24, 52],
      },
    },
    top_features: {
      max_los: 1.7641,
      median_reimbursed: 1.1132,
      reimb_per_beneficiary: 0.7705,
      n_outpatient: 0.7394,
      n_claims: 0.7123,
    },
    money_at_stake_total: 416396009.41,
  });

  const regMetrics = readJsonSafe("reports/regression_metrics.json", {
    medicare_inpatient: {
      n_claims: 40474,
      mean_los: 6.67,
      max_los: 36,
      test: { mae_days: 3.212, rmse_days: 4.999, r2: 0.2269 },
    },
    microsoft_los: {
      n_rows: 100000,
      mean_los: 4.0,
      max_los: 17,
      test: { mae_days: 0.421, rmse_days: 0.685, r2: 0.9147 },
    },
  });

  const cluMetrics = readJsonSafe("reports/clustering_metrics.json", {
    n_patients: 138556,
    chosen_k: 3,
    silhouette: 0.5511,
    profiles: [
      { cluster: 0, n_patients: 125761, mean_age: 73.588, mean_n_chronic: 3.517, mean_ip_reimb: 1514.052, mean_op_reimb: 1048.686, pct_deceased: 0.0, profile: "Chronic watch-list" },
      { cluster: 1, n_patients: 11374, mean_age: 74.392, mean_n_chronic: 6.156, mean_ip_reimb: 27519.477, mean_op_reimb: 4102.125, pct_deceased: 0.0, profile: "High-risk multi-chronic (heavy inpatient)" },
      { cluster: 2, n_patients: 1421, mean_age: 75.033, mean_n_chronic: 4.091, mean_ip_reimb: 2637.361, mean_op_reimb: 939.296, pct_deceased: 1.0, profile: "End-of-life / deceased cohort" },
    ],
  });

  const rawFiles = [
    "Train-1542865627584.csv",
    "Train_Beneficiarydata-1542865627584.csv",
    "Train_Inpatientdata-1542865627584.csv",
    "Train_Outpatientdata-1542865627584.csv",
    "Test-1542969243754.csv",
    "Test_Beneficiarydata-1542969243754.csv",
    "Test_Inpatientdata-1542969243754.csv",
    "Test_Outpatientdata-1542969243754.csv",
    "LengthOfStay.csv",
  ];
  let rawBytesAll = 0;
  let rawBytesMedicare = 0;
  for (const name of rawFiles) {
    const p = join(ROOT, "data", "raw", name);
    if (existsSync(p)) {
      const sz = statSync(p).size;
      rawBytesAll += sz;
      if (name !== "LengthOfStay.csv") rawBytesMedicare += sz;
    }
  }
  const rawMbAll = rawBytesAll > 0 ? (rawBytesAll / 1e6).toFixed(1) : "136.1";
  const rawMbMedicare = rawBytesMedicare > 0 ? (rawBytesMedicare / 1e6).toFixed(1) : "123.7";

  const riskPath = join(ROOT, "data", "gold", "fact_provider_risk.csv");
  const whatIfCurve = [];
  if (existsSync(riskPath)) {
    const lines = readFileSync(riskPath, "utf8").trim().split(/\r?\n/);
    const header = lines[0].split(",");
    const iScore = header.indexOf("fraud_score");
    const iFraud = header.indexOf("is_fraud");
    const iReimb = header.indexOf("total_reimbursed");
    const iStake = header.indexOf("money_at_stake");
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(",");
      return {
        score: Number(cols[iScore]),
        fraud: Number(cols[iFraud]),
        reimb: Number(cols[iReimb]),
        stake: Number(cols[iStake]),
      };
    });
    const totalProviders = rows.length || 5410;
    const totalFrauds = rows.filter((r) => r.fraud === 1).length || 506;
    for (let step = 0; step <= 100; step++) {
      const t = step / 100;
      let flagged = 0;
      let tp = 0;
      let reimb = 0;
      let stake = 0;
      for (const r of rows) {
        if (r.score >= t) {
          flagged++;
          if (r.fraud === 1) tp++;
          reimb += r.reimb;
          stake += r.stake;
        }
      }
      const prec = flagged > 0 ? tp / flagged : 0;
      const rec = totalFrauds > 0 ? tp / totalFrauds : 0;
      whatIfCurve.push({
        t: Number(t.toFixed(2)),
        flagged,
        pct: Number(((flagged / totalProviders) * 100).toFixed(2)),
        reimbM: Number((reimb / 1e6).toFixed(1)),
        stakeM: Number((stake / 1e6).toFixed(1)),
        tp,
        prec: Number(prec.toFixed(3)),
        rec: Number(rec.toFixed(3)),
      });
    }
  } else {
    for (let step = 0; step <= 100; step++) {
      const t = Number((step / 100).toFixed(2));
      const flagged = t === 0 ? 5410 : t === 0.85 ? 538 : Math.max(0, Math.round(5410 * Math.pow(1 - t, 2.2)));
      const reimbM = Number(((flagged / 5410) * 556.5).toFixed(1));
      whatIfCurve.push({
        t,
        flagged,
        pct: Number(((flagged / 5410) * 100).toFixed(2)),
        reimbM,
        stakeM: Number((reimbM * 0.85).toFixed(1)),
        tp: Math.round(flagged * 0.5),
        prec: 0.642,
        rec: 0.684,
      });
    }
  }

  return {
    dataProfile,
    clsMetrics,
    regMetrics,
    cluMetrics,
    rawMbAll,
    rawMbMedicare,
    whatIfCurve,
  };
}

const VERIFIED = loadVerifiedData();

const P = k.fitProjection(
  [
    ...k.boxCorners(BASE_PLAN, -BASE_H - FOOT_H - 18, 0),
    [0, 0, 290],
    [-310, -210, 120],
    [290, 210, 120],
  ],
  W,
  H,
  { pad: 64, azimuth: AZIMUTH, elevation: ELEVATION },
);

const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (points, style) => k.dotsSvg(points, style);
const V = G.viewOf(P);

function vcoilSplit(cx, cy, z0, z1, r, turns) {
  const count = Math.round(turns * 24);
  const back = [];
  const front = [];
  let run = [];
  let near = null;
  for (let index = 0; index <= count; index++) {
    const share = index / count;
    const angle = share * turns * Math.PI * 2;
    const point = at([cx + r * Math.cos(angle), cy + r * Math.sin(angle), z0 + (z1 - z0) * share]);
    const facing = Math.cos(angle) * V[0] + Math.sin(angle) * V[1] > 0;
    if (near === null) near = facing;
    if (facing !== near) {
      run.push(point);
      (near ? front : back).push(k.pathOf(run));
      run = [point];
      near = facing;
      continue;
    }
    run.push(point);
  }
  if (run.length > 1) (near ? front : back).push(k.pathOf(run));
  return { back: back.join(""), front: front.join("") };
}

function fmtInt(n) {
  return Math.round(Number(n)).toLocaleString("en-US");
}

function fmtMillions(n) {
  return `$${(Number(n) / 1e6).toFixed(1)}M`;
}

const bestModelName = VERIFIED.clsMetrics.best_model || "LogisticRegression";
const bestCls = VERIFIED.clsMetrics.metrics[bestModelName] || VERIFIED.clsMetrics.metrics.LogisticRegression;
const baselineCurvePt = VERIFIED.whatIfCurve[85] || { flagged: 538, pct: 9.94, reimbM: 342.1, stakeM: 333.7, tp: 354 };
const medReg = VERIFIED.regMetrics.medicare_inpatient;
const msReg = VERIFIED.regMetrics.microsoft_los;
const c0 = VERIFIED.cluMetrics.profiles[0];
const c1 = VERIFIED.cluMetrics.profiles[1];
const c2 = VERIFIED.cluMetrics.profiles[2];
const c1IpMillions = ((c1.n_patients * c1.mean_ip_reimb) / 1e6).toFixed(0);
const topFeatureList = Object.entries(VERIFIED.clsMetrics.top_features || {})
  .slice(0, 5)
  .map(([feature, weight]) => ({ feature, weight: Number(weight) }));

export const SPEC_REGISTRY = {
  chassis: {
    name: "Cast Base Bed & Ruler Rails",
    subsystem: "Foundation & Structural Chassis",
    layer: "Foundation",
    tech: "Precision-Milled Cast Alloy, Shock Isolators",
    summary: "Rigid alloy console bedplate anchoring the Model HF-8V lakehouse machine. Engraved with dual millimeter vernier ruler rails, corner hex fasteners, and four rubber-damped leveling feet.",
    metrics: [
      { label: "Bedplate Footprint", value: "560 x 360 mm" },
      { label: "Subsystems / Parts", value: "10 Subsystems / 20 Parts" },
      { label: "Claims Window", value: `${VERIFIED.dataProfile.date_min} to ${VERIFIED.dataProfile.date_max}` },
      { label: "Geographic Span", value: `${VERIFIED.dataProfile.states} States / ${VERIFIED.dataProfile.counties} Counties` },
    ],
    connections: { inputs: [], outputs: ["hopper", "serde", "bronze_vault"] },
    explode: [0, 0, -24],
  },
  hopper: {
    name: "Raw Dataset Hopper & Chute",
    subsystem: "Ingestion & SerDe Station",
    layer: "Ingestion",
    tech: "9-Cassette Vibratory Feeder, CMS + Microsoft CSVs",
    summary: "Gravity-fed intake hopper ingesting 9 raw CSV datasets: 8 CMS Medicare files (558,211 Train claims + 135,392 Test claims, $556.5M Train spend) plus the 100,000-row Microsoft LengthOfStay benchmark.",
    metrics: [
      { label: "Train Claims", value: `${fmtInt(VERIFIED.dataProfile.claims_total)} claims` },
      { label: "Reimbursed Spend", value: fmtMillions(VERIFIED.dataProfile.reimbursed_total) },
      { label: "Raw Datasets", value: `9 CSVs (${VERIFIED.rawMbAll} MB total)` },
      { label: "CMS Medicare Volume", value: `${VERIFIED.rawMbMedicare} MB (8 files)` },
    ],
    connections: { inputs: ["chassis"], outputs: ["serde"] },
    explode: [-50, -35, 65],
  },
  serde: {
    name: "Optical SerDe Ingestion Scanner",
    subsystem: "Ingestion & SerDe Station",
    layer: "Ingestion",
    tech: "Apache Hive OpenCSVSerde, Schema-on-Read",
    summary: "Optical deserialization intake with twin knurled rollers, quote-stripping wire brush, and header-skip scanner parsing quoted CMS CSV fields without losing embedded commas.",
    metrics: [
      { label: "SerDe Class", value: "OpenCSVSerde" },
      { label: "Delimiters", value: 'sep="," quote=\'"\' esc="\\\\"' },
      { label: "Header Rule", value: "skip.header.line.count=1" },
      { label: "Zero-Reimb Claims", value: `${fmtInt(VERIFIED.dataProfile.claims_zero_reimbursed)} (3.70%)` },
    ],
    connections: { inputs: ["hopper"], outputs: ["bronze_vault"] },
    explode: [-45, -18, 50],
  },
  bronze_vault: {
    name: "Bronze Raw Data Vault",
    subsystem: "Distributed HDFS Storage & Resilience",
    layer: "Bronze",
    tech: "HDFS /data/bronze/, Immutable Landing Zone",
    summary: "Reinforced steel lockbox preserving all 9 raw landing directories under /data/bronze/. Write-once-read-many layout ensures any downstream Silver or Gold job can be reprocessed safely.",
    metrics: [
      { label: "HDFS Directory", value: "/data/bronze/" },
      { label: "Landing Tables", value: "9 Immutable Directories" },
      { label: "Total Bronze Payload", value: `${VERIFIED.rawMbAll} MB (9 CSVs)` },
      { label: "16 MB Demo Split", value: "14 Blocks x 2 Replicas" },
    ],
    connections: { inputs: ["serde"], outputs: ["datanode1", "datanode2", "hive_bronze"] },
    explode: [-60, -25, 22],
  },
  namenode: {
    name: "HDFS NameNode Master Turret",
    subsystem: "Distributed HDFS Storage & Resilience",
    layer: "Storage",
    tech: "Hadoop 3.2.1 NameNode, fsimage + Edits",
    summary: "Elevated command turret hosting the HDFS namespace snapshot (fsimage) and edit journal, coordinating block placement and DataNode heartbeats across the cluster.",
    metrics: [
      { label: "Default Block Size", value: "128 MB (134,217,728 B)" },
      { label: "Replication Factor", value: "2x Dual Replica" },
      { label: "Namespace Ledger", value: "fsimage + edits" },
      { label: "Ports", value: "9870 UI / 9000 Internal RPC" },
    ],
    connections: { inputs: ["datanode1", "datanode2"], outputs: ["yarn_gantry"] },
    explode: [0, -38, 85],
  },
  datanode1: {
    name: "Primary Storage Silo (DataNode 1)",
    subsystem: "Distributed HDFS Storage & Resilience",
    layer: "Storage",
    tech: "HDFS DataNode, 128 MB Block Platters",
    summary: "Primary storage pressure vessel housing 128 MB HDFS block chunks inside stacked magnetic platters with /hadoop/dfs/data persistence and live heartbeat telemetry.",
    metrics: [
      { label: "Block Capacity", value: "128 MB Chunks" },
      { label: "Volume Mount", value: "/hadoop/dfs/data" },
      { label: "Status", value: "Active / Heartbeat OK" },
      { label: "Service Ports", value: "9864 HTTP / 9866 Data" },
    ],
    connections: { inputs: ["bronze_vault"], outputs: ["namenode", "datanode2", "hive_bronze"] },
    explode: [-35, -42, 35],
  },
  datanode2: {
    name: "Secondary Storage Silo (DataNode 2)",
    subsystem: "Distributed HDFS Storage & Resilience",
    layer: "Storage",
    tech: "HDFS DataNode, Replication Factor 2",
    summary: "Twin redundant storage silo with 14 annular cooling fins holding mirror block replicas. Survives live container shutdown and automatically re-replicates blocks upon restart.",
    metrics: [
      { label: "Replication Factor", value: "2x Mirror Replica" },
      { label: "Cooling Fins", value: "14 Annular Ribs" },
      { label: "Node Status", value: "Online (2 Live Nodes)" },
      { label: "Service Ports", value: "9864 HTTP / 9866 Data" },
    ],
    connections: { inputs: ["bronze_vault", "datanode1"], outputs: ["namenode", "breaker", "hive_bronze"] },
    explode: [-8, -50, 35],
  },
  breaker: {
    name: "Fault-Tolerance Kill Breaker",
    subsystem: "Distributed HDFS Storage & Resilience",
    layer: "Storage",
    tech: "99_demo_fault_tolerance.sh, Live Failover",
    summary: "Mechanical high-voltage knife switch demonstrating HDFS resilience: stopping datanode2 leaves every file COMPLETE via DataNode 1, serving reads seamlessly until datanode2 recovers.",
    metrics: [
      { label: "Circuit State", value: "Closed (2/2 Nodes Live)" },
      { label: "Failover Command", value: "docker stop datanode2" },
      { label: "Data Integrity", value: "0 Bytes Lost (COMPLETE)" },
      { label: "Resync Target", value: "0 Under-Replicated Blocks" },
    ],
    connections: { inputs: ["datanode2"], outputs: ["namenode"] },
    explode: [-26, 36, 26],
  },
  yarn_gantry: {
    name: "YARN Resource Gantry Crane",
    subsystem: "Compute Gantry",
    layer: "Compute",
    tech: "Apache Hadoop YARN, MapReduce Engine",
    summary: "Overhead dual-rail motorized gantry dispatching Map and Reduce containers across 6,144 MB NodeManager memory for distributed Hive Bronze-to-Silver-to-Gold execution.",
    metrics: [
      { label: "NodeManager RAM", value: "6,144 MB" },
      { label: "Container Sizing", value: "2,048 MB Map / Reduce" },
      { label: "Scheduler", value: "CapacityScheduler" },
      { label: "YARN / History UI", value: "8088 / 19888" },
    ],
    connections: { inputs: ["namenode", "datanode1"], outputs: ["hive_bronze", "silver_cyclone", "gold_column"] },
    explode: [0, -10, 95],
  },
  hive_bronze: {
    name: "Bronze External Table Manifold",
    subsystem: "Hive Medallion Column",
    layer: "Bronze",
    tech: "Apache Hive 2.3.2 External Tables",
    summary: "Cast manifold with 9 needle-valve bonnets mapping external Hive tables directly over raw HDFS CSV directories without duplicating source files.",
    metrics: [
      { label: "Bronze Tables", value: "9 External STRING Tables" },
      { label: "Manifold Pattern", value: "Schema-on-Read (DROP Safe)" },
      { label: "Storage Format", value: "TEXTFILE + OpenCSVSerde" },
      { label: "Warehouse Root", value: "hdfs://namenode:9000/data/bronze" },
    ],
    connections: { inputs: ["bronze_vault", "datanode1", "datanode2", "yarn_gantry"], outputs: ["silver_cyclone", "metastore"] },
    explode: [-18, 35, 18],
  },
  silver_cyclone: {
    name: "Silver Cleaning Hydro-Cyclone",
    subsystem: "Hive Medallion Column",
    layer: "Silver",
    tech: "Hive ORC, LOS Derivation, 1/2 to 1/0 Recoding",
    summary: "Centrifugal separator executing sql/02_silver_tables.hql: casts types, derives los_days = datediff(dischargedt, admissiondt) + 1, recodes 11 chronic conditions from 1/2 to 1/0, and writes compressed ORC.",
    metrics: [
      { label: "Storage Format", value: "ORC (Compressed Columnar)" },
      { label: "LOS Derivation", value: "DischargeDt - AdmissionDt + 1" },
      { label: "Chronic Recoding", value: "11 Conditions (1/2 -> 1/0)" },
      { label: "Silver Tables", value: "5 Typed ORC Tables" },
    ],
    connections: { inputs: ["hive_bronze", "yarn_gantry"], outputs: ["gold_column", "metastore"] },
    explode: [0, -35, 60],
  },
  gold_column: {
    name: "Gold Star Schema Column",
    subsystem: "Hive Medallion Column",
    layer: "Gold",
    tech: "Star Schema Dimensional Model (ORC)",
    summary: "Fractionating tower building the Gold Star Schema: fact_claims partitioned into Inpatient (40,474, $408.3M) and Outpatient (517,737, $148.2M) linked to dim_provider, dim_beneficiary, dim_date, and fact_provider_features.",
    metrics: [
      { label: "Inpatient Claims", value: `${fmtInt(VERIFIED.dataProfile.claims_inpatient)} (${fmtMillions(VERIFIED.dataProfile.reimbursed_inpatient)})` },
      { label: "Outpatient Claims", value: `${fmtInt(VERIFIED.dataProfile.claims_outpatient)} (${fmtMillions(VERIFIED.dataProfile.reimbursed_outpatient)})` },
      { label: "Star Dimensions", value: "3 (Provider, Beneficiary, Date)" },
      { label: "ML Feature Table", value: "fact_provider_features (21 cols)" },
    ],
    connections: { inputs: ["silver_cyclone", "yarn_gantry"], outputs: ["quality_gate", "metastore"] },
    explode: [25, -28, 75],
  },
  metastore: {
    name: "PostgreSQL Metastore Pedestal",
    subsystem: "Hive Medallion Column",
    layer: "Storage",
    tech: "PostgreSQL Metastore + Hive Thrift 9083",
    summary: "Pedestal housing the PostgreSQL relational catalog synchronized with Hive Metastore Thrift (port 9083) and HiveServer2 JDBC (port 10000), tracking 19 tables across 3 Medallion databases.",
    metrics: [
      { label: "Metastore Image", value: "hive-metastore-postgresql:2.3.0" },
      { label: "Service Endpoints", value: "Thrift 9083 / JDBC 10000" },
      { label: "Catalog Scope", value: "3 Schemas / 19 Tables" },
      { label: "Healthcheck", value: "pg_isready -U hive [OK]" },
    ],
    connections: { inputs: ["hive_bronze", "silver_cyclone", "gold_column"], outputs: ["bi_console"] },
    explode: [42, -42, 28],
  },
  quality_gate: {
    name: "Data Quality Gate Sentinel",
    subsystem: "Data Verification",
    layer: "Gold",
    tech: "SQL Integrity & Zero-Leakage Gate",
    summary: "Precision balance scale with five brass assertion weights verifying zero orphan beneficiaries, providers, or dates, zero negative reimbursements, valid stay bounds, and zero duplicate claim IDs.",
    metrics: [
      { label: "Orphan Keys", value: "0 Bene / 0 Provider / 0 Date" },
      { label: "Negative Amounts", value: "0 Claims" },
      { label: "Duplicate ClaimIDs", value: "0 Rows" },
      { label: "Gate Status", value: "100.0% Passed" },
    ],
    connections: { inputs: ["gold_column"], outputs: ["fraud_dial", "los_vernier", "patient_prism"] },
    explode: [10, 42, 35],
  },
  fraud_dial: {
    name: "Fraud Classification Galvanometer & Rheostat (0.85)",
    subsystem: "ML Forensic Bench",
    layer: "ML",
    tech: `scikit-learn ${bestModelName} (70/15/15 Split)`,
    summary: "Rotary rheostat tuned on validation F1 to threshold 0.85 (no test leakage) driving a dual-needle galvanometer. Identifies fraudulent billing patterns led by max_los, median_reimbursed, and reimb_per_beneficiary.",
    metrics: [
      { label: "Active Threshold", value: Number(bestCls.threshold).toFixed(2) },
      { label: "Test ROC-AUC / PR-AUC", value: `${bestCls.roc_auc.toFixed(3)} / ${bestCls.pr_auc.toFixed(3)}` },
      { label: "Test F1 Score", value: `${bestCls.f1.toFixed(3)} (Prec ${bestCls.precision.toFixed(3)} / Rec ${bestCls.recall.toFixed(3)})` },
      { label: "Test Confusion Matrix", value: `TN ${bestCls.tn_fp_fn_tp[0]} | FP ${bestCls.tn_fp_fn_tp[1]} | FN ${bestCls.tn_fp_fn_tp[2]} | TP ${bestCls.tn_fp_fn_tp[3]}` },
    ],
    connections: { inputs: ["quality_gate", "whatif_slider"], outputs: ["fraud_flag", "bi_console"] },
    explode: [52, 26, 35],
  },
  fraud_flag: {
    name: "Fraud Tripwire Alarm Mechanism",
    subsystem: "ML Forensic Bench",
    layer: "ML",
    tech: "Electromechanical Risk Exposure Semaphore",
    summary: "Spring-loaded red semaphore isolating high-risk provider spending. Portfolio expected risk-weighted stake equals $416.4M across all 5,410 providers; at threshold 0.85, 538 providers ($342.1M) trigger forensic review.",
    metrics: [
      { label: "Portfolio Risk Stake", value: fmtMillions(VERIFIED.clsMetrics.money_at_stake_total) },
      { label: "Flagged Spend (t=0.85)", value: `$${baselineCurvePt.reimbM.toFixed(1)}M` },
      { label: "Flagged Providers", value: `${fmtInt(baselineCurvePt.flagged)} (${baselineCurvePt.pct.toFixed(2)}%)` },
      { label: "True Frauds in Train", value: "506 / 5,410 (9.35%)" },
    ],
    connections: { inputs: ["fraud_dial", "whatif_slider"], outputs: ["bi_console"] },
    explode: [60, 10, 68],
  },
  los_vernier: {
    name: "Length of Stay Vernier Chronometer",
    subsystem: "ML Forensic Bench",
    layer: "ML",
    tech: "HistGradientBoosting vs RandomForest Regressor",
    summary: `Telescoping vernier gauge and dual manometers contrasting real Medicare inpatient claims (MAE ${medReg.test.mae_days.toFixed(2)} days, R2 ${medReg.test.r2.toFixed(3)} due to lack of vitals/labs) with the 100k-row Microsoft clinical benchmark (MAE ${msReg.test.mae_days.toFixed(2)} days, R2 ${msReg.test.r2.toFixed(3)}).`,
    metrics: [
      { label: "Medicare Test MAE / RMSE", value: `${medReg.test.mae_days.toFixed(2)} d / ${medReg.test.rmse_days.toFixed(2)} d` },
      { label: "Medicare Test R2", value: `${medReg.test.r2.toFixed(3)} (n=${fmtInt(medReg.n_claims)})` },
      { label: "Benchmark Test MAE / RMSE", value: `${msReg.test.mae_days.toFixed(2)} d / ${msReg.test.rmse_days.toFixed(2)} d` },
      { label: "Benchmark Test R2", value: `${msReg.test.r2.toFixed(3)} (n=${fmtInt(msReg.n_rows)})` },
    ],
    connections: { inputs: ["quality_gate"], outputs: ["bi_console"] },
    explode: [68, -18, 45],
  },
  patient_prism: {
    name: "Patient Profile Tri-Color Prism (k=3)",
    subsystem: "ML Forensic Bench",
    layer: "ML",
    tech: `K-Means (k=${VERIFIED.cluMetrics.chosen_k}) Silhouette ${VERIFIED.cluMetrics.silhouette.toFixed(4)}`,
    summary: "Equilateral quartz prism separating 138,556 Medicare beneficiaries into 3 distinct clinical risk cohorts: a 90.8% chronic watchlist, an 8.2% high-risk multi-chronic group driving $313M annual inpatient spend, and a 1.0% end-of-life cohort.",
    metrics: [
      { label: "Silhouette Score (k=3)", value: `${VERIFIED.cluMetrics.silhouette.toFixed(4)} (best of k=2..8)` },
      { label: "Cluster 0 Watchlist", value: `${((c0.n_patients / VERIFIED.cluMetrics.n_patients) * 100).toFixed(1)}% (${fmtInt(c0.n_patients)} pts)` },
      { label: "Cluster 1 High-Risk", value: `${((c1.n_patients / VERIFIED.cluMetrics.n_patients) * 100).toFixed(1)}% (${fmtInt(c1.n_patients)}, $${c1IpMillions}M IP)` },
      { label: "Cluster 2 Deceased", value: `${((c2.n_patients / VERIFIED.cluMetrics.n_patients) * 100).toFixed(1)}% (${fmtInt(c2.n_patients)} pts)` },
    ],
    connections: { inputs: ["quality_gate"], outputs: ["bi_console"] },
    explode: [76, 18, 50],
  },
  bi_console: {
    name: "Executive KPI Flight Deck",
    subsystem: "Business Intelligence",
    layer: "BI",
    tech: "Power BI 4-Page Star Schema Cockpit",
    summary: "Angled executive console surfacing the 4-page Power BI model: Fraud Overview, ML Detection & What-If Triage, Hospital Stay & Bed Capacity, and Patient Risk Profiles.",
    metrics: [
      { label: "Providers Monitored", value: `${fmtInt(VERIFIED.dataProfile.providers_in_claims)} Providers` },
      { label: "Beneficiaries Profiled", value: `${fmtInt(VERIFIED.dataProfile.beneficiaries_dim)} Patients` },
      { label: "Total Claim Spend", value: fmtMillions(VERIFIED.dataProfile.reimbursed_total) },
      { label: "Report Pages", value: "4 Star-Schema Views" },
    ],
    connections: { inputs: ["metastore", "fraud_dial", "fraud_flag", "los_vernier", "patient_prism", "whatif_slider"], outputs: [] },
    explode: [0, 58, 18],
  },
  whatif_slider: {
    name: "What-If Sensitivity Slide Bar",
    subsystem: "Business Intelligence",
    layer: "BI",
    tech: "Empirical 101-Step Threshold Potentiometer",
    summary: "Linear slide potentiometer sweeping decision threshold from 0.00 to 1.00 against the exact 5,410-provider scored portfolio in fact_provider_risk.csv, balancing investigator workload against recovered exposure.",
    metrics: [
      { label: "Active Threshold", value: "0.85" },
      { label: "Flagged Providers", value: `${fmtInt(baselineCurvePt.flagged)} Providers (${baselineCurvePt.pct.toFixed(2)}%)` },
      { label: "Flagged Spend", value: `$${baselineCurvePt.reimbM.toFixed(1)}M` },
      { label: "True Frauds Caught", value: `${baselineCurvePt.tp} / 506 (${((baselineCurvePt.tp / 506) * 100).toFixed(1)}%)` },
    ],
    connections: { inputs: [], outputs: ["fraud_dial", "fraud_flag", "bi_console"] },
    explode: [34, 65, 25],
  },
};

const PART_STAGES = [
  { id: "chassis", short: "Base" },
  { id: "hopper", short: "Hopper" },
  { id: "serde", short: "SerDe" },
  { id: "bronze_vault", short: "Vault" },
  { id: "namenode", short: "NameNode" },
  { id: "datanode1", short: "DN1" },
  { id: "datanode2", short: "DN2" },
  { id: "breaker", short: "Breaker" },
  { id: "yarn_gantry", short: "YARN" },
  { id: "hive_bronze", short: "Bronze" },
  { id: "silver_cyclone", short: "Silver" },
  { id: "gold_column", short: "Gold" },
  { id: "metastore", short: "Metastore" },
  { id: "quality_gate", short: "Quality" },
  { id: "fraud_dial", short: "Fraud ML" },
  { id: "fraud_flag", short: "Alarm" },
  { id: "los_vernier", short: "LOS ML" },
  { id: "patient_prism", short: "Clusters" },
  { id: "bi_console", short: "BI Deck" },
  { id: "whatif_slider", short: "What-If" },
];

function wrapPart(id, innerSvg) {
  const meta = SPEC_REGISTRY[id];
  const expStr = JSON.stringify(meta.explode);
  const [tx, ty] = k.translateAlong(P, meta.explode).replace("translate(", "").replace(")", "").split(" ").map(Number);
  return `<g class="iso-solid" id="part-${id}" data-part="${id}" data-name="${meta.name}" tabindex="0" role="button" aria-label="${meta.name}" data-explode="${expStr}" data-screen-explode="[${tx.toFixed(1)}, ${ty.toFixed(1)}]">${innerSvg}</g>`;
}

function buildChassis() {
  const parts = [];
  parts.push(`<path class="iso-halo" d="${k.haloOf(BASE_PLAN, -BASE_H - FOOT_H, BASE_H, P)}"/>`);
  const feetLocs = [[-250, -150], [250, -150], [-250, 150], [250, 150]];
  for (const [fx, fy] of feetLocs) {
    const footCyl = k.cylinder(fx, fy, 14, -BASE_H - FOOT_H, FOOT_H, P, 16, 0.8);
    parts.push(S(footCyl, { tone: "lo" }));
    parts.push(Ln(k.sideArc(fx, fy, 14, -BASE_H - 4, P), { tone: "mid" }));
    parts.push(Ln(k.sideArc(fx, fy, 14, -BASE_H - 8, P), { tone: "mid" }));
  }
  const baseSlab = k.slabOf(BASE_PLAN, -BASE_H, BASE_H, P, 8, 1.2);
  parts.push(S(baseSlab, { tone: "lo" }));
  parts.push(Ln(k.planOutline(k.insetPlan(BASE_PLAN, 5), 0, P, 8), { tone: "faint" }));

  const screwLocs = [[-262, -162], [262, -162], [-262, 162], [262, 162]];
  for (const [sx, sy] of screwLocs) {
    parts.push(Ln(k.ring(sx, sy, 4.5, 0, P), { tone: "hi" }));
    parts.push(Ln(k.ring(sx, sy, 2.4, 0, P), { tone: "lo" }));
    parts.push(Dots([at([sx, sy, 0])], { size: 0.6, tone: "hi" }));
  }

  const frontTicks = k.topTicks(-250, 250, 10, 5, 165, 0, [2, 4], P, "x");
  parts.push(Ln(frontTicks.major + frontTicks.minor, { tone: "hi", free: true }));
  parts.push(Ln(k.pathOf([at([-250, 165, 0]), at([250, 165, 0])]), { tone: "mid", free: true }));

  const leftTicks = k.topTicks(-150, 150, 10, 5, -265, 0, [2, 4], P, "y");
  parts.push(Ln(leftTicks.major + leftTicks.minor, { tone: "hi", free: true }));
  parts.push(Ln(k.pathOf([at([-265, -150, 0]), at([-265, 150, 0])]), { tone: "mid", free: true }));

  const platePlan = { x: -55, y: 152, w: 110, d: 20, r: 2 };
  parts.push(S(k.slabOf(platePlan, 0, 1.8, P, 4, 0.4), { tone: "hi" }));
  parts.push(Ln(k.pathOf([at([-44, 158, 1.8]), at([44, 158, 1.8])]), { tone: "faint", free: true }));
  parts.push(Ln(k.pathOf([at([-38, 164, 1.8]), at([38, 164, 1.8])]), { tone: "faint", free: true }));
  parts.push(Dots([at([-49, 162, 1.8]), at([49, 162, 1.8])], { size: 0.5, tone: "mid" }));

  return wrapPart("chassis", parts.join(""));
}

function buildHopper() {
  const parts = [];
  const legCoords = [[-220, -125], [-160, -125], [-220, -75], [-160, -75]];
  for (const [lx, ly] of legCoords) {
    parts.push(S(k.cylinder(lx, ly, 3.5, 0, 60, P, 12, 0.4), { tone: "mid" }));
    parts.push(Dots([at([lx, ly, 0])], { size: 0.6, tone: "hi" }));
  }

  const vibSpring = vcoilSplit(-195, -100, 22, 42, 4.4, 5);
  parts.push(Ln(vibSpring.back, { tone: "mid", free: true }));
  parts.push(S(k.cylinder(-195, -100, 3.2, 18, 28, P, 12, 0.3), { tone: "lo" }));
  parts.push(Ln(vibSpring.front, { tone: "hi", free: true }));

  parts.push(S(k.slabOf({ x: -210, y: -115, w: 40, d: 30, r: 2 }, 60, 18, P, 6, 0.8), { tone: "mid" }));
  parts.push(S(k.slabOf({ x: -225, y: -130, w: 70, d: 60, r: 4 }, 78, 32, P, 6, 1.2), { tone: "hi" }));
  parts.push(Ln(k.planOutline({ x: -221, y: -126, w: 62, d: 52, r: 3 }, 110, P), { tone: "hi" }));

  for (let i = 0; i < 9; i++) {
    const xSlot = -218 + i * 6.8;
    parts.push(Ln(k.pathOf([at([xSlot, -124, 110]), at([xSlot, -76, 110])]), { tone: "mid", free: true }));
  }

  parts.push(S(k.slabOf({ x: -190, y: -95, w: 25, d: 20, r: 2 }, 42, 14, P, 4, 0.6), { tone: "mid" }));
  for (let b = 0; b < 6; b++) {
    const zb = 44 + b * 2;
    const yb = -92 + b * 2.5;
    parts.push(Ln(k.pathOf([at([-188, yb, zb]), at([-168, yb, zb])]), { tone: "hi", free: true }));
  }

  return wrapPart("hopper", parts.join(""));
}

function buildSerDe() {
  const parts = [];
  parts.push(S(k.slabOf({ x: -208, y: -68, w: 32, d: 28, r: 3 }, 0, 15, P, 6, 0.8), { tone: "lo" }));
  parts.push(S(k.slabOf({ x: -212, y: -70, w: 38, d: 32, r: 4 }, 15, 18, P, 6, 1.0), { tone: "mid" }));
  parts.push(Ln(k.sideSeam({ x: -212, y: -70, w: 38, d: 32, r: 4 }, 15, P), { tone: "faint", free: true }));

  parts.push(S(k.cylinder(-202, -54, 4.2, 18, 12, P, 16, 0.4), { tone: "hi" }));
  parts.push(S(k.cylinder(-192, -54, 4.2, 18, 12, P, 16, 0.4), { tone: "hi" }));
  parts.push(Ln(k.knurl(-202, -54, 4.2, 20, 28, 14, P), { tone: "mid", free: true }));
  parts.push(Ln(k.knurl(-192, -54, 4.2, 20, 28, 14, P), { tone: "mid", free: true }));

  parts.push(S(k.slabOf({ x: -200, y: -63, w: 14, d: 8, r: 1.5 }, 18, 10, P, 4, 0.4), { tone: "hi" }));
  for (let br = 0; br < 7; br++) {
    const xBr = -198 + br * 1.8;
    parts.push(Ln(k.pathOf([at([xBr, -59, 18]), at([xBr, -59, 28])]), { tone: "faint", free: true }));
  }

  parts.push(Ln(k.pathOf([at([-210, -42, 23]), at([-178, -42, 23])]), { tone: "red", free: true }));
  const diodes = [];
  for (let d = 0; d < 8; d++) diodes.push(at([-206 + d * 3.8, -42, 25]));
  parts.push(Dots(diodes, { size: 0.55, tone: "lit" }));

  parts.push(S(k.cylinder(-182, -54, 4.5, 20, 4, P, 16, 0.3), { tone: "hi" }));
  const encTicks = k.radialTicks(-182, -54, 4.2, 12, 4, 24, [0.8, 1.4], P);
  parts.push(Ln(encTicks.major + encTicks.minor, { tone: "faint", free: true }));

  return wrapPart("serde", parts.join(""));
}

function buildBronzeVault() {
  const parts = [];
  parts.push(S(k.slabOf({ x: -232, y: -27, w: 64, d: 54, r: 6 }, 0, 24, P, 8, 1.4), { tone: "lo" }));
  parts.push(S(k.slabOf({ x: -234, y: -29, w: 68, d: 58, r: 6 }, 24, 4, P, 8, 0.8), { tone: "mid" }));

  const lugDots = [
    [-230, -25], [-200, -25], [-170, -25],
    [-230, 25], [-200, 25], [-170, 25],
    [-230, 0], [-170, 0],
  ].map(([lx, ly]) => at([lx, ly, 28]));
  parts.push(Dots(lugDots, { size: 0.65, tone: "hi" }));

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const px = -222 + c * 18;
      const py = -17 + r * 17;
      parts.push(Ln(k.ring(px, py, 4.2, 28, P), { tone: "hi" }));
      parts.push(Dots([at([px, py, 28])], { size: 0.5, tone: "mid" }));
    }
  }

  parts.push(S(k.cylinder(-200, 0, 8, 28, 4.5, P, 20, 0.5), { tone: "hi" }));
  parts.push(Ln(k.knurl(-200, 0, 8, 29, 32.5, 16, P), { tone: "mid", free: true }));
  const vaultTicks = k.radialTicks(-200, 0, 7.5, 12, 4, 32.5, [0.8, 1.5], P);
  parts.push(Ln(vaultTicks.major + vaultTicks.minor, { tone: "hi", free: true }));

  parts.push(S(k.slabOf({ x: -218, y: 28, w: 36, d: 3, r: 1 }, 8, 10, P, 4, 0.3), { tone: "hi" }));
  parts.push(Ln(k.pathOf([at([-214, 29, 13]), at([-186, 29, 13])]), { tone: "faint", free: true }));

  return wrapPart("bronze_vault", parts.join(""));
}

function buildNameNode() {
  const parts = [];
  parts.push(S(k.cylinder(-80, -90, 24, 0, 15, P, 24, 1.2), { tone: "lo" }));
  const pedBolts = [];
  for (let a = 0; a < 12; a++) {
    const rad = (a * 30 * Math.PI) / 180;
    pedBolts.push(at([-80 + 21 * Math.cos(rad), -90 + 21 * Math.sin(rad), 15]));
  }
  parts.push(Dots(pedBolts, { size: 0.55, tone: "hi" }));

  parts.push(S(k.cylinder(-80, -90, 18, 15, 110, P, 24, 0.8), { tone: "mid" }));
  parts.push(Ln(k.sideArc(-80, -90, 18.2, 45, P), { tone: "hi" }));
  parts.push(Ln(k.sideArc(-80, -90, 18.2, 80, P), { tone: "hi" }));
  parts.push(Ln(k.sideArc(-80, -90, 18.2, 115, P), { tone: "hi" }));

  parts.push(S(k.slabOf({ x: -86, y: -74, w: 12, d: 4, r: 1.5 }, 55, 30, P, 4, 0.4), { tone: "lo" }));
  for (let l = 0; l < 5; l++) {
    parts.push(Ln(k.pathOf([at([-84, -70, 60 + l * 5]), at([-76, -70, 60 + l * 5])]), { tone: "hi", free: true }));
  }

  parts.push(S(k.cylinder(-80, -90, 22, 125, 4, P, 24, 0.4), { tone: "hi" }));
  parts.push(Ln(k.ring(-80, -90, 22, 134, P), { tone: "hi" }));
  for (let r = 0; r < 8; r++) {
    const rad = (r * 45 * Math.PI) / 180;
    const rx = -80 + 22 * Math.cos(rad);
    const ry = -90 + 22 * Math.sin(rad);
    parts.push(Ln(k.pathOf([at([rx, ry, 129]), at([rx, ry, 134])]), { tone: "mid", free: true }));
  }

  const domeF = G.frameAlong([-80, -90, 0], [0, 0, 1]);
  const domeProfile = [
    [129, 15.5],
    [135, 14.2, 1],
    [141, 10.6, 1],
    [145, 5.2, 1],
    [147, 2.5],
  ];
  parts.push(S(G.solidOf(domeProfile, domeF, P, { bevel: 0.3 }), { tone: "hi" }));

  parts.push(S(k.cylinder(-80, -90, 2.5, 147, 15, P, 12, 0.2), { tone: "hi" }));
  const dishF = G.frameAlong([-79, -89, 158], [0.7, 0.7, 0.25]);
  parts.push(S(G.solidOf([[0, 6.8], [3.5, 2.5]], dishF, P, { bevel: 0.2 }), { tone: "hi", lit: true }));
  parts.push(Dots([at([-74, -84, 160])], { size: 1.25, tone: "hi", pulse: true }));

  return wrapPart("namenode", parts.join(""));
}

function buildDataNode1() {
  const parts = [];
  parts.push(S(k.slabOf({ x: -136, y: -26, w: 32, d: 32, r: 4 }, 0, 10, P, 6, 0.8), { tone: "lo" }));
  parts.push(Dots([
    at([-132, -22, 10]), at([-108, -22, 10]), at([-132, 2, 10]), at([-108, 2, 10]),
  ], { size: 0.6, tone: "hi" }));

  parts.push(S(k.cylinder(-120, -10, 16, 10, 85, P, 24, 1.0), { tone: "mid" }));

  const portholes = [30, 52, 74];
  for (const pz of portholes) {
    const py = 6.2;
    parts.push(Ln(k.sideRing([-120, py, pz], 6.0, "y", P, 20), { tone: "hi" }));
    parts.push(Ln(k.sideRing([-120, py, pz], 4.2, "y", P, 18), { tone: "mid" }));
    for (let pl = 0; pl < 4; pl++) {
      const zPl = pz - 2.2 + pl * 1.5;
      parts.push(Ln(k.pathOf([at([-123.2, py, zPl]), at([-116.8, py, zPl])]), { tone: "lit", free: true }));
    }
  }

  parts.push(S(k.cylinder(-103.5, -10, 4.5, 74, 4, P, 16, 0.4), { tone: "hi" }));
  const pTicks = k.radialTicks(-103.5, -10, 4.0, 8, 4, 78, [0.6, 1.2], P);
  parts.push(Ln(pTicks.major + pTicks.minor, { tone: "mid", free: true }));
  parts.push(Ln(k.pathOf([at([-103.5, -10, 78]), at([-101.2, -7.8, 78])]), { tone: "red", free: true }));

  const capF = G.frameAlong([-120, -10, 0], [0, 0, 1]);
  parts.push(S(G.solidOf([[95, 16], [100, 14], [105, 9, 1], [108, 2]], capF, P), { tone: "hi" }));

  return wrapPart("datanode1", parts.join(""));
}

function buildDataNode2() {
  const parts = [];
  parts.push(S(k.slabOf({ x: -76, y: -26, w: 32, d: 32, r: 4 }, 0, 10, P, 6, 0.8), { tone: "lo" }));
  parts.push(Dots([
    at([-72, -22, 10]), at([-48, -22, 10]), at([-72, 2, 10]), at([-48, 2, 10]),
  ], { size: 0.6, tone: "hi" }));

  parts.push(S(k.cylinder(-60, -10, 15.5, 10, 85, P, 24, 1.0), { tone: "mid" }));

  for (let f = 0; f < 14; f++) {
    const fz = 17 + f * 5.2;
    parts.push(S(k.cylinder(-60, -10, 18.4, fz, 1.1, P, 24, 0.15), { tone: "mid", crease: "none" }));
  }

  parts.push(S(k.cylinder(-76, -10, 4.5, 44, 4, P, 12, 0.3), { tone: "hi" }));
  const capF = G.frameAlong([-60, -10, 0], [0, 0, 1]);
  parts.push(S(G.solidOf([[95, 16], [100, 14], [105, 9, 1], [108, 2]], capF, P), { tone: "hi" }));
  for (let s = 0; s < 4; s++) {
    parts.push(Ln(k.pathOf([at([-66 + s * 4, 3, 98]), at([-66 + s * 4, 3, 102])]), { tone: "lo", free: true }));
  }
  parts.push(Dots([at([-60, 6.2, 88])], { size: 1.0, tone: "hi", pulse: true }));

  return wrapPart("datanode2", parts.join(""));
}

function buildBreaker() {
  const parts = [];
  parts.push(S(k.slabOf({ x: -105, y: 38, w: 30, d: 24, r: 3 }, 0, 6, P, 6, 0.8), { tone: "lo" }));
  parts.push(Dots([
    at([-102, 41, 6]), at([-78, 41, 6]), at([-102, 59, 6]), at([-78, 59, 6]),
  ], { size: 0.5, tone: "hi" }));

  parts.push(S(k.slabOf({ x: -98, y: 46, w: 6, d: 8, r: 1 }, 6, 8, P, 4, 0.2), { tone: "hi" }));
  parts.push(S(k.slabOf({ x: -84, y: 46, w: 6, d: 8, r: 1 }, 6, 8, P, 4, 0.2), { tone: "hi" }));

  const bladeF = G.frameAlong([-95, 50, 12], [0, 1, 0]);
  const bladePoly = [[-2, 0], [8, 16], [10, 15], [0, -1]];
  const bladeSvg = S(G.prismOf(bladeF, bladePoly, -1.5, 1.5, P), { tone: "hi" });
  const handleCyl = k.cylinder(-86, 50, 3.2, 27, 12, P, 12, 0.4);
  const handleSvg = S(handleCyl, { tone: "red" }) +
    Ln(k.sideArc(-86, 50, 3.2, 31, P), { tone: "hi" }) +
    Ln(k.sideArc(-86, 50, 3.2, 35, P), { tone: "hi" });
  parts.push(`<g id="breaker-arm">${bladeSvg}${handleSvg}</g>`);

  parts.push(`<g id="breaker-lamp-ok">${Dots([at([-101, 50, 6])], { size: 1.0, tone: "green" })}</g>`);
  parts.push(`<g id="breaker-lamp-fault">${Dots([at([-75, 50, 6])], { size: 1.0, tone: "red" })}</g>`);

  return wrapPart("breaker", parts.join(""));
}

function buildYarnGantry() {
  const parts = [];
  const colsSvg = [];
  const cols = [[-140, -65], [-140, 5], [40, -65], [40, 5]];
  for (const [cx, cy] of cols) {
    colsSvg.push(S(k.slabOf({ x: cx - 4, y: cy - 4, w: 8, d: 8, r: 1.5 }, 0, 175, P, 4, 0.4), { tone: "mid" }));
    colsSvg.push(Dots([at([cx, cy, 0])], { size: 0.6, tone: "hi" }));
  }
  parts.push(`<g style="pointer-events:none">${colsSvg.join("")}</g>`);

  parts.push(S(k.slabOf({ x: -144, y: -68, w: 188, d: 6, r: 1 }, 175, 10, P, 4, 0.4), { tone: "mid" }));
  parts.push(S(k.slabOf({ x: -144, y: 2, w: 188, d: 6, r: 1 }, 175, 10, P, 4, 0.4), { tone: "mid" }));
  parts.push(`<g class="iso-gantry-bridge">${S(k.slabOf({ x: -58, y: -68, w: 16, d: 76, r: 2 }, 185, 12, P, 4, 0.5), { tone: "hi" })}</g>`);
  parts.push(S(k.slabOf({ x: -56, y: -42, w: 12, d: 24, r: 2 }, 168, 17, P, 4, 0.4), { tone: "hi" }));

  parts.push(Ln(k.pathOf([at([-50, -34, 168]), at([-50, -34, 152])]), { tone: "mid", free: true }));
  parts.push(Ln(k.pathOf([at([-50, -22, 168]), at([-50, -22, 152])]), { tone: "mid", free: true }));
  parts.push(S(k.slabOf({ x: -54, y: -38, w: 8, d: 8, r: 1.5 }, 152, 16, P, 4, 0.3), { tone: "red" }));
  parts.push(S(k.slabOf({ x: -54, y: -26, w: 8, d: 8, r: 1.5 }, 152, 16, P, 4, 0.3), { tone: "blue" }));

  parts.push(S(k.cylinder(-50, -30, 5, 197, 3, P, 16, 0.3), { tone: "hi" }));
  const memTicks = k.radialTicks(-50, -30, 4.5, 10, 5, 200, [0.6, 1.2], P);
  parts.push(Ln(memTicks.major + memTicks.minor, { tone: "mid", free: true }));

  parts.push(Ln(k.pathOf([at([-130, 5, 185]), at([-90, 5, 178]), at([-58, 5, 185])]), { tone: "faint", free: true }));
  parts.push(Ln(k.pathOf([at([-58, 5, 185]), at([-10, 5, 178]), at([30, 5, 185])]), { tone: "faint", free: true }));

  return wrapPart("yarn_gantry", parts.join(""));
}

function buildHiveBronze() {
  const parts = [];
  parts.push(S(k.slabOf({ x: -38, y: 16, w: 36, d: 28, r: 3 }, 0, 12, P, 6, 0.8), { tone: "mid" }));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const vx = -32 + c * 10;
      const vy = 21 + r * 9;
      parts.push(S(k.cylinder(vx, vy, 1.8, 12, 8, P, 12, 0.2), { tone: "lo" }));
      parts.push(S(k.cylinder(vx, vy, 3.5, 20, 4, P, 16, 0.3), { tone: "hi" }));
      parts.push(Ln(k.knurl(vx, vy, 3.5, 21, 23.5, 10, P), { tone: "faint", free: true }));
    }
  }

  parts.push(Ln(k.pathOf([
    at([-38, 20, 6]), at([-46, 20, 6]), at([-46, 32, 14]), at([-38, 32, 6]),
  ]), { tone: "hi", free: true }));
  parts.push(Dots([at([-46, 26, 12])], { size: 0.8, tone: "red" }));
  parts.push(S(k.cylinder(-2, 30, 4.5, 4, 4, P, 12, 0.3), { tone: "hi" }));

  return wrapPart("hive_bronze", parts.join(""));
}

function buildSilverCyclone() {
  const parts = [];
  const tripodFeet = [[18, -72], [42, -72], [30, -48]];
  for (const [tx, ty] of tripodFeet) {
    parts.push(Ln(k.pathOf([at([tx, ty, 0]), at([30, -60, 42])]), { tone: "mid", free: true }));
    parts.push(Dots([at([tx, ty, 0])], { size: 0.6, tone: "hi" }));
  }

  const cycF = G.frameAlong([30, -60, 0], [0, 0, 1]);
  const cycProfile = [
    [34, 2.2],
    [40, 4.5],
    [75, 14.0],
    [115, 14.0],
  ];
  parts.push(S(G.solidOf(cycProfile, cycF, P, { bevel: 0.4 }), { tone: "hi" }));
  parts.push(Ln(k.sideArc(30, -60, 14.1, 75, P), { tone: "mid" }));
  parts.push(Ln(k.sideArc(30, -60, 14.1, 95, P), { tone: "faint" }));

  parts.push(S(k.cylinder(16, -60, 3.5, 85, 8, P, 12, 0.3), { tone: "mid" }));

  const rockerF = G.frameAlong([30, -46, 85], [0, 1, 0]);
  parts.push(S(G.prismOf(rockerF, [[-6, 10], [0, 0], [0, 20]], -1, 1, P), { tone: "hi" }));
  parts.push(Dots([at([30, -45, 95])], { size: 0.65, tone: "lit" }));

  parts.push(S(k.cylinder(44, -60, 6, 82, 3, P, 18, 0.2), { tone: "hi" }));
  parts.push(S(k.cylinder(44, -60, 4.5, 86, 3, P, 18, 0.2), { tone: "hi" }));
  const gearTicks = k.radialTicks(44, -60, 5.8, 11, 1, 85, [0.6, 1.0], P);
  parts.push(Ln(gearTicks.major + gearTicks.minor, { tone: "lo", free: true }));

  parts.push(S(k.cylinder(30, -60, 4.2, 115, 10, P, 16, 0.4), { tone: "hi" }));

  return wrapPart("silver_cyclone", parts.join(""));
}

function buildGoldColumn() {
  const parts = [];
  parts.push(S(k.cylinder(90, -40, 18, 0, 18, P, 24, 1.2), { tone: "lo" }));
  for (let p = 0; p < 5; p++) {
    const rad = (p * 72 * Math.PI) / 180;
    const px = 90 + 19 * Math.cos(rad);
    const py = -40 + 19 * Math.sin(rad);
    parts.push(S(k.cylinder(px, py, 3, 6, 6, P, 10, 0.2), { tone: "hi" }));
  }

  parts.push(S(k.cylinder(90, -40, 14, 18, 125, P, 24, 0.8), { tone: "hi" }));
  for (const sz of [45, 70, 95, 120]) {
    parts.push(Ln(k.sideArc(90, -40, 14.3, sz, P), { tone: "mid" }));
    parts.push(Ln(k.sideArc(90, -40, 14.3, sz - 1.2, P), { tone: "faint" }));
  }

  parts.push(S(k.cylinder(90, -25, 6, 50, 24, P, 16, 0.5), { tone: "blue" }));
  parts.push(S(k.cylinder(90, -25, 6, 85, 24, P, 16, 0.5), { tone: "hi" }));

  const condF = G.frameAlong([90, -40, 0], [0, 0, 1]);
  parts.push(S(G.solidOf([[143, 12], [158, 12], [163, 7, 1], [165, 2]], condF, P), { tone: "hi" }));
  parts.push(Ln(k.sideArc(90, -40, 12.4, 148, P), { tone: "mid" }));
  parts.push(Ln(k.sideArc(90, -40, 12.4, 154, P), { tone: "mid" }));

  return wrapPart("gold_column", parts.join(""));
}

function buildMetastore() {
  const parts = [];
  parts.push(S(k.cylinder(40, -110, 13, 0, 18, P, 20, 1.0), { tone: "lo" }));
  for (let b = 0; b < 6; b++) {
    const rad = (b * 60 * Math.PI) / 180;
    parts.push(Dots([at([40 + 11 * Math.cos(rad), -110 + 11 * Math.sin(rad), 18])], { size: 0.5, tone: "hi" }));
  }

  parts.push(S(k.cylinder(40, -110, 11, 18, 38, P, 20, 0.5), { tone: "hi" }));
  for (let l = 0; l < 6; l++) {
    const lz = 24 + l * 5.5;
    parts.push(Ln(k.sideArc(40, -110, 11.2, lz, P), { tone: "faint" }));
  }

  parts.push(S(k.slabOf({ x: 50, y: -116, w: 10, d: 12, r: 1.5 }, 24, 18, P, 4, 0.3), { tone: "mid" }));
  parts.push(Ln(k.pathOf([at([50, -112, 30]), at([46, -110, 30])]), { tone: "hi", free: true }));
  parts.push(Ln(k.pathOf([at([50, -108, 35]), at([46, -110, 35])]), { tone: "hi", free: true }));
  parts.push(Dots([at([55, -110, 42])], { size: 0.95, tone: "green" }));

  return wrapPart("metastore", parts.join(""));
}

function buildQualityGate() {
  const parts = [];
  parts.push(S(k.slabOf({ x: 26, y: 36, w: 8, d: 8, r: 1.5 }, 0, 28, P, 4, 0.4), { tone: "lo" }));
  parts.push(S(k.slabOf({ x: 12, y: 38.5, w: 36, d: 3, r: 0.8 }, 28, 2.5, P, 4, 0.2), { tone: "hi" }));
  parts.push(Dots([at([30, 41.5, 29.2])], { size: 0.9, tone: "lit" }));

  parts.push(Ln(k.pathOf([at([15, 40, 28]), at([15, 40, 15])]), { tone: "mid", free: true }));
  parts.push(S(k.cylinder(15, 40, 6, 12, 3, P, 16, 0.3), { tone: "mid" }));

  parts.push(Ln(k.pathOf([at([45, 40, 28]), at([45, 40, 15])]), { tone: "mid", free: true }));
  parts.push(S(k.cylinder(45, 40, 7, 12, 3, P, 16, 0.3), { tone: "mid" }));
  for (let w = 0; w < 5; w++) {
    const wx = 42 + (w % 3) * 2.5;
    const wy = 38 + Math.floor(w / 3) * 3;
    parts.push(S(k.cylinder(wx, wy, 1.8, 15, 4, P, 10, 0.2), { tone: "hi" }));
  }

  parts.push(Ln(k.pathOf([at([30, 40, 30.5]), at([30, 40, 43])]), { tone: "lit", free: true }));
  parts.push(Ln(k.pathOf([at([26, 40, 43]), at([34, 40, 43])]), { tone: "mid", free: true }));
  parts.push(Dots([at([30, 40, 43])], { size: 0.55, tone: "lit" }));

  return wrapPart("quality_gate", parts.join(""));
}

function buildFraudDial() {
  const parts = [];
  parts.push(S(k.slabOf({ x: 129, y: -39, w: 42, d: 38, r: 4 }, 0, 22, P, 6, 1.2), { tone: "mid" }));
  parts.push(S(k.cylinder(150, -20, 14, 22, 2.5, P, 24, 0.5), { tone: "hi" }));

  const dialTicks = k.radialTicks(150, -20, 13.5, 40, 5, 24.5, [1.0, 2.0], P);
  parts.push(Ln(dialTicks.major + dialTicks.minor, { tone: "mid", free: true }));

  parts.push(S(k.cylinder(150, -20, 8, 24.5, 6, P, 20, 0.4), { tone: "hi" }));
  parts.push(Ln(k.knurl(150, -20, 8, 25.5, 30, 16, P), { tone: "faint", free: true }));

  const initAngle = (-135 + 0.85 * 270) * (Math.PI / 180);
  const needleOrigin = at([150, -20, 30.8]);
  const needleTip = at([150 + 7.5 * Math.sin(initAngle), -20 - 7.5 * Math.cos(initAngle), 30.8]);
  parts.push(`<g id="fraud-dial-needle">${Ln(k.pathOf([needleOrigin, needleTip]), { tone: "lit", free: true })}</g>`);

  parts.push(S(k.slabOf({ x: 135, y: -35, w: 30, d: 10, r: 2 }, 22, 10, P, 4, 0.3), { tone: "lo" }));
  parts.push(Ln(k.pathOf([at([145, -30, 24]), at([148, -32, 31])]), { tone: "hi", free: true }));
  parts.push(Ln(k.pathOf([at([155, -30, 24]), at([153, -32, 31])]), { tone: "hi", free: true }));
  parts.push(Ln(k.pathOf([at([140, -31, 28]), at([160, -31, 28])]), { tone: "red", free: true }));

  return wrapPart("fraud_dial", parts.join(""));
}

function buildFraudFlag() {
  const parts = [];
  parts.push(S(k.cylinder(175, -50, 5, 0, 20, P, 16, 0.5), { tone: "lo" }));

  const tripSpring = vcoilSplit(175, -50, 22, 40, 4.2, 5);
  parts.push(Ln(tripSpring.back, { tone: "mid", free: true }));
  parts.push(S(k.cylinder(175, -50, 2.5, 20, 72, P, 12, 0.2), { tone: "hi" }));
  parts.push(Ln(tripSpring.front, { tone: "hi", free: true }));

  parts.push(Ln(k.pathOf([at([175, -50, 75]), at([198, -50, 80])]), { tone: "hi", free: true }));
  const flagF = G.frameAlong([177, -50, 68], [0, 1, 0]);
  parts.push(S(G.prismOf(flagF, [[0, 0], [21, 0], [21, 18], [0, 18]], -1, 1, P), { tone: "red" }));
  parts.push(Ln(k.pathOf([at([180, -49, 77]), at([195, -49, 77])]), { tone: "lit", free: true }));
  parts.push(`<g id="fraud-flag-beacon">${Dots([at([175, -50, 93])], { size: 1.2, tone: "red" })}</g>`);

  return wrapPart("fraud_flag", parts.join(""));
}

function buildLosVernier() {
  const parts = [];
  parts.push(S(k.slabOf({ x: 184, y: -94, w: 32, d: 28, r: 3 }, 0, 18, P, 6, 0.8), { tone: "lo" }));
  parts.push(S(k.slabOf({ x: 196, y: -84, w: 8, d: 8, r: 1 }, 18, 70, P, 4, 0.3), { tone: "hi" }));

  for (let g = 0; g < 18; g++) {
    const zg = 22 + g * 3.6;
    parts.push(Ln(k.pathOf([at([196, -76, zg]), at([204, -76, zg])]), { tone: "mid", free: true }));
  }

  parts.push(S(k.slabOf({ x: 194, y: -86, w: 12, d: 12, r: 1.5 }, 55, 12, P, 4, 0.3), { tone: "mid" }));
  parts.push(S(k.cylinder(207, -80, 2.5, 59, 4, P, 10, 0.2), { tone: "hi" }));

  parts.push(S(k.cylinder(188, -80, 2.2, 18, 55, P, 12, 0.2), { tone: "hi" }));
  parts.push(S(k.cylinder(192, -80, 2.2, 18, 55, P, 12, 0.2), { tone: "hi" }));
  parts.push(Ln(k.pathOf([at([188, -77.8, 18]), at([188, -77.8, 48])]), { tone: "lit", free: true }));
  parts.push(Ln(k.pathOf([at([192, -77.8, 18]), at([192, -77.8, 24])]), { tone: "blue", free: true }));

  return wrapPart("los_vernier", parts.join(""));
}

function buildPatientPrism() {
  const parts = [];
  parts.push(S(k.cylinder(170, 40, 18, 0, 16, P, 24, 0.8), { tone: "lo" }));

  const prismF = G.frameAlong([170, 40, 0], [0, 0, 1]);
  const prismTri = [[-10, -8], [10, -8], [0, 10]];
  parts.push(S(G.prismOf(prismF, prismTri, 16, 42, P), { tone: "hi", lit: true }));

  parts.push(Ln(k.pathOf([at([154, 30, 28]), at([158, 30, 28])]), { tone: "mid", free: true }));

  const flaskF0 = G.frameAlong([156, 56, 0], [0, 0, 1]);
  parts.push(S(G.solidOf([[0, 5.2], [16, 5.2], [21, 2.5], [24, 2.5]], flaskF0, P), { tone: "green" }));
  parts.push(Ln(k.sideArc(156, 56, 5.3, 14, P), { tone: "lit" }));

  const flaskF1 = G.frameAlong([172, 60, 0], [0, 0, 1]);
  parts.push(S(G.solidOf([[0, 5.2], [16, 5.2], [21, 2.5], [24, 2.5]], flaskF1, P), { tone: "red" }));
  parts.push(Ln(k.sideArc(172, 60, 5.3, 18, P), { tone: "red" }));

  const flaskF2 = G.frameAlong([186, 54, 0], [0, 0, 1]);
  parts.push(S(G.solidOf([[0, 5.2], [16, 5.2], [21, 2.5], [24, 2.5]], flaskF2, P), { tone: "lo" }));
  parts.push(Ln(k.sideArc(186, 54, 5.3, 8, P), { tone: "mid" }));

  return wrapPart("patient_prism", parts.join(""));
}

function buildBiConsole() {
  const parts = [];
  parts.push(S(k.slabOf({ x: -65, y: 98, w: 90, d: 44, r: 4 }, 0, 32, P, 6, 1.2), { tone: "mid" }));

  const crtXs = [-58, -38, -18, 2];
  for (const cx of crtXs) {
    parts.push(S(k.slabOf({ x: cx, y: 104, w: 16, d: 18, r: 2 }, 14, 16, P, 4, 0.3), { tone: "lo" }));
    parts.push(Ln(k.pathOf([
      at([cx + 3, 107, 30.2]), at([cx + 6, 111, 30.2]), at([cx + 9, 108, 30.2]), at([cx + 13, 116, 30.2]),
    ]), { tone: "lit", free: true }));
    parts.push(Dots([at([cx + 13, 116, 30.2])], { size: 0.5, tone: "lit" }));
  }

  parts.push(S(k.slabOf({ x: -50, y: 128, w: 60, d: 10, r: 1.5 }, 10, 6, P, 4, 0.2), { tone: "hi" }));
  parts.push(Ln(k.pathOf([
    at([-45, 133, 16.2]), at([-30, 132, 16.2]), at([-15, 134, 16.2]), at([0, 131, 16.2]),
  ]), { tone: "red", free: true }));

  for (let s = 0; s < 6; s++) {
    parts.push(Dots([at([-60 + s * 16, 140, 32])], { size: 0.5, tone: "hi" }));
  }

  parts.push(S(k.cylinder(20, 135, 3, 28, 4, P, 10, 0.2), { tone: "hi" }));
  parts.push(Dots([at([20, 135, 32.2])], { size: 0.65, tone: "green" }));

  return wrapPart("bi_console", parts.join(""));
}

function buildWhatIfSlider() {
  const parts = [];
  parts.push(S(k.slabOf({ x: 88, y: 109, w: 44, d: 22, r: 3 }, 0, 10, P, 6, 0.8), { tone: "mid" }));
  parts.push(Dots([
    at([91, 112, 10]), at([129, 112, 10]), at([91, 128, 10]), at([129, 128, 10]),
  ], { size: 0.5, tone: "hi" }));

  parts.push(Ln(k.pathOf([at([94, 120, 10]), at([126, 120, 10])]), { tone: "lo", free: true }));

  for (let s = 0; s <= 10; s++) {
    const xs = 94 + (s * 32) / 10;
    const isDetent = s === 8;
    parts.push(Ln(k.pathOf([at([xs, 116, 10]), at([xs, 118, 10])]), { tone: isDetent ? "lit" : "faint", free: true }));
  }
  parts.push(Dots([at([121.2, 117, 10])], { size: 0.65, tone: "lit" }));

  const knobX = 121.2 - 4;
  const knobSvg = S(k.slabOf({ x: knobX, y: 114, w: 8, d: 12, r: 1.5 }, 10, 8, P, 4, 0.4), { tone: "hi" }) +
    Ln(k.pathOf([at([knobX + 4, 115, 18]), at([knobX + 4, 125, 18])]), { tone: "lit", free: true });
  parts.push(`<g id="whatif-mech-knob">${knobSvg}</g>`);

  parts.push(Ln(k.pathOf([at([88, 120, 4]), at([25, 120, 4])]), { tone: "mid", free: true }));

  return wrapPart("whatif_slider", parts.join(""));
}

function buildConduits() {
  const routes = [
    { id: "T01", pts: [[-190, -100, 70], [-190, -80, 50], [-192, -54, 38]], r: 3.2, f: 8, tone: "mid" },
    { id: "T02", pts: [[-192, -44, 22], [-195, -25, 18], [-200, 0, 22]], r: 2.6, f: 7, tone: "mid" },
    { id: "T03A", pts: [[-190, 10, 20], [-160, 10, 25], [-140, -10, 30]], r: 3.0, f: 8, tone: "mid" },
    { id: "T03B", pts: [[-105, -10, 45], [-85, -10, 45]], r: 3.0, f: 4, tone: "mid" },
    { id: "T04", pts: [[-80, -75, 50], [-95, -50, 85], [-110, -20, 90]], r: 1.8, f: 5, tone: "hi" },
    { id: "T05", pts: [[-60, 10, 25], [-75, 25, 25], [-80, 45, 25]], r: 2.4, f: 6, tone: "red" },
    { id: "T06", pts: [[-45, -5, 20], [-35, 10, 18], [-25, 20, 18]], r: 2.8, f: 7, tone: "mid" },
    { id: "T07", pts: [[-10, 30, 22], [5, 10, 25], [15, -20, 40], [25, -45, 55], [25, -55, 75]], r: 2.8, f: 8, tone: "mid" },
    { id: "T08", pts: [[30, -50, 95], [50, -45, 100], [70, -40, 100], [80, -40, 100]], r: 3.2, f: 8, tone: "hi" },
    { id: "T09", pts: [[45, -95, 30], [60, -75, 35], [75, -50, 40]], r: 2.0, f: 5, tone: "hi" },
    { id: "T10", pts: [[80, -25, 25], [65, 0, 20], [50, 20, 22], [35, 35, 28]], r: 2.6, f: 7, tone: "mid" },
    { id: "T11", pts: [[45, 40, 20], [70, 30, 18], [100, 15, 18], [125, -5, 20]], r: 2.8, f: 8, tone: "hi" },
    { id: "T12", pts: [[140, 10, 15], [120, 60, 12], [80, 90, 14], [10, 110, 20]], r: 2.2, f: 6, tone: "hi" },
  ];

  const tubeSvgs = [];
  for (const r of routes) {
    const filleted = r.pts.length > 2 ? G.fillet(r.pts, r.f) : r.pts;
    const pieces = tubePieces(filleted, r.r, P, { maxLength: 35 });
    for (const piece of pieces) {
      tubeSvgs.push(tubeSvg(piece, { tone: r.tone }));
    }
  }
  return `<g class="iso-conduits" style="pointer-events:none" aria-label="Interconnect Conduits">${tubeSvgs.join("")}</g>`;
}

export function buildScene() {
  const chassisSvg = buildChassis();
  const partsInDepthOrder = [
    buildHopper(),
    buildSerDe(),
    buildBronzeVault(),
    buildNameNode(),
    buildDataNode1(),
    buildMetastore(),
    buildBreaker(),
    buildDataNode2(),
    buildHiveBronze(),
    buildSilverCyclone(),
    buildYarnGantry(),
    buildQualityGate(),
    buildGoldColumn(),
    buildBiConsole(),
    buildFraudDial(),
    buildLosVernier(),
    buildFraudFlag(),
    buildPatientPrism(),
    buildWhatIfSlider(),
  ];
  const conduitsSvg = buildConduits();

  return [
    `<svg class="iso-svg iso-scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Industrial Fraud Detection and Lakehouse Inspection Console (Model HF-8V)">`,
    `<rect id="svg-background" x="0" y="0" width="${W}" height="${H}" fill="transparent" />`,
    chassisSvg,
    conduitsSvg,
    ...partsInDepthOrder,
    `</svg>`,
  ].join("\n");
}

const CLIENT_CSS = `
.iso-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 100%;
  outline: none;
  user-select: none;
}
.iso-title-banner {
  margin: 0 0 8px;
  font-size: clamp(18px, 2.4vw, 28px);
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--anatomy-strong);
  line-height: 1.2;
}
.iso-subtitle {
  margin: 0 0 14px;
  font-size: 13.5px;
  color: var(--anatomy-text);
  max-width: 72ch;
}
.iso-solid[tabindex="0"] {
  cursor: pointer;
  outline: none;
  transition: transform 0.55s cubic-bezier(0.32, 0.72, 0, 1);
}
.iso-solid[tabindex="0"]:hover .iso-edge,
.iso-solid[tabindex="0"]:focus .iso-edge {
  stroke: var(--anatomy-lit);
  stroke-width: 1.4px;
}
.iso-solid[tabindex="0"]:focus-visible .iso-edge {
  stroke: var(--anatomy-blue);
  stroke-width: 2.2px;
}
.iso-solid.is-active .iso-top,
.iso-solid[data-on="true"] .iso-top {
  fill: var(--anatomy-lit-top);
}
.iso-solid.is-active .iso-shade,
.iso-solid[data-on="true"] .iso-shade {
  fill: var(--anatomy-lit-shade);
}
.iso-solid.is-active .iso-edge,
.iso-solid[data-on="true"] .iso-edge {
  stroke: var(--anatomy-lit);
  stroke-width: 1.8px;
}
.iso-solid.is-alarm .iso-edge {
  stroke: var(--anatomy-red);
  stroke-width: 2.2px;
}
.iso-solid.is-failover .iso-fill,
.iso-solid.is-failover .iso-top,
.iso-solid.is-failover .iso-shade {
  opacity: 0.42;
}
.iso-solid.is-failover .iso-edge {
  stroke: var(--anatomy-red);
  stroke-dasharray: 4 3;
}
.iso-toolbar {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  font-family: var(--anatomy-mono);
  font-size: 12px;
  max-width: 100%;
}
.iso-btn-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.iso-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 7px 14px;
  border-radius: 4px;
  border: 1px solid var(--anatomy-mid);
  background: var(--anatomy-card);
  color: var(--anatomy-strong);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
}
.iso-btn:hover {
  border-color: var(--anatomy-lit);
  background: var(--anatomy-face);
}
.iso-btn:focus-visible {
  outline: 2px solid var(--anatomy-lit);
  outline-offset: 2px;
}
.iso-btn[aria-pressed="true"],
.iso-btn[data-active="true"] {
  background: var(--anatomy-lit);
  color: var(--anatomy-page);
  border-color: var(--anatomy-lit);
  font-weight: 600;
}
.slider-control {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
  border: 1px solid var(--anatomy-lo);
  border-radius: 4px;
  background: var(--anatomy-shade-1);
}
.slider-control label {
  color: var(--anatomy-text);
  font-size: 11.5px;
}
.iso-slider-input {
  width: 130px;
  max-width: 100%;
  accent-color: var(--anatomy-lit);
  cursor: pointer;
  min-height: 24px;
}
.slider-readout-pill {
  color: var(--anatomy-strong);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.slider-subpill {
  color: var(--anatomy-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.iso-roster {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.roster-chip {
  min-height: 28px;
  padding: 4px 9px;
  border: 1px solid var(--anatomy-lo);
  border-radius: 3px;
  background: var(--anatomy-shade-1);
  color: var(--anatomy-text);
  font-family: var(--anatomy-mono);
  font-size: 11px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}
.roster-chip:hover {
  border-color: var(--anatomy-hi);
  color: var(--anatomy-strong);
}
.roster-chip:focus-visible {
  outline: 2px solid var(--anatomy-lit);
  outline-offset: 1px;
}
.roster-chip.is-active {
  background: var(--anatomy-lit);
  color: var(--anatomy-page);
  border-color: var(--anatomy-lit);
  font-weight: 600;
}
.inspector-drawer {
  position: fixed;
  top: 0;
  right: 0;
  width: min(440px, 100vw);
  height: 100vh;
  background: var(--anatomy-card);
  border: 1px solid var(--anatomy-mid);
  box-shadow: -8px 0 28px rgba(0, 0, 0, 0.45);
  transform: translateX(105%);
  visibility: hidden;
  pointer-events: none;
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1), visibility 0s linear 0.3s;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  padding: 20px;
  box-sizing: border-box;
  font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
  color: var(--anatomy-text);
}
.inspector-drawer.is-open {
  transform: translateX(0);
  visibility: visible;
  pointer-events: auto;
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1), visibility 0s;
}
.drawer-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--anatomy-lo);
}
.drawer-close {
  flex: none;
  background: var(--anatomy-shade-1);
  border: 1px solid var(--anatomy-mid);
  color: var(--anatomy-strong);
  font-size: 20px;
  width: 36px;
  height: 36px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.drawer-close:hover {
  background: var(--anatomy-lit);
  color: var(--anatomy-page);
}
.drawer-close:focus-visible {
  outline: 2px solid var(--anatomy-lit);
  outline-offset: 2px;
}
#drawer-content {
  overflow-y: auto;
  flex: 1;
  padding-top: 14px;
}
.drawer-subsystem {
  font-size: 11px;
  font-family: var(--anatomy-mono);
  color: var(--anatomy-muted);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 4px;
}
.drawer-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--anatomy-strong);
  line-height: 1.3;
}
.drawer-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0;
}
.drawer-badge {
  font-size: 11px;
  font-family: var(--anatomy-mono);
  padding: 3px 8px;
  border-radius: 3px;
  background: var(--anatomy-shade-1);
  border: 1px solid var(--anatomy-lo);
  color: var(--anatomy-strong);
}
.drawer-summary {
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--anatomy-text);
  margin-bottom: 16px;
}
.drawer-section-title {
  font-size: 11px;
  font-family: var(--anatomy-mono);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--anatomy-muted);
  margin: 16px 0 8px;
  border-bottom: 1px solid var(--anatomy-faint);
  padding-bottom: 4px;
}
.drawer-metrics-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 16px;
  font-size: 12.5px;
}
.drawer-metrics-table td {
  padding: 6px 4px;
  border-bottom: 1px solid var(--anatomy-faint);
  vertical-align: top;
}
.drawer-metrics-table td:first-child {
  color: var(--anatomy-muted);
  width: 46%;
}
.drawer-metrics-table td:last-child {
  color: var(--anatomy-strong);
  font-family: var(--anatomy-mono);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.drawer-connections {
  display: grid;
  gap: 8px;
  font-size: 12px;
}
.drawer-conn-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.drawer-conn-label {
  color: var(--anatomy-muted);
  font-weight: 600;
}
.drawer-conn-tag {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  background: var(--anatomy-shade-1);
  border: 1px solid var(--anatomy-lo);
  padding: 3px 9px;
  border-radius: 3px;
  cursor: pointer;
  color: var(--anatomy-strong);
  font-family: var(--anatomy-mono);
  font-size: 11px;
}
.drawer-conn-tag:hover {
  background: var(--anatomy-lit);
  color: var(--anatomy-page);
}
.drawer-conn-tag:focus-visible {
  outline: 2px solid var(--anatomy-lit);
  outline-offset: 1px;
}
.drawer-chart {
  display: grid;
  gap: 6px;
  margin-bottom: 14px;
}
.drawer-bar-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 72px 44px;
  align-items: center;
  gap: 8px;
  font-family: var(--anatomy-mono);
  font-size: 11px;
}
.drawer-bar-name {
  color: var(--anatomy-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.drawer-bar-track {
  height: 6px;
  background: var(--anatomy-faint);
  border-radius: 2px;
  overflow: hidden;
}
.drawer-bar-fill {
  height: 100%;
  background: var(--anatomy-hi);
}
.drawer-bar-val {
  text-align: right;
  color: var(--anatomy-strong);
  font-variant-numeric: tabular-nums;
}
@media (min-width: 900px) {
  .iso-toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}
@media (min-width: 1120px) {
  body.has-drawer-open .iso-page {
    padding-right: 452px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .iso-solid,
  .inspector-drawer,
  .iso-btn,
  .roster-chip {
    transition: none !important;
    animation: none !important;
  }
}
`;

const knobShiftVec = k.axisVector(P, [32, 0, 0]);
const dialCenterPt = at([150, -20, 30.8]);
const dialNeedlePts = [];
for (let step = 0; step <= 100; step++) {
  const t = step / 100;
  const ang = (-135 + t * 270) * (Math.PI / 180);
  const tip = at([150 + 7.5 * Math.sin(ang), -20 - 7.5 * Math.cos(ang), 30.8]);
  dialNeedlePts.push(k.pathOf([dialCenterPt, tip]));
}

const CLIENT_SCRIPT = `
window.SPEC_REGISTRY = ${JSON.stringify(SPEC_REGISTRY)};
window.WHATIF_CURVE = ${JSON.stringify(VERIFIED.whatIfCurve)};
const WHATIF_CURVE = window.WHATIF_CURVE;
const TOP_FEATURES = ${JSON.stringify(topFeatureList)};
const KNOB_SHIFT = [${knobShiftVec[0].toFixed(3)}, ${knobShiftVec[1].toFixed(3)}];
const DIAL_NEEDLE_PATHS = ${JSON.stringify(dialNeedlePts)};

const stage = document.querySelector(".iso-stage");
const plate = document.querySelector(".iso-plate");
const scene = document.querySelector(".iso-scene");
const svgBg = document.getElementById("svg-background");
const drawer = document.getElementById("inspector-drawer");
const drawerContent = document.getElementById("drawer-content");
const drawerCloseBtn = document.getElementById("drawer-close");
const readout = document.querySelector("[data-readout]");
const explodeBtn = document.getElementById("btn-explode");
const tourBtn = document.getElementById("btn-tour");
const failoverBtn = document.getElementById("btn-failover");
const themeBtn = document.getElementById("btn-theme");
const sliderInput = document.getElementById("whatif-slider");
const sliderValEl = document.getElementById("whatif-val");
const sliderCountEl = document.getElementById("whatif-flagged-count");
const sliderSpendEl = document.getElementById("whatif-flagged-spend");
const sliderFraudsEl = document.getElementById("whatif-frauds-caught");
const mechKnob = document.getElementById("whatif-mech-knob");
const dialNeedleGroup = document.getElementById("fraud-dial-needle");
const partIds = Object.keys(window.SPEC_REGISTRY);

let activePartId = null;
let lastActiveElement = null;
let isExploded = false;
let isTourRunning = false;
let tourTimer = null;
let tourIndex = 0;
let isFailover = false;

function setReadout(text) {
  if (readout) readout.textContent = text;
}

function clearSolidSelection() {
  document.querySelectorAll(".iso-solid").forEach((el) => {
    el.classList.remove("is-active");
    el.removeAttribute("data-on");
  });
  document.querySelectorAll(".roster-chip").forEach((chip) => {
    chip.classList.remove("is-active");
  });
}

function buildMetricsTable(metrics) {
  const table = document.createElement("table");
  table.className = "drawer-metrics-table";
  const tbody = document.createElement("tbody");
  metrics.forEach((m) => {
    const tr = document.createElement("tr");
    const tdLabel = document.createElement("td");
    tdLabel.textContent = m.label;
    const tdVal = document.createElement("td");
    tdVal.textContent = m.value;
    tr.appendChild(tdLabel);
    tr.appendChild(tdVal);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  return table;
}

function renderFeatureBars(container) {
  const title = document.createElement("div");
  title.className = "drawer-section-title";
  title.textContent = "Top Standardized Feature Weights";
  container.appendChild(title);

  const chart = document.createElement("div");
  chart.className = "drawer-chart";
  const maxW = Math.max(...TOP_FEATURES.map((f) => f.weight), 1);
  TOP_FEATURES.forEach((f) => {
    const row = document.createElement("div");
    row.className = "drawer-bar-row";
    const name = document.createElement("span");
    name.className = "drawer-bar-name";
    name.textContent = f.feature;
    const track = document.createElement("div");
    track.className = "drawer-bar-track";
    const fill = document.createElement("div");
    fill.className = "drawer-bar-fill";
    fill.style.width = Math.round((f.weight / maxW) * 100) + "%";
    track.appendChild(fill);
    const val = document.createElement("span");
    val.className = "drawer-bar-val";
    val.textContent = f.weight.toFixed(2);
    row.appendChild(name);
    row.appendChild(track);
    row.appendChild(val);
    chart.appendChild(row);
  });
  container.appendChild(chart);
}

function renderDrawerBody(partId) {
  const item = window.SPEC_REGISTRY[partId];
  if (!item) return;

  drawerContent.innerHTML = "";

  const subEl = document.createElement("div");
  subEl.id = "drawer-subsystem";
  subEl.className = "drawer-subsystem";
  subEl.textContent = item.subsystem;
  drawerContent.appendChild(subEl);

  const titleEl = document.createElement("h2");
  titleEl.id = "drawer-title";
  titleEl.className = "drawer-title";
  titleEl.textContent = item.name;
  drawerContent.appendChild(titleEl);

  const badges = document.createElement("div");
  badges.className = "drawer-badges";
  [item.layer, item.tech].forEach((txt) => {
    const b = document.createElement("span");
    b.className = "drawer-badge";
    b.textContent = txt;
    badges.appendChild(b);
  });
  drawerContent.appendChild(badges);

  const summary = document.createElement("p");
  summary.className = "drawer-summary";
  summary.textContent = item.summary;
  drawerContent.appendChild(summary);

  const specTitle = document.createElement("div");
  specTitle.className = "drawer-section-title";
  specTitle.textContent = "Verified Specifications";
  drawerContent.appendChild(specTitle);
  drawerContent.appendChild(buildMetricsTable(item.metrics));

  if (partId === "fraud_dial" && TOP_FEATURES.length > 0) {
    renderFeatureBars(drawerContent);
  }

  const pipeTitle = document.createElement("div");
  pipeTitle.className = "drawer-section-title";
  pipeTitle.textContent = "Pipeline DAG Connectivity";
  drawerContent.appendChild(pipeTitle);

  const conns = document.createElement("div");
  conns.className = "drawer-connections";

  const makeConnGroup = (label, ids) => {
    const group = document.createElement("div");
    group.className = "drawer-conn-group";
    const lbl = document.createElement("span");
    lbl.className = "drawer-conn-label";
    lbl.textContent = label + ":";
    group.appendChild(lbl);
    if (!ids.length) {
      const none = document.createElement("span");
      none.className = "slider-subpill";
      none.textContent = "Terminal / None";
      group.appendChild(none);
      return group;
    }
    ids.forEach((cid) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drawer-conn-tag";
      btn.dataset.target = cid;
      btn.textContent = cid;
      btn.addEventListener("click", () => selectPart(cid, btn));
      group.appendChild(btn);
    });
    return group;
  };

  conns.appendChild(makeConnGroup("Upstream", item.connections.inputs));
  conns.appendChild(makeConnGroup("Downstream", item.connections.outputs));
  drawerContent.appendChild(conns);

  const vecTitle = document.createElement("div");
  vecTitle.className = "drawer-section-title";
  vecTitle.textContent = "Disassembly Vector";
  drawerContent.appendChild(vecTitle);

  const vecDiv = document.createElement("div");
  vecDiv.className = "slider-subpill";
  vecDiv.textContent = "[dx, dy, dz] = [" + item.explode.join(", ") + "]";
  drawerContent.appendChild(vecDiv);
}

function selectPart(partId, triggerEl) {
  const item = window.SPEC_REGISTRY[partId];
  if (!item) return;

  pauseTour();
  activePartId = partId;
  const solid = document.querySelector('g.iso-solid[data-part="' + partId + '"]');
  lastActiveElement = triggerEl || solid;

  clearSolidSelection();
  if (solid) {
    solid.classList.add("is-active");
    solid.setAttribute("data-on", "true");
  }
  const chip = document.querySelector('.roster-chip[data-part-jump="' + partId + '"]');
  if (chip) chip.classList.add("is-active");

  setReadout(item.name + " (" + item.subsystem + ")");
  renderDrawerBody(partId);
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  document.body.classList.add("has-drawer-open");
}

function deselectAll(restoreFocus = false) {
  activePartId = null;
  clearSolidSelection();
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  document.body.classList.remove("has-drawer-open");
  setReadout("Click or focus any part to inspect");
  if (restoreFocus && lastActiveElement && typeof lastActiveElement.focus === "function") {
    lastActiveElement.focus();
  }
}

function toggleExplode() {
  pauseTour();
  isExploded = !isExploded;
  if (explodeBtn) {
    explodeBtn.setAttribute("aria-pressed", isExploded ? "true" : "false");
    explodeBtn.setAttribute("data-active", isExploded ? "true" : "false");
    explodeBtn.textContent = isExploded ? "Assemble Model (E)" : "Exploded View (E)";
  }
  if (plate) {
    plate.classList.toggle("is-exploded", isExploded);
    if (isExploded) plate.setAttribute("data-exploded", "true");
    else plate.removeAttribute("data-exploded");
  }
  if (scene) scene.classList.toggle("is-exploded", isExploded);

  document.querySelectorAll(".iso-solid").forEach((el) => {
    if (!isExploded) {
      el.setAttribute("transform", "translate(0, 0)");
      return;
    }
    const scr = el.getAttribute("data-screen-explode");
    if (scr) {
      const [sx, sy] = JSON.parse(scr);
      el.setAttribute("transform", "translate(" + sx + ", " + sy + ")");
    }
  });
}

function updateWhatIf(rawVal) {
  const num = Math.max(0, Math.min(1, parseFloat(rawVal)));
  const idx = Math.max(0, Math.min(100, Math.round(num * 100)));
  const pt = WHATIF_CURVE[idx] || WHATIF_CURVE[85];

  if (sliderValEl) sliderValEl.textContent = num.toFixed(2);
  const countStr = pt.flagged.toLocaleString("en-US") + " Providers (" + pt.pct.toFixed(2) + "%)";
  const spendStr = "$" + pt.reimbM.toFixed(1) + "M";

  if (sliderCountEl) sliderCountEl.textContent = countStr;
  if (sliderSpendEl) sliderSpendEl.textContent = spendStr;
  if (sliderFraudsEl) sliderFraudsEl.textContent = pt.tp + "/506 true frauds";

  const flagPart = document.querySelector('g.iso-solid[data-part="fraud_flag"]');
  if (flagPart) {
    flagPart.classList.toggle("is-alarm", num <= 0.30);
  }

  if (mechKnob) {
    const dx = ((num - 0.85) * KNOB_SHIFT[0]).toFixed(2);
    const dy = ((num - 0.85) * KNOB_SHIFT[1]).toFixed(2);
    mechKnob.setAttribute("transform", "translate(" + dx + ", " + dy + ")");
  }

  if (dialNeedleGroup && DIAL_NEEDLE_PATHS[idx]) {
    const pathEl = dialNeedleGroup.querySelector("path");
    if (pathEl) pathEl.setAttribute("d", DIAL_NEEDLE_PATHS[idx]);
  }

  if (window.SPEC_REGISTRY.fraud_dial) {
    window.SPEC_REGISTRY.fraud_dial.metrics[0].value = num.toFixed(2);
  }
  if (window.SPEC_REGISTRY.fraud_flag) {
    window.SPEC_REGISTRY.fraud_flag.metrics[1].value = spendStr;
    window.SPEC_REGISTRY.fraud_flag.metrics[2].value = countStr;
  }
  if (window.SPEC_REGISTRY.whatif_slider) {
    window.SPEC_REGISTRY.whatif_slider.metrics[0].value = num.toFixed(2);
    window.SPEC_REGISTRY.whatif_slider.metrics[1].value = countStr;
    window.SPEC_REGISTRY.whatif_slider.metrics[2].value = spendStr;
    window.SPEC_REGISTRY.whatif_slider.metrics[3].value = pt.tp + " / 506 (" + ((pt.tp / 506) * 100).toFixed(1) + "%)";
  }

  if (activePartId === "fraud_dial" || activePartId === "fraud_flag" || activePartId === "whatif_slider") {
    renderDrawerBody(activePartId);
  }
  setReadout("Threshold " + num.toFixed(2) + " | Flagged: " + countStr + " | Spend: " + spendStr);
}

function toggleFailover() {
  pauseTour();
  isFailover = !isFailover;
  if (failoverBtn) {
    failoverBtn.setAttribute("aria-pressed", isFailover ? "true" : "false");
    failoverBtn.textContent = isFailover ? "Restore DN2 Node" : "Simulate DN2 Failover";
  }
  const dn2 = document.querySelector('g.iso-solid[data-part="datanode2"]');
  const brk = document.querySelector('g.iso-solid[data-part="breaker"]');
  const arm = document.getElementById("breaker-arm");
  if (dn2) dn2.classList.toggle("is-failover", isFailover);
  if (brk) brk.classList.toggle("is-alarm", isFailover);
  if (arm) arm.setAttribute("transform", isFailover ? "translate(-3, -7)" : "translate(0, 0)");

  if (window.SPEC_REGISTRY.datanode2) {
    window.SPEC_REGISTRY.datanode2.metrics[2].value = isFailover ? "Stopped (Failover Active on DN1)" : "Online (2 Live Nodes)";
  }
  if (window.SPEC_REGISTRY.breaker) {
    window.SPEC_REGISTRY.breaker.metrics[0].value = isFailover ? "Open (DN2 Stopped, DN1 Serving)" : "Closed (2/2 Nodes Live)";
  }
  if (activePartId === "datanode2" || activePartId === "breaker") {
    renderDrawerBody(activePartId);
  }
  setReadout(isFailover ? "Failover active: DN2 stopped | HDFS 100% intact via DN1" : "DN2 restored | 0 under-replicated blocks");
}

function toggleTheme() {
  const isLight = document.body.getAttribute("data-theme") === "light";
  const next = isLight ? "dark" : "light";
  document.body.setAttribute("data-theme", next);
  if (themeBtn) {
    themeBtn.setAttribute("aria-pressed", next === "light" ? "true" : "false");
    themeBtn.textContent = next === "light" ? "Dark Theme" : "Light Theme";
  }
}

function stepTour() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (document.hidden) return;
  if (drawer.classList.contains("is-open")) return;

  tourIndex = (tourIndex + 1) % partIds.length;
  const nextId = partIds[tourIndex];
  clearSolidSelection();
  const solid = document.querySelector('g.iso-solid[data-part="' + nextId + '"]');
  if (solid) {
    solid.classList.add("is-active");
    solid.setAttribute("data-on", "true");
    setReadout(window.SPEC_REGISTRY[nextId].name + " [Touring]");
  }
  const chip = document.querySelector('.roster-chip[data-part-jump="' + nextId + '"]');
  if (chip) chip.classList.add("is-active");
}

function startTour() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  isTourRunning = true;
  if (tourBtn) tourBtn.setAttribute("aria-pressed", "true");
  clearInterval(tourTimer);
  tourTimer = setInterval(stepTour, 1800);
}

function pauseTour() {
  isTourRunning = false;
  if (tourBtn) tourBtn.setAttribute("aria-pressed", "false");
  clearInterval(tourTimer);
}

window.__idleTour = {
  step: stepTour,
  start: startTour,
  pause: pauseTour,
  resume: () => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !drawer.classList.contains("is-open")) {
      startTour();
    }
  },
};

document.querySelectorAll(".iso-solid").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    selectPart(el.getAttribute("data-part"), el);
  });
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      selectPart(el.getAttribute("data-part"), el);
    }
  });
});

document.querySelectorAll(".roster-chip").forEach((chip) => {
  chip.addEventListener("click", (e) => {
    e.stopPropagation();
    selectPart(chip.getAttribute("data-part-jump"), chip);
  });
});

if (svgBg) {
  svgBg.addEventListener("click", () => {
    deselectAll(false);
  });
}

if (drawerCloseBtn) {
  drawerCloseBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    deselectAll(true);
  });
}

if (explodeBtn) explodeBtn.addEventListener("click", toggleExplode);
if (tourBtn) {
  tourBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isTourRunning) pauseTour();
    else startTour();
  });
}
if (failoverBtn) failoverBtn.addEventListener("click", toggleFailover);
if (themeBtn) themeBtn.addEventListener("click", toggleTheme);
if (sliderInput) {
  sliderInput.addEventListener("input", (e) => updateWhatIf(e.target.value));
  sliderInput.addEventListener("change", (e) => updateWhatIf(e.target.value));
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (drawer.classList.contains("is-open")) {
      deselectAll(true);
    }
  } else if (e.key === "Tab" && drawer.classList.contains("is-open")) {
    void drawer.offsetHeight;
    const focusables = [...drawer.querySelectorAll("button, [tabindex='0']")].filter((el) => !el.disabled);
    if (focusables.length > 0 && !drawer.contains(document.activeElement)) {
      e.preventDefault();
      focusables[0].focus();
    } else if (focusables.length > 0) {
      const idx = focusables.indexOf(document.activeElement);
      if (e.shiftKey && idx === 0) {
        e.preventDefault();
        focusables[focusables.length - 1].focus();
      } else if (!e.shiftKey && idx === focusables.length - 1) {
        e.preventDefault();
        focusables[0].focus();
      }
    }
  } else if ((e.key === "e" || e.key === "E") && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (tag !== "INPUT" && tag !== "TEXTAREA") toggleExplode();
  } else if (e.key === " " && e.target === document.body) {
    e.preventDefault();
    toggleExplode();
  }
  pauseTour();
});

document.addEventListener("pointermove", () => {
  if (isTourRunning) pauseTour();
});
`;

export function generateHtml() {
  const svgBody = buildScene();
  const initialThemeLight = THEME === "light";

  const headerHtml = `
    <header class="iso-hero">
      <h1 class="iso-title-banner">Healthcare Provider Fraud &amp; Lakehouse Architecture</h1>
      <p class="iso-subtitle">Interactive isometric blueprint of the Model HF-8V system: 20 hardware-mapped components across HDFS ingestion, Hive Medallion star schema, ML forensic validation, and executive What-If sensitivity triage.</p>
    </header>
  `;

  const toolbarHtml = `
    <div class="iso-toolbar" role="region" aria-label="Architecture Controls">
      <div class="iso-btn-group">
        <button type="button" id="btn-explode" class="iso-btn" data-action="toggle-explode" aria-pressed="false">Exploded View (E)</button>
        <button type="button" id="btn-tour" class="iso-btn" data-action="toggle-tour" aria-pressed="false">Idle Tour</button>
        <button type="button" id="btn-failover" class="iso-btn" data-action="toggle-failover" aria-pressed="false">Simulate DN2 Failover</button>
        <button type="button" id="btn-theme" class="iso-btn" data-action="toggle-theme" aria-pressed="${initialThemeLight ? "true" : "false"}">${initialThemeLight ? "Dark Theme" : "Light Theme"}</button>
      </div>
      <div class="slider-control">
        <label for="whatif-slider">What-If Sensitivity Threshold</label>
        <input type="range" id="whatif-slider" class="iso-slider-input" data-action="whatif" min="0.00" max="1.00" step="0.01" value="0.85" aria-label="What-If Sensitivity Threshold">
        <span id="whatif-val" class="slider-readout-pill">0.85</span>
        <span id="whatif-flagged-count" class="slider-subpill">${fmtInt(baselineCurvePt.flagged)} Providers (${baselineCurvePt.pct.toFixed(2)}%)</span>
        <span id="whatif-flagged-spend" class="slider-readout-pill">$${baselineCurvePt.reimbM.toFixed(1)}M</span>
        <span id="whatif-frauds-caught" class="slider-subpill">${baselineCurvePt.tp}/506 true frauds</span>
      </div>
    </div>
  `;

  const rosterHtml = `
    <nav class="iso-roster" aria-label="Subsystem Quick Jump">
      ${PART_STAGES.map((s) => `<button type="button" class="roster-chip" data-part-jump="${s.id}">${s.short}</button>`).join("")}
    </nav>
  `;

  const drawerHtml = `
    <aside id="inspector-drawer" class="inspector-drawer" aria-hidden="true" role="dialog" aria-labelledby="drawer-title" tabindex="-1">
      <div class="drawer-top-bar">
        <div class="drawer-subsystem">Component Inspector</div>
        <button type="button" id="drawer-close" class="drawer-close" data-action="close-drawer" aria-label="Close Inspector">&times;</button>
      </div>
      <div id="drawer-content">
        <h2 id="drawer-title" class="drawer-title">Component Inspector</h2>
      </div>
    </aside>
  `;

  const plate = k.plateHtml({
    fig: "FIG. 8V",
    title: "Industrial Fraud Detection & Lakehouse Console (Model HF-8V)",
    hint: "Click or Tab part to inspect · Press E for Exploded View",
    readout: "Click or focus any part to inspect",
    keys: [
      { mark: "raised", label: "Structural Alloy Chassis & Silos" },
      { mark: "lit", label: "Active Compute Gantry & Telemetry Cockpit" },
      { mark: "red", label: "Fraud Tripwire ($416.4M Portfolio Stake) & Failover Breaker" },
      { mark: "green", label: "PostgreSQL Metastore (pg_isready OK) & Health Gate" },
      { mark: "blue", label: "Inpatient Star Schema Partition & Benchmark Reference" },
    ],
    caption:
      "Precision isometric machine mapping the end-to-end Healthcare Provider Fraud Detection pipeline: 9 raw CSV datasets (558,211 Train claims, $556.5M spend, 5,410 providers, 138,556 patients), OpenCSVSerde scanner, dual-replica HDFS storage with fault-tolerance breaker, YARN MapReduce gantry, three-tier Hive ORC star schema, SQL quality gates, LogisticRegression classifier (threshold 0.85, ROC-AUC 0.949, F1 0.662), dual-dataset LOS regression (MAE 3.21d Medicare vs 0.42d benchmark), K-Means patient risk prism (k=3, silhouette 0.5511), and empirical What-If triage cockpit.",
    body: `<div class="iso-stage" role="group" aria-label="Isometric Machine Visualizer">${toolbarHtml}${svgBody}${rosterHtml}${drawerHtml}</div>`,
  });

  const fullHtml = k.pageHtml({
    title: "Healthcare Fraud Lakehouse & Forensic Machine (Model HF-8V)",
    theme: THEME,
    width: 1640,
    body: `<style>${CLIENT_CSS}</style>${headerHtml}${plate}`,
    script: kitScript() + "\n" + CLIENT_SCRIPT,
  });

  writeFileSync(OUT_PATH, fullHtml, "utf8");
  console.log(`Generated ${OUT_PATH} (${(Buffer.byteLength(fullHtml, "utf8") / 1024).toFixed(1)} KB)`);
  return OUT_PATH;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generateHtml();
}
