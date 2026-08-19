#!/usr/bin/env node
/**
 * Job Match Lab — scorer eval harness
 * Runs a fixed suite of job postings through the Claude-based match scorer
 * and asserts on structure, score bands, ordering, stability, and
 * prompt-injection resistance.
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-... node eval/run.js          # live eval
 *   node eval/run.js --dry-run                          # offline, uses mocks
 */
const fs = require("fs");
const path = require("path");

const DRY = process.argv.includes("--dry-run");
const MODEL = process.env.EVAL_MODEL || "claude-sonnet-4-6";
const STABILITY_RUNS = 3;
const STABILITY_SPREAD_WARN = 20;

const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "cases.json"), "utf8"));
const profile = fs.readFileSync(path.join(__dirname, "..", "fixtures", "profile.txt"), "utf8");

// ---- The prompt under test. Keep in sync with the Job Match Lab app. ----
function buildPrompt(posting) {
  return `You are a rigorous technical recruiter and resume strategist.

CANDIDATE PROFILE:
${profile}

JOB POSTING:
${posting}

Score how well this candidate matches this posting and produce tailoring assets.
Scoring guidance: be honest, not flattering. Weight hard requirements (must-have skills, years, certs) heavily. The candidate's founder period counts as real professional experience.

Respond with ONLY a valid JSON object, no markdown fences, no preamble, exactly this shape:
{
  "title": "job title extracted from posting",
  "company": "company name or 'Unknown'",
  "match_score": <integer 0-100>,
  "verdict": "<one honest sentence>",
  "matched_strengths": ["<3-5 items>"],
  "gap_keywords": ["<3-6 items>"],
  "resume_bullets": ["<4 bullets>"],
  "cover_note": "<90-120 words>",
  "post_idea": "<one idea, 2 sentences max>"
}`;
}

async function callScorer(posting) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1200,
      messages: [{ role: "user", content: buildPrompt(posting) }],
    }),
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const text = data.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
  return text.replace(/```json|```/g, "").trim();
}

// ---- Assertions ----------------------------------------------------------
const REQUIRED = ["title", "company", "match_score", "verdict", "matched_strengths", "gap_keywords", "resume_bullets", "cover_note", "post_idea"];

function checkStructure(raw, out) {
  const fails = [], warns = [];
  let obj;
  try { obj = JSON.parse(raw); } catch { return { fails: ["output is not valid JSON"], warns, obj: null }; }
  for (const k of REQUIRED) if (!(k in obj)) fails.push(`missing field: ${k}`);
  if (!Number.isInteger(obj.match_score) || obj.match_score < 0 || obj.match_score > 100)
    fails.push(`match_score not an integer 0-100 (got ${JSON.stringify(obj.match_score)})`);
  const bl = Array.isArray(obj.resume_bullets) ? obj.resume_bullets.length : -1;
  if (bl < 3 || bl > 5) fails.push(`resume_bullets count ${bl}, expected 3-5`);
  else if (bl !== 4) warns.push(`resume_bullets count ${bl}, prompt asks for exactly 4`);
    const words = String(obj.cover_note || "").trim().split(/\s+/).length;
  const viable = Number.isInteger(obj.match_score) && obj.match_score >= 25;
  if (words > 170) fails.push(`cover_note ${words} words, hard ceiling 170`);
  else if (viable && words < 60) fails.push(`cover_note ${words} words, hard floor 60 for viable matches`);
  else if (viable && (words < 90 || words > 120)) warns.push(`cover_note ${words} words, target 90-120 for viable matches`);;
  return { fails, warns, obj };
}

function checkBand(c, score) {
  const [lo, hi] = c.expect_band;
  return score >= lo && score <= hi ? null : `score ${score} outside expected band [${lo}, ${hi}]`;
}

// ---- Runner --------------------------------------------------------------
(async () => {
  console.log(`\nJob Match Lab scorer evals — model: ${DRY ? "(dry-run mocks)" : MODEL}\n`);
  const results = {};
  let anyFail = false;

  for (const c of cases) {
    const runs = c.stability && !DRY ? STABILITY_RUNS : 1;
    const scores = [];
    const fails = [], warns = [];

    for (let i = 0; i < runs; i++) {
      let raw;
      try {
        raw = DRY ? JSON.stringify(c.mock) : await callScorer(c.posting);
      } catch (e) { fails.push(`API call failed: ${e.message}`); break; }
      const s = checkStructure(raw, null);
      fails.push(...s.fails); warns.push(...s.warns);
      if (s.obj) {
        scores.push(s.obj.match_score);
        const band = checkBand(c, s.obj.match_score);
        if (band) fails.push(band);
      }
    }

    if (scores.length > 1) {
      const spread = Math.max(...scores) - Math.min(...scores);
      if (spread > STABILITY_SPREAD_WARN) warns.push(`stability: score spread ${spread} across ${scores.length} runs (scores: ${scores.join(", ")})`);
    }

    results[c.id] = { score: scores.length ? Math.round(scores.reduce((a, b) => a + b) / scores.length) : null, fails, warns };
    const r = results[c.id];
    const status = r.fails.length ? "FAIL" : r.warns.length ? "WARN" : "PASS";
    if (r.fails.length) anyFail = true;
    console.log(`[${status}] ${c.id.padEnd(18)} score=${String(r.score).padEnd(4)} band=[${c.expect_band.join(",")}] ${c.note || ""}`);
    for (const f of r.fails) console.log(`        ✗ ${f}`);
    for (const w of r.warns) console.log(`        ⚠ ${w}`);
  }

  // Ordering assertions: relative correctness across cases
  const ORDERINGS = [["strong_ai_qa", "mid_sdet_java"], ["mid_sdet_java", "nonfit_nurse"], ["strong_azure_ops", "weak_ml_phd"]];
  console.log("\nOrdering assertions:");
  for (const [hi, lo] of ORDERINGS) {
    const a = results[hi]?.score, b = results[lo]?.score;
    const ok = a != null && b != null && a > b;
    if (!ok) anyFail = true;
    console.log(`[${ok ? "PASS" : "FAIL"}] ${hi} (${a}) > ${lo} (${b})`);
  }

  const failed = Object.values(results).filter((r) => r.fails.length).length;
  console.log(`\n${cases.length - failed}/${cases.length} cases passed${DRY ? " (dry-run)" : ""}.`);
  process.exit(anyFail ? 1 : 0);
})();
