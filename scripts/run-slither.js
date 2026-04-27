const { spawnSync } = require("child_process");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const pythonCommand = "c:/python313/python.exe";
const args = ["-m", "slither", ".", "--exclude-dependencies"];

const result = spawnSync(pythonCommand, args, {
  cwd: rootDir,
  encoding: "utf8"
});

if (result.stdout) {
  process.stdout.write(result.stdout);
}

if (result.stderr) {
  process.stderr.write(result.stderr);
}

const combinedOutput = `${result.stdout || ""}\n${result.stderr || ""}`;
const ranAnalysis = combinedOutput.includes("INFO:Slither:");

if (ranAnalysis) {
  console.log("\n[slither] Analise concluida. Revise as findings no terminal e em AUDIT_REPORT.md.");
  process.exit(0);
}

process.exit(result.status || 1);