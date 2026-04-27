# SimpleStakeDAO MVP

## Status atual
- Deploy real concluido na Sepolia
- Enderecos reais configurados no frontend e no .env
- Fluxo do frontend validado ponta a ponta com MetaMask
- Suite de testes Hardhat criada e aprovada

## Objetivo
SimpleStakeDAO e um protocolo minimo que incentiva participacao:
- Usuarios recebem um token utilitario (ERC-20)
- Fazem stake para ganhar recompensas
- Recebem um NFT como prova de participacao
- Votam em propostas simples (DAO)
- A recompensa ajusta com o preco ETH/USD via oraculo

## Modelagem (problema e solucao)
Problema: como incentivar usuarios a participar de um protocolo simples sem complexidade extra.
Solucao: um token de utilidade para stake e voto, NFT como comprovante, e recompensas basicas que reagem ao preco do ETH.

### Arquitetura simples
- SimpleToken (ERC-20): token para stake e voto
- ParticipationNFT (ERC-721): prova de participacao
- Staking: recebe stake, calcula recompensa, e usa oraculo
- SimpleDAO: propostas e votos simples

### Diagrama de arquitetura
```mermaid
flowchart LR
   U[Usuario / MetaMask]
   F[Frontend ethers.js]
   T[SimpleToken ERC-20]
   N[ParticipationNFT ERC-721]
   S[Staking]
   D[SimpleDAO]
   O[Chainlink ETH/USD Feed]

   U --> F
   F --> T
   F --> N
   F --> S
   F --> D
   U -->|aprova e faz stake| T
   T -->|transferFrom / mint reward| S
   S -->|consulta preco| O
   U -->|vota com saldo atual| D
   T -->|balanceOf| D
   N -->|mint onlyOwner| U
```

### Fluxo resumido
1. O usuario conecta a carteira no frontend.
2. O owner pode mintar STK e NFT.
3. O usuario aprova STK e faz stake no contrato Staking.
4. O Staking consulta o feed ETH/USD para ajustar a recompensa.
5. O usuario pode sacar stake, claimar reward e participar da DAO.
6. A DAO usa o saldo atual de STK como poder de voto.

### Por que ERC-20 e ERC-721
- ERC-20: representa utilidade e poder de voto, facil de integrar em staking
- ERC-721: prova unica de participacao para cada usuario

## Contratos
- SimpleToken: ERC-20 com mint apenas do owner
- ParticipationNFT: ERC-721 com mint apenas do owner
- Staking: stake, withdraw, claim, e ajuste de recompensa via Chainlink
- SimpleDAO: criar proposta, votar, executar (sem logica complexa)

## Seguranca basica
- Ownable: controla funcoes de admin como mint e execucao
- ReentrancyGuard: protege stake, withdraw e claim de reentrancia
- Solidity ^0.8.x: checagem de overflow nativa

## Oraculo Chainlink
O contrato Staking usa um feed ETH/USD para ajustar o calculo de recompensa.
Se o ETH sobe, o fator de recompensa aumenta.

## Integracao Web3 (ethers.js)
Script simples em scripts/interact.js faz:
- Approve e stake de tokens
- Claim de recompensa
- Mint de NFT (necessita owner)
- Criacao de proposta e voto

### Frontend para testes
Foi adicionado um frontend minimo em [frontend/index.html](frontend/index.html) com suporte a MetaMask para:
- Conectar carteira
- Deployar o protocolo pela propria MetaMask
- Mintar STK (owner)
- Aprovar e fazer stake
- Sacar stake e claim de reward
- Mintar NFT (owner)
- Criar proposta e votar

Como usar:
- Rode `npm run frontend:start`
- Abra `http://localhost:3000`
- Se quiser, use o painel `Deploy via MetaMask` para subir os contratos direto pelo navegador
- Preencha os enderecos dos contratos no painel de configuracao
- Conecte a carteira na rede Sepolia
- Use a carteira deployer para testar funcoes `onlyOwner`
- O frontend usa a carteira ativa da MetaMask e nao depende da `PRIVATE_KEY` do `.env`

Fluxo validado no frontend:
- conectar carteira
- mintar STK
- aprovar token
- fazer stake
- withdraw
- claim reward
- mintar NFT
- criar proposta
- votar

## Deploy (Sepolia)
1) Copie .env.example para .env e preencha:
- SEPOLIA_RPC_URL
- ETH_USD_FEED

2) Se quiser deployar pelo terminal com Hardhat, preencha tambem:
- PRIVATE_KEY

3) Se quiser apenas testar pelo frontend com MetaMask, a `PRIVATE_KEY` pode ficar vazia.

4) Instale dependencias:
- npm install

5) Compile:
- npm run compile

6) Deploy em Sepolia pelo terminal:
- npm run deploy:sepolia

Alternativa:
- Voce tambem pode fazer o deploy pela MetaMask no frontend, desde que a carteira conectada tenha Sepolia ETH e o feed ETH/USD esteja preenchido.

7) Atualize .env com enderecos reais:
- SIMPLE_TOKEN
- PARTICIPATION_NFT
- STAKING
- SIMPLE_DAO

8) Interaja pelo script:
- npm run interact:sepolia

9) Teste pelo frontend:
- npm run frontend:start
- Abra http://localhost:3000

## Enderecos Sepolia
- SimpleToken: 0xc5287EFD182521E13D360c1CB0f35e9dD2EEa5Bd
- ParticipationNFT: 0xfcdFF2943c62d0a64360FEf6E5594F9286C1b4C3
- Staking: 0x2583869B319d33aBE03Fed5Ed39503D85Ca630e3
- SimpleDAO: 0x7A0F4720207fbb21ff271c4321E97EdE3E49Ad02
- Chainlink ETH/USD Feed (Sepolia): 0x694AA1769357215DE4FAC081bf1f309aDC325306

### Links do explorer
- SimpleToken: https://sepolia.etherscan.io/address/0xc5287EFD182521E13D360c1CB0f35e9dD2EEa5Bd
- ParticipationNFT: https://sepolia.etherscan.io/address/0xfcdFF2943c62d0a64360FEf6E5594F9286C1b4C3
- Staking: https://sepolia.etherscan.io/address/0x2583869B319d33aBE03Fed5Ed39503D85Ca630e3
- SimpleDAO: https://sepolia.etherscan.io/address/0x7A0F4720207fbb21ff271c4321E97EdE3E49Ad02
- Chainlink ETH/USD Feed: https://sepolia.etherscan.io/address/0x694AA1769357215DE4FAC081bf1f309aDC325306

## Testes
Cobertura atual do MVP:
- SimpleToken: mint pelo owner e bloqueio para nao-owner
- ParticipationNFT: mint sequencial e bloqueio para nao-owner
- Staking: approve, stake, withdraw, acumulacao de reward e claim
- SimpleDAO: criacao de proposta, voto, bloqueio de voto duplicado e execucao apos o periodo

Arquivos principais de teste:
- [test/SimpleToken.test.js](test/SimpleToken.test.js)
- [test/ParticipationNFT.test.js](test/ParticipationNFT.test.js)
- [test/Staking.test.js](test/Staking.test.js)
- [test/SimpleDAO.test.js](test/SimpleDAO.test.js)

Mock usado nos testes:
- [contracts/mocks/MockV3Aggregator.sol](contracts/mocks/MockV3Aggregator.sol)

## Auditoria
Fluxo integrado no projeto:
- Hardhat: npm run audit:hardhat
- Slither: npm run audit:slither
- Mythril setup: npm run audit:mythril:setup
- Mythril execucao: npm run audit:mythril
- Fluxo completo: npm run audit

Status atual:
- Hardhat: pronto e validado
- Slither: integrado e executado no projeto
- Mythril: integrado com runner dedicado em scripts/run-mythril.js

Observacao importante sobre Mythril:
- No ambiente atual, o Python 3.13 do sistema nao e uma base confiavel para a ferramenta no Windows
- Por isso o projeto usa uma venv Python 3.12 dedicada para o Mythril
- A execucao real ainda esta bloqueada por falha de build da dependencia pyethash no Windows atual

Tentativa documentada:
- A tentativa de execucao do Mythril foi mantida formalmente em [AUDIT_REPORT.md](AUDIT_REPORT.md)
- O projeto ja inclui runner dedicado em [scripts/run-mythril.js](scripts/run-mythril.js)
- O bloqueio identificado foi externo ao codigo do protocolo e ocorreu no build nativo da dependencia pyethash

Relatorio inicial:
- Veja [AUDIT_REPORT.md](AUDIT_REPORT.md)


