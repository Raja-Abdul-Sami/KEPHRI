
import { readFileSync, writeFileSync } from "node:fs";

const RPC_URL = process.env.BLOCKCHAIN_RPC_URL || "http://127.0.0.1:8545";
const EXPECTED_CHAIN_ID = 31337;

// Public, pre-funded Hardhat development account.
// Never use this account outside a disposable local development network.
const DEPLOYER = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266";

const artifactPath = new URL(
    "../artifacts/contracts/KephriRegistry.sol/KephriRegistry.json",
    import.meta.url
);

const deploymentPath = new URL(
    "../deployment.local.json",
    import.meta.url
);

const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));

async function rpc(method, params = []) {
    const response = await fetch(RPC_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            jsonrpc: "2.0",
            method,
            params,
            id: 1
        })
    });

    if (!response.ok) {
        throw new Error(`RPC HTTP error: ${response.status}`);
    }

    const result = await response.json();

    if (result.error) {
        throw new Error(result.error.message);
    }

    return result.result;
}

async function waitForReceipt(transactionHash) {
    for (let attempt = 0; attempt < 30; attempt++) {
        const receipt = await rpc(
            "eth_getTransactionReceipt",
            [transactionHash]
        );

        if (receipt) {
            return receipt;
        }

        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    throw new Error("Deployment receipt timed out.");
}

async function main() {
    console.log("KEPHRI SMART CONTRACT DEPLOYMENT");
    console.log("--------------------------------");

    const chainId = parseInt(await rpc("eth_chainId"), 16);

    console.log("Connected Chain ID:", chainId);
    console.log("Deployer:", DEPLOYER);

    if (chainId !== EXPECTED_CHAIN_ID) {
        throw new Error(
            `Wrong network. Expected ${EXPECTED_CHAIN_ID}, received ${chainId}.`
        );
    }

    const deployerBalance = await rpc(
        "eth_getBalance",
        [DEPLOYER, "latest"]
    );

    if (BigInt(deployerBalance) === 0n) {
        throw new Error("Deployer has no ETH balance.");
    }

    console.log("\nDeploying KephriRegistry...");

    const transactionHash = await rpc("eth_sendTransaction", [{
        from: DEPLOYER,
        data: artifact.bytecode,
        gas: "0x2dc6c0"
    }]);

    console.log("Transaction Hash:", transactionHash);

    const receipt = await waitForReceipt(transactionHash);

    if (receipt.status !== "0x1") {
        throw new Error("Smart contract deployment failed.");
    }

    const contractAddress = receipt.contractAddress;

    const deployedCode = await rpc(
        "eth_getCode",
        [contractAddress, "latest"]
    );

    if (!deployedCode || deployedCode === "0x") {
        throw new Error("Deployment succeeded but contract code is missing.");
    }

    const deploymentRecord = {
        network: "hardhat",
        chainId,
        contractName: "KephriRegistry",
        contractAddress,
        deploymentTransaction: transactionHash,
        deploymentBlock: parseInt(receipt.blockNumber, 16),
        deployer: DEPLOYER
    };

    writeFileSync(
        deploymentPath,
        JSON.stringify(deploymentRecord, null, 2) + "\n",
        "utf8"
    );

    console.log("\nDEPLOYMENT SUCCESSFUL");
    console.log("---------------------");
    console.log("Contract Address:", contractAddress);
    console.log("Block Number:", deploymentRecord.deploymentBlock);
    console.log("Gas Used:", parseInt(receipt.gasUsed, 16));
    console.log("Contract Code Verified: YES");
    console.log("Deployment Record: blockchain/deployment.local.json");
}

main().catch(error => {
    console.error("\nDEPLOYMENT ERROR:", error.message);
    process.exitCode = 1;
});
