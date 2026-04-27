# Arquitetura e Modelagem do SimpleStakeDAO MVP

## 1. Visao Geral do Sistema

O SimpleStakeDAO MVP e um protocolo Web3 academico construído para demonstrar, de forma integrada, um fluxo minimo de tokenizacao, staking, recompensa, prova de participacao e governanca simples. A solucao combina contratos inteligentes em Solidity, frontend web com JavaScript e integracao com MetaMask para permitir interacao direta do usuario com a rede Sepolia.

O problema atacado pelo projeto e a criacao de um ambiente simples de incentivo a participacao. A resposta arquitetural foi separar a solucao em quatro contratos principais: um token ERC-20 para utilidade e voto, um NFT ERC-721 para comprovacao de participacao, um modulo de staking com recompensa ajustada por oraculo, e um modulo de governanca com propostas e votos ponderados pelo saldo atual de tokens.

## 2. Tabela de Componentes

| Componente | Tipo | Responsabilidade | Entradas principais | Saidas principais | Dependencias |
| --- | --- | --- | --- | --- | --- |
| Frontend | Aplicacao web | Orquestrar a interacao do usuario com MetaMask e contratos | cliques, formularios, enderecos dos contratos | transacoes enviadas, logs, saldos, status | ethers.js, MetaMask, ABIs dos contratos |
| MetaMask | Carteira Web3 | Assinar transacoes e prover conta/rede ativa | solicitacoes de conexao e assinatura | signer, endereco da conta, confirmacoes | navegador, rede Sepolia |
| SimpleToken | Contrato ERC-20 | Representar STK para mint, stake e poder de voto | mint, approve, balanceOf | tokens emitidos, allowance, saldo | OpenZeppelin ERC20, Ownable |
| ParticipationNFT | Contrato ERC-721 | Emitir comprovante unico de participacao | mint | tokenId cunhado para o usuario | OpenZeppelin ERC721, Ownable |
| Staking | Contrato de negocio | Receber stake, registrar posicao e liberar recompensa | stake, withdraw, claimReward | eventos, atualizacao de stake, rewards | SimpleToken, Chainlink Feed, ReentrancyGuard |
| SimpleDAO | Contrato de governanca | Criar propostas, registrar votos e executar propostas | createProposal, vote, execute | proposalId, voto computado, execucao | SimpleToken, Ownable |
| Chainlink ETH/USD Feed | Oraculo | Fornecer preco de referencia para o calculo de recompensa | latestRoundData | preco ETH/USD validado | infraestrutura Chainlink |

## 3. Diagrama de Arquitetura Geral

```mermaid
flowchart LR
    U[Usuario]
    M[MetaMask]
    F[Frontend HTML CSS JS]
    T[SimpleToken ERC-20]
    N[ParticipationNFT ERC-721]
    S[Staking]
    D[SimpleDAO]
    O[Chainlink ETH/USD Feed]

    U --> F
    F --> M
    M --> F
    F --> T
    F --> N
    F --> S
    F --> D
    S --> O
    D --> T
    S --> T
```

Leitura do diagrama:

- O usuario interage com a aplicacao web.
- O frontend delega assinatura e envio de transacoes para a MetaMask.
- A aplicacao conversa diretamente com os contratos SimpleToken, ParticipationNFT, Staking e SimpleDAO.
- O contrato de Staking consulta o oraculo Chainlink para incorporar o preco ETH/USD ao calculo de recompensa.
- O contrato de DAO consulta o saldo do token para determinar o peso de voto.

## 4. Modelagem dos Contratos

### 4.1 SimpleToken

Finalidade: disponibilizar o token STK como ativo central do protocolo, usado para distribuicao, stake e poder de voto.

| Item | Descricao |
| --- | --- |
| Padrao | ERC-20 |
| Nome | SimpleToken |
| Simbolo | STK |
| Controle de acesso | onlyOwner para mint |
| Papel no sistema | ativo base para staking e governanca |

| Funcoes principais | Objetivo |
| --- | --- |
| mint(address to, uint256 amount) | emitir tokens para distribuicao inicial ou recompensa |
| approve(address spender, uint256 amount) | autorizar gasto pelo contrato de staking |
| balanceOf(address owner) | consultar saldo para interface e governanca |

Regras de acesso:

- Apenas o owner pode executar mint.
- No fluxo de deploy validado, a ownership do token e transferida para o contrato de Staking.

Relacao com outros contratos:

- O Staking usa o token como ativo depositado e tambem como token de recompensa.
- A DAO usa o saldo do token como peso de voto.

### 4.2 ParticipationNFT

Finalidade: registrar uma prova unica de participacao para o usuario.

| Item | Descricao |
| --- | --- |
| Padrao | ERC-721 |
| Nome | ParticipationNFT |
| Simbolo | PNFT |
| Controle de acesso | onlyOwner para mint |
| Papel no sistema | comprovacao de participacao |

| Variavel ou funcao | Objetivo |
| --- | --- |
| _nextId | controlar o proximo tokenId a ser emitido |
| mint(address to) | cunhar NFT para um usuario |

Regras de acesso:

- Apenas o owner pode emitir NFT.
- Cada mint incrementa o identificador sequencialmente.

Relacao com outros contratos:

- Nao depende diretamente dos demais contratos para mint.
- Atua como camada complementar de reconhecimento no protocolo.

### 4.3 Staking

Finalidade: manter os saldos em stake, acumular recompensa ao longo do tempo e cunhar recompensas com base em taxa e preco do ETH.

| Item | Descricao |
| --- | --- |
| Estrutura principal | StakeInfo |
| Campos de StakeInfo | amount, rewardStored, lastUpdated |
| Token utilizado | IRewardToken apontando para SimpleToken |
| Oraculo | AggregatorV3Interface ETH/USD |
| Protecao | ReentrancyGuard |

| Funcao | Objetivo |
| --- | --- |
| stake(uint256 amount) | receber tokens aprovados pelo usuario |
| withdraw(uint256 amount) | devolver parte ou total do valor em stake |
| claimReward() | cunhar a recompensa acumulada para o usuario |
| pendingReward(address user) | exibir recompensa pendente |
| setBaseRewardRate(uint256 newRate) | ajustar taxa base de recompensa |

Regras de acesso:

- stake, withdraw e claimReward sao publicas para o usuario.
- setBaseRewardRate e restrita ao owner.
- claimReward depende de o contrato possuir permissao efetiva de mint no token, o que ocorre apos a transferencia de ownership no deploy.

Relacao com outros contratos:

- Usa SimpleToken como token depositado e reward token.
- Consulta o Chainlink Feed para calcular a recompensa.

### 4.4 SimpleDAO

Finalidade: permitir governanca simples baseada no saldo atual de STK.

| Item | Descricao |
| --- | --- |
| Token de governanca | IERC20 apontando para SimpleToken |
| Controle temporal | votingPeriod |
| Estado principal | proposalCount, proposals, hasVoted |
| Controle de acesso | execute e setVotingPeriod com onlyOwner |

| Funcao | Objetivo |
| --- | --- |
| createProposal(string description) | abrir nova proposta |
| vote(uint256 proposalId) | registrar voto ponderado por saldo |
| execute(uint256 proposalId) | marcar proposta como executada apos o periodo |
| setVotingPeriod(uint256 newPeriod) | atualizar janela de votacao |

Regras de acesso:

- Criacao de proposta exige saldo positivo do token.
- Voto exige saldo positivo e bloqueia voto duplicado.
- Execucao exige owner e so ocorre apos o fim do periodo.

Relacao com outros contratos:

- Consulta balanceOf do SimpleToken para determinar poder de voto.

## 5. Diagrama de Relacionamento Entre Contratos

```mermaid
flowchart TD
    ST[SimpleToken]
    PN[ParticipationNFT]
    SK[Staking]
    DAO[SimpleDAO]
    OR[Chainlink ETH/USD Feed]
    USER[Usuario]

    USER -->|approve| ST
    USER -->|stake e withdraw| SK
    USER -->|claim reward| SK
    USER -->|criar proposta e votar| DAO
    USER -->|receber NFT| PN
    SK -->|transferFrom e transfer| ST
    SK -->|mint reward| ST
    SK -->|consulta preco| OR
    DAO -->|balanceOf para peso de voto| ST
```

Observacao arquitetural importante:

- O deploy do projeto transfere a ownership do SimpleToken para o contrato de Staking.
- Isso significa que, apos o deploy final, o Staking passa a ser o agente autorizado a mintar recompensas no token.

## 6. Fluxo Funcional do Usuario

| Etapa | Acao do usuario | Contrato ou camada acionada | Resultado esperado |
| --- | --- | --- | --- |
| 1 | conectar carteira | Frontend + MetaMask | conta e rede ficam disponiveis para o dApp |
| 2 | configurar ou carregar enderecos | Frontend | contratos corretos ficam prontos para uso |
| 3 | mintar STK quando permitido | SimpleToken | tokens emitidos para a carteira alvo |
| 4 | aprovar STK para staking | SimpleToken | allowance liberada para o contrato Staking |
| 5 | fazer stake | Staking | saldo travado e posicao registrada |
| 6 | aguardar acumulacao | Staking + Chainlink Feed | reward pendente cresce com tempo e preco |
| 7 | sacar stake | Staking | parte ou total do saldo e devolvido |
| 8 | claimar reward | Staking + SimpleToken | reward e mintada para o usuario |
| 9 | mintar NFT quando permitido | ParticipationNFT | usuario recebe comprovante de participacao |
| 10 | criar proposta | SimpleDAO | nova proposta e aberta com prazo de votacao |
| 11 | votar | SimpleDAO + SimpleToken | peso de voto e computado conforme saldo atual |
| 12 | executar proposta | SimpleDAO | proposta e marcada como executada apos prazo |

## 7. Modelagem de Dados Simplificada

### 7.1 SimpleToken

| Variavel | Tipo | Descricao |
| --- | --- | --- |
| owner | address | endereco autorizado a executar mint |
| balances | mapping implícito do ERC-20 | saldo de cada conta |
| allowances | mapping implícito do ERC-20 | permissoes para gasto por terceiros |

### 7.2 ParticipationNFT

| Variavel | Tipo | Descricao |
| --- | --- | --- |
| _nextId | uint256 | proximo identificador do NFT |
| owner | address | endereco autorizado a cunhar NFTs |
| owners | mapping implícito do ERC-721 | posse de cada tokenId |

### 7.3 Staking

| Variavel | Tipo | Descricao |
| --- | --- | --- |
| rewardToken | IRewardToken | token usado para stake e recompensa |
| priceFeed | AggregatorV3Interface | feed Chainlink ETH/USD |
| baseRewardRate | uint256 | taxa base de recompensa |
| stakes | mapping(address => StakeInfo) | estado individual de stake por usuario |

| Campo de StakeInfo | Tipo | Descricao |
| --- | --- | --- |
| amount | uint256 | valor atualmente em stake |
| rewardStored | uint256 | recompensa acumulada e nao sacada |
| lastUpdated | uint256 | ultimo timestamp de atualizacao |

### 7.4 SimpleDAO

| Variavel | Tipo | Descricao |
| --- | --- | --- |
| governanceToken | IERC20 | token consultado para poder de voto |
| votingPeriod | uint256 | duracao da janela de votacao |
| proposalCount | uint256 | contador de propostas |
| proposals | mapping(uint256 => Proposal) | armazenamento das propostas |
| hasVoted | mapping(uint256 => mapping(address => bool)) | registro de voto por usuario |

| Campo de Proposal | Tipo | Descricao |
| --- | --- | --- |
| description | string | texto da proposta |
| voteCount | uint256 | soma ponderada dos votos |
| endTime | uint256 | fim do periodo de votacao |
| executed | bool | indica se a proposta foi executada |

## 8. Diagrama de Sequencia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant F as Frontend
    participant M as MetaMask
    participant T as SimpleToken
    participant S as Staking
    participant D as SimpleDAO
    participant O as Chainlink Feed

    U->>F: Clicar em conectar carteira
    F->>M: Solicitar contas e rede
    M-->>F: Signer e endereco ativos

    U->>F: Solicitar mint de STK
    F->>M: Assinar transacao de mint
    M->>T: Executar mint
    T-->>F: Confirmacao da transacao

    U->>F: Aprovar STK para staking
    F->>M: Assinar approve
    M->>T: approve(staking, amount)
    T-->>F: Allowance registrada

    U->>F: Fazer stake
    F->>M: Assinar stake
    M->>S: stake(amount)
    S->>T: transferFrom(usuario, staking, amount)
    S-->>F: Stake registrado

    U->>F: Consultar reward
    F->>S: pendingReward(user)
    S->>O: latestRoundData()
    O-->>S: preco ETH/USD
    S-->>F: recompensa calculada

    U->>F: Votar em proposta
    F->>M: Assinar voto
    M->>D: vote(proposalId)
    D->>T: balanceOf(usuario)
    T-->>D: saldo atual
    D-->>F: voto computado
```

## 9. Regras de Negocio

- Apenas o owner do SimpleToken pode executar mint.
- Apenas o owner do ParticipationNFT pode executar mint.
- O usuario precisa executar approve antes de fazer stake.
- O contrato Staking atualiza reward com base em tempo, valor em stake e preco ETH/USD.
- O claim de reward so funciona quando existe recompensa acumulada positiva.
- A criacao de proposta exige saldo positivo de STK.
- O voto exige saldo positivo de STK e impede duplicidade por proposta.
- A execucao de proposta so ocorre apos o encerramento do periodo de votacao.
- No fluxo de deploy do projeto, o ownership do SimpleToken e transferido para o Staking para permitir mint de rewards.

## 10. Seguranca e Boas Praticas

O projeto adota mecanismos classicos de seguranca adequados a um MVP academico. Os contratos SimpleToken, ParticipationNFT e SimpleDAO usam Ownable para restringir funcoes administrativas. O contrato Staking utiliza ReentrancyGuard para proteger operacoes sensiveis como stake, withdraw e claimReward contra chamadas reentrantes. Alem disso, o compilador Solidity 0.8.28 oferece verificacao nativa de overflow e underflow aritmetico.

Ainda assim, o escopo permanece propositalmente simples. A DAO nao implementa quorum, snapshot historico de voto nem execucao de acoes de governanca reais. O staking usa uma modelagem basica de recompensa, sem multipool, sem penalidade de lockup e sem estrategia de treasury. Portanto, a arquitetura e adequada como prova de conceito e base didatica, mas nao deve ser tratada como pronta para producao sem endurecimento adicional.

## 11. Decisoes de Arquitetura

Separar o protocolo em token, NFT, staking e DAO trouxe modularidade e clareza didatica. O token concentra utilidade economica e poder de voto. O NFT atua como camada independente de comprovacao. O staking concentra a logica financeira e a integracao com o oraculo. A DAO fica isolada para tratar somente governanca. Essa divisao reduz acoplamento, melhora a manutencao e facilita extensoes futuras, como trocar o modelo de recompensa ou evoluir a governanca sem reescrever todo o sistema.

## 12. Conclusao Arquitetural

O SimpleStakeDAO MVP apresenta uma arquitetura coerente para um projeto academico de Web3, com separacao clara de responsabilidades, integracao funcional entre frontend e contratos, e uso de componentes reconhecidos do ecossistema Ethereum, como OpenZeppelin, MetaMask e Chainlink. O desenho prioriza compreensao, demonstracao pratica e facilidade de validacao em ambiente de testes e rede Sepolia.

Como evolucoes naturais, o projeto pode incorporar snapshot de voto, quorum, eventos de negocio mais ricos, paineis analiticos no frontend, regras adicionais para emissao de NFT e modelos mais sofisticados de recompensa. Mesmo no estado atual, a arquitetura ja cumpre bem o papel de documentar um fluxo completo de token, staking, NFT e governanca em um unico MVP.