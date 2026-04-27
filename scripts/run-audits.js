const { spawnSync } = require("child_process");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const steps = [
  { label: "Hardhat", command: "npm", args: ["run", "audit:hardhat"] },
  { label: "Slither", command: "npm", args: ["run", "audit:slither"] },
  { label: "Mythril", command: "npm", args: ["run", "audit:mythril"] }
];

let hasFailure = false;

for (const step of steps) {
  console.log(`\n[audit] Executando ${step.label}`);
  const result = spawnSync(step.command, step.args, {
    cwd: rootDir,
    stdio: "inherit",
    shell: true
  });

  if (result.status !== 0) {
    hasFailure = true;
  }
}

if (hasFailure) {
  process.exit(1);
}