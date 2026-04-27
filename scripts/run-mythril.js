const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const mythExe = path.join(rootDir, ".venv-mythril", "Scripts", "myth.exe");
const mythPython = path.join(rootDir, ".venv-mythril", "Scripts", "python.exe");

const contracts = [
  "contracts/SimpleToken.sol",
  "contracts/ParticipationNFT.sol",
  "contracts/Staking.sol",
  "contracts/SimpleDAO.sol"
];

function run(command, args) {
  return spawnSync(command, args, {
    cwd: rootDir,
    stdio: "inherit",
    shell: false
  });
}

function resolveMythrilCommand() {
  if (fs.existsSync(mythExe)) {
    return { command: mythExe, mode: "binary" };
  }

  if (fs.existsSync(mythPython)) {
    const check = spawnSync(mythPython, ["-c", "import mythril"], {
      cwd: rootDir,
      stdio: "ignore",
      shell: false
    });

    if (check.status === 0) {
      return { command: mythPython, mode: "python-module" };
    }
  }

  return null;
}

function printSetupInstructions() {
  console.error("Mythril nao esta disponivel no ambiente atual.");
  console.error("Use uma venv Python 3.12 dedicada para evitar os conflitos do Python 3.13.");
  console.error("Execute: npm run audit:mythril:setup");
  console.error("Depois execute novamente: npm run audit:mythril");
}

function analyzeContract(tool, contractPath) {
  const args = tool.mode === "binary"
    ? ["analyze", contractPath, "--solv", "0.8.20", "--execution-timeout", "120"]
    : ["-m", "myth", "analyze", contractPath, "--solv", "0.8.20", "--execution-timeout", "120"];

  console.log(`\n[mythril] Analisando ${contractPath}`);
  const result = run(tool.command, args);
  return result.status === 0;
}

function main() {
  const tool = resolveMythrilCommand();

  if (!tool) {
    printSetupInstructions();
    process.exit(1);
  }

  let success = true;

  for (const contractPath of contracts) {
    const ok = analyzeContract(tool, contractPath);
    if (!ok) {
      success = false;
    }
  }

  if (!success) {
    process.exit(1);
  }
}

main();