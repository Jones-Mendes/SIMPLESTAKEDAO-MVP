const CONFIG_STORAGE_KEY = "simple-stake-dao-config";
const DEFAULT_CHAIN_ID = 11155111;
const DEFAULT_PROPOSAL_TEXT = "Nenhuma proposta carregada.";
const MISSING_CONTRACTS_TEXT = "Configure os contratos";

const DEPLOY_ARTIFACTS = {
  SimpleToken: "/artifacts/contracts/SimpleToken.sol/SimpleToken.json",
  ParticipationNFT: "/artifacts/contracts/ParticipationNFT.sol/ParticipationNFT.json",
  Staking: "/artifacts/contracts/Staking.sol/Staking.json",
  SimpleDAO: "/artifacts/contracts/SimpleDAO.sol/SimpleDAO.json"
};

const tokenAbi = [
  "function balanceOf(address owner) view returns (uint256)",
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)"
];

const nftAbi = ["function mint(address to) returns (uint256)"];

const stakingAbi = [
  "function stake(uint256 amount)",
  "function withdraw(uint256 amount)",
  "function claimReward()",
  "function pendingReward(address user) view returns (uint256)",
  "function stakes(address user) view returns (uint256 amount, uint256 rewardStored, uint256 lastUpdated)"
];

const daoAbi = [
  "function createProposal(string description) returns (uint256)",
  "function vote(uint256 proposalId)",
  "function proposalCount() view returns (uint256)",
  "function proposals(uint256 proposalId) view returns (string description, uint256 voteCount, uint256 endTime, bool executed)"
];

const ui = {
  connectButton: document.getElementById("connectButton"),
  disconnectButton: document.getElementById("disconnectButton"),
  saveConfigButton: document.getElementById("saveConfigButton"),
  clearLogButton: document.getElementById("clearLogButton"),
  connectionBanner: document.getElementById("connectionBanner"),
  connectionMode: document.getElementById("connectionMode"),
  expectedChainId: document.getElementById("expectedChainId"),
  currentChainId: document.getElementById("currentChainId"),
  walletAddress: document.getElementById("walletAddress"),
  networkName: document.getElementById("networkName"),
  walletBalance: document.getElementById("walletBalance"),
  tokenBalance: document.getElementById("tokenBalance"),
  stakedBalance: document.getElementById("stakedBalance"),
  pendingReward: document.getElementById("pendingReward"),
  tokenAddressInput: document.getElementById("tokenAddressInput"),
  nftAddressInput: document.getElementById("nftAddressInput"),
  stakingAddressInput: document.getElementById("stakingAddressInput"),
  daoAddressInput: document.getElementById("daoAddressInput"),
  chainIdInput: document.getElementById("chainIdInput"),
  ethUsdFeedInput: document.getElementById("ethUsdFeedInput"),
  deployContractsButton: document.getElementById("deployContractsButton"),
  initialMintInput: document.getElementById("initialMintInput"),
  votingPeriodInput: document.getElementById("votingPeriodInput"),
  mintTokenAmountInput: document.getElementById("mintTokenAmountInput"),
  approveAmountInput: document.getElementById("approveAmountInput"),
  stakeAmountInput: document.getElementById("stakeAmountInput"),
  proposalDescriptionInput: document.getElementById("proposalDescriptionInput"),
  proposalIdInput: document.getElementById("proposalIdInput"),
  proposalDetails: document.getElementById("proposalDetails"),
  logOutput: document.getElementById("logOutput"),
  mintTokenButton: document.getElementById("mintTokenButton"),
  approveButton: document.getElementById("approveButton"),
  stakeButton: document.getElementById("stakeButton"),
  withdrawButton: document.getElementById("withdrawButton"),
  claimRewardButton: document.getElementById("claimRewardButton"),
  mintNftButton: document.getElementById("mintNftButton"),
  createProposalButton: document.getElementById("createProposalButton"),
  voteButton: document.getElementById("voteButton"),
  loadProposalButton: document.getElementById("loadProposalButton")
};

const configInputs = {
  token: ui.tokenAddressInput,
  nft: ui.nftAddressInput,
  staking: ui.stakingAddressInput,
  dao: ui.daoAddressInput
};

const appState = {
  provider: undefined,
  signer: undefined,
  userAddress: null
};

function normalizeConfig(config = {}, fallback = {}) {
  return {
    chainId: Number(config.chainId || fallback.chainId || DEFAULT_CHAIN_ID),
    ethUsdFeed: config.ethUsdFeed || fallback.ethUsdFeed || "",
    contracts: {
      token: config.contracts?.token || fallback.contracts?.token || "",
      nft: config.contracts?.nft || fallback.contracts?.nft || "",
      staking: config.contracts?.staking || fallback.contracts?.staking || "",
      dao: config.contracts?.dao || fallback.contracts?.dao || ""
    }
  };
}

function getDefaultConfig() {
  return normalizeConfig(window.SIMPLE_STAKE_DAO_CONFIG, {
    chainId: DEFAULT_CHAIN_ID,
    ethUsdFeed: "",
    contracts: {}
  });
}

function loadConfig() {
  const defaultConfig = getDefaultConfig();
  const savedConfig = localStorage.getItem(CONFIG_STORAGE_KEY);

  if (!savedConfig) {
    return defaultConfig;
  }

  try {
    return normalizeConfig(JSON.parse(savedConfig), defaultConfig);
  } catch {
    return defaultConfig;
  }
}

function readConfigFromInputs() {
  return normalizeConfig(
    {
      chainId: ui.chainIdInput.value,
      ethUsdFeed: ui.ethUsdFeedInput.value.trim(),
      contracts: Object.fromEntries(
        Object.entries(configInputs).map(([name, input]) => [name, input.value.trim()])
      )
    },
    getDefaultConfig()
  );
}

function persistConfig(config) {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
}

function fillConfigInputs(config) {
  ui.chainIdInput.value = String(config.chainId);
  ui.ethUsdFeedInput.value = config.ethUsdFeed;

  Object.entries(configInputs).forEach(([name, input]) => {
    input.value = config.contracts[name] || "";
  });
}

function resetWalletUi() {
  ui.walletAddress.textContent = "Nao conectado";
  ui.networkName.textContent = "-";
  ui.walletBalance.textContent = "-";
  ui.tokenBalance.textContent = "-";
  ui.stakedBalance.textContent = "-";
  ui.pendingReward.textContent = "-";
  ui.proposalDetails.textContent = DEFAULT_PROPOSAL_TEXT;
}

function setPortfolioPlaceholders(text) {
  ui.tokenBalance.textContent = text;
  ui.stakedBalance.textContent = text;
  ui.pendingReward.textContent = text;
}

function getExpectedChainId() {
  return Number(ui.chainIdInput.value || DEFAULT_CHAIN_ID);
}

function parseTokenAmount(value) {
  return ethers.parseUnits(value || "0", 18);
}

function getProposalId() {
  return BigInt(ui.proposalIdInput.value || "0");
}

function log(message) {
  const timestamp = new Date().toLocaleTimeString("pt-BR");
  ui.logOutput.textContent = `[${timestamp}] ${message}\n${ui.logOutput.textContent}`;
}

function updateConnectionBanner(network) {
  const currentChainId = network ? Number(network.chainId) : null;
  const isConnected = Boolean(appState.userAddress);
  const isExpectedChain = currentChainId !== null && currentChainId === getExpectedChainId();

  ui.expectedChainId.textContent = String(getExpectedChainId());
  ui.currentChainId.textContent = currentChainId === null ? "-" : String(currentChainId);
  ui.connectionBanner.classList.remove("connected", "warning", "disconnected");

  if (!isConnected) {
    ui.connectionBanner.classList.add("disconnected");
    ui.connectionMode.textContent = "MetaMask nao conectada";
    return;
  }

  if (!isExpectedChain) {
    ui.connectionBanner.classList.add("warning");
    ui.connectionMode.textContent = "MetaMask conectada, mas na rede errada";
    return;
  }

  ui.connectionBanner.classList.add("connected");
  ui.connectionMode.textContent = "MetaMask conectada na rede esperada";
}

function requireEthereum() {
  if (!window.ethereum) {
    throw new Error("MetaMask nao encontrada. Instale a extensao para usar o frontend.");
  }
}

function requireConnection() {
  if (!appState.provider || !appState.signer || !appState.userAddress) {
    throw new Error("Conecte a carteira primeiro.");
  }
}

function requireAddress(value, label) {
  if (!value) {
    throw new Error(`Preencha o endereco de ${label}.`);
  }

  return ethers.getAddress(value);
}

function getContracts() {
  requireConnection();

  const { contracts } = readConfigFromInputs();
  const tokenAddress = requireAddress(contracts.token, "SimpleToken");
  const nftAddress = requireAddress(contracts.nft, "ParticipationNFT");
  const stakingAddress = requireAddress(contracts.staking, "Staking");
  const daoAddress = requireAddress(contracts.dao, "SimpleDAO");

  return {
    token: new ethers.Contract(tokenAddress, tokenAbi, appState.signer),
    nft: new ethers.Contract(nftAddress, nftAbi, appState.signer),
    staking: new ethers.Contract(stakingAddress, stakingAbi, appState.signer),
    dao: new ethers.Contract(daoAddress, daoAbi, appState.signer),
    addresses: { tokenAddress, nftAddress, stakingAddress, daoAddress }
  };
}

async function waitForTransaction(txPromise, label) {
  const tx = await txPromise;
  log(`${label}: transacao enviada ${tx.hash}`);

  const receipt = await tx.wait();
  log(`${label}: confirmado no bloco ${receipt.blockNumber}.`);
  return receipt;
}

async function fetchArtifact(contractName) {
  const artifactPath = DEPLOY_ARTIFACTS[contractName];

  if (!artifactPath) {
    throw new Error(`Artefato nao configurado para ${contractName}.`);
  }

  const response = await fetch(artifactPath);

  if (!response.ok) {
    throw new Error(`Nao foi possivel carregar o artefato de ${contractName}. Rode npm run compile e recarregue a pagina.`);
  }

  return response.json();
}

async function deployContract(contractName, args = []) {
  requireConnection();

  const artifact = await fetchArtifact(contractName);
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, appState.signer);
  const contract = await factory.deploy(...args);

  log(`${contractName}: deploy enviado ${contract.deploymentTransaction().hash}`);
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  log(`${contractName}: deployado em ${address}`);
  return contract;
}

async function deployProtocol() {
  requireConnection();

  const network = await appState.provider.getNetwork();
  const config = readConfigFromInputs();
  const expectedChainId = getExpectedChainId();

  if (Number(network.chainId) !== expectedChainId) {
    throw new Error(`Conecte a MetaMask na rede correta. Esperado ${expectedChainId}, atual ${network.chainId.toString()}.`);
  }

  const feedAddress = requireAddress(config.ethUsdFeed, "Chainlink ETH/USD Feed");
  const balance = await appState.provider.getBalance(appState.userAddress);

  if (balance === 0n) {
    throw new Error("A conta conectada na MetaMask esta sem ETH na Sepolia para pagar o gas do deploy.");
  }

  log(`Iniciando deploy com MetaMask pela conta ${appState.userAddress}.`);
  log(`Feed ETH/USD: ${feedAddress}`);

  const initialMint = parseTokenAmount(ui.initialMintInput.value || "1000");
  const votingPeriod = BigInt(ui.votingPeriodInput.value || "259200");

  const token = await deployContract("SimpleToken");
  const nft = await deployContract("ParticipationNFT");
  const staking = await deployContract("Staking", [await token.getAddress(), feedAddress]);
  const dao = await deployContract("SimpleDAO", [await token.getAddress(), votingPeriod]);

  // Regra de negocio: o staking precisa virar owner do token para mintar reward no claim.
  await waitForTransaction(token.mint(appState.userAddress, initialMint), "Mint inicial de STK");
  await waitForTransaction(token.transferOwnership(await staking.getAddress()), "Transfer ownership para staking");

  fillConfigInputs({
    ...config,
    contracts: {
      token: await token.getAddress(),
      nft: await nft.getAddress(),
      staking: await staking.getAddress(),
      dao: await dao.getAddress()
    }
  });

  saveConfig();
  log("Deploy do protocolo concluido via MetaMask. Os enderecos foram preenchidos automaticamente no frontend.");
  await refreshWalletState();
}

async function refreshWalletState() {
  if (!appState.provider || !appState.userAddress) {
    updateConnectionBanner();
    return;
  }

  const config = readConfigFromInputs();
  const network = await appState.provider.getNetwork();
  const balance = await appState.provider.getBalance(appState.userAddress);

  updateConnectionBanner(network);
  ui.networkName.textContent = `${network.name} (${network.chainId.toString()})`;
  ui.walletBalance.textContent = `${ethers.formatEther(balance)} ETH`;

  if (Number(network.chainId) !== Number(config.chainId)) {
    log(`Rede incorreta. Esperado chainId ${config.chainId}, conectado em ${network.chainId.toString()}.`);
  }

  try {
    const { token, staking } = getContracts();
    const tokenBalance = await token.balanceOf(appState.userAddress);
    const stakeInfo = await staking.stakes(appState.userAddress);
    const pendingReward = await staking.pendingReward(appState.userAddress);

    ui.tokenBalance.textContent = `${ethers.formatUnits(tokenBalance, 18)} STK`;
    ui.stakedBalance.textContent = `${ethers.formatUnits(stakeInfo.amount, 18)} STK`;
    ui.pendingReward.textContent = `${ethers.formatUnits(pendingReward, 18)} STK`;
  } catch (error) {
    // Falhar aqui nao deve quebrar a tela: o usuario ainda pode conectar a carteira antes de configurar contratos.
    setPortfolioPlaceholders(MISSING_CONTRACTS_TEXT);
    log(`Leitura inicial ignorada: ${error.message}`);
  }
}

async function connectWallet() {
  requireEthereum();

  appState.provider = new ethers.BrowserProvider(window.ethereum);
  await appState.provider.send("eth_requestAccounts", []);

  appState.signer = await appState.provider.getSigner();
  appState.userAddress = await appState.signer.getAddress();

  applyDefaultConfigIfMissing();
  ui.walletAddress.textContent = appState.userAddress;

  log(`Carteira conectada via MetaMask: ${appState.userAddress}`);
  log("Este frontend usa o saldo da MetaMask. A PRIVATE_KEY do .env so e usada em comandos do Hardhat no terminal.");

  await refreshWalletState();
}

function disconnectWallet() {
  appState.provider = undefined;
  appState.signer = undefined;
  appState.userAddress = null;

  // Isso desconecta a interface localmente, mas nao revoga a permissao do site dentro da MetaMask.
  resetWalletUi();
  updateConnectionBanner();
  log("Carteira desconectada da interface. Se quiser revogar a conexao do site, faca isso pela MetaMask.");
}

function hydrateConfigInputs() {
  fillConfigInputs(loadConfig());
}

function applyDefaultConfigIfMissing() {
  const runtimeDefaults = getDefaultConfig();
  let changed = false;

  if (!ui.chainIdInput.value.trim()) {
    ui.chainIdInput.value = String(runtimeDefaults.chainId);
    changed = true;
  }

  if (!ui.ethUsdFeedInput.value.trim() && runtimeDefaults.ethUsdFeed) {
    ui.ethUsdFeedInput.value = runtimeDefaults.ethUsdFeed;
    changed = true;
  }

  Object.entries(configInputs).forEach(([name, input]) => {
    if (!input.value.trim() && runtimeDefaults.contracts[name]) {
      input.value = runtimeDefaults.contracts[name];
      changed = true;
    }
  });

  if (changed) {
    persistConfig(readConfigFromInputs());
    log("Configuracao padrao dos contratos aplicada automaticamente ao conectar a MetaMask.");
  }
}

function saveConfig() {
  persistConfig(readConfigFromInputs());
  updateConnectionBanner();
  log("Configuracao salva no navegador. O frontend usa a carteira conectada na MetaMask, nao a PRIVATE_KEY do .env.");
}

async function mintToken() {
  const { token } = getContracts();
  await waitForTransaction(token.mint(appState.userAddress, parseTokenAmount(ui.mintTokenAmountInput.value)), "Mint de STK");
  await refreshWalletState();
}

async function approveStake() {
  const { token, addresses } = getContracts();
  await waitForTransaction(token.approve(addresses.stakingAddress, parseTokenAmount(ui.approveAmountInput.value)), "Approve");
  await refreshWalletState();
}

async function stakeTokens() {
  const { staking } = getContracts();
  await waitForTransaction(staking.stake(parseTokenAmount(ui.stakeAmountInput.value)), "Stake");
  await refreshWalletState();
}

async function withdrawTokens() {
  const { staking } = getContracts();
  await waitForTransaction(staking.withdraw(parseTokenAmount(ui.stakeAmountInput.value)), "Withdraw");
  await refreshWalletState();
}

async function claimReward() {
  const { staking } = getContracts();
  await waitForTransaction(staking.claimReward(), "Claim reward");
  await refreshWalletState();
}

async function mintNft() {
  const { nft } = getContracts();
  await waitForTransaction(nft.mint(appState.userAddress), "Mint NFT");
  await refreshWalletState();
}

async function createProposal() {
  const { dao } = getContracts();
  const description = ui.proposalDescriptionInput.value.trim();

  if (!description) {
    throw new Error("Digite a descricao da proposta.");
  }

  // Regra de negocio: a DAO usa saldo atual de STK para criar proposta e votar.
  await waitForTransaction(dao.createProposal(description), "Criar proposta");

  const proposalId = await dao.proposalCount();
  ui.proposalIdInput.value = proposalId.toString();
  ui.proposalDescriptionInput.value = "";

  log(`Proposta criada. Ultimo id conhecido: ${proposalId.toString()}.`);
  await loadProposal();
}

async function voteProposal() {
  const { dao } = getContracts();
  await waitForTransaction(dao.vote(getProposalId()), "Voto");
  await loadProposal();
}

async function loadProposal() {
  const { dao } = getContracts();
  const proposalId = getProposalId();

  if (proposalId <= 0n) {
    throw new Error("Informe um proposalId valido.");
  }

  const proposal = await dao.proposals(proposalId);
  const endDate = new Date(Number(proposal.endTime) * 1000).toLocaleString("pt-BR");

  ui.proposalDetails.textContent = [
    `Descricao: ${proposal.description}`,
    `Votos: ${proposal.voteCount.toString()}`,
    `Termina em: ${endDate}`,
    `Executada: ${proposal.executed ? "sim" : "nao"}`
  ].join("\n");

  log(`Proposta ${proposalId.toString()} carregada.`);
}

async function handleAction(action, errorPrefix = "Erro") {
  try {
    await action();
  } catch (error) {
    log(`${errorPrefix}: ${error.shortMessage || error.message}`);
  }
}

function bindActionButtons() {
  const actionButtons = [
    [ui.deployContractsButton, deployProtocol],
    [ui.mintTokenButton, mintToken],
    [ui.approveButton, approveStake],
    [ui.stakeButton, stakeTokens],
    [ui.withdrawButton, withdrawTokens],
    [ui.claimRewardButton, claimReward],
    [ui.mintNftButton, mintNft],
    [ui.createProposalButton, createProposal],
    [ui.voteButton, voteProposal],
    [ui.loadProposalButton, loadProposal]
  ];

  actionButtons.forEach(([button, action]) => {
    button.addEventListener("click", () => handleAction(action));
  });
}

ui.connectButton.addEventListener("click", () => handleAction(connectWallet, "Erro ao conectar"));
ui.disconnectButton.addEventListener("click", disconnectWallet);
ui.saveConfigButton.addEventListener("click", () => handleAction(async () => saveConfig(), "Erro ao salvar configuracao"));
ui.clearLogButton.addEventListener("click", () => {
  ui.logOutput.textContent = "Log limpo.";
});

bindActionButtons();

if (window.ethereum) {
  window.ethereum.on("accountsChanged", () => window.location.reload());
  window.ethereum.on("chainChanged", () => window.location.reload());
}

hydrateConfigInputs();
resetWalletUi();
updateConnectionBanner();
log("Modo atual: frontend com MetaMask. Nao e necessario PRIVATE_KEY no .env para conectar, ler saldo e interagir pelos botoes da interface.");
log("Modo atual: frontend com MetaMask. Nao e necessario PRIVATE_KEY no .env para conectar, ler saldo e interagir pelos botoes da interface.");