
import { readFileSync } from "node:fs";

const RPC_URL = "http://127.0.0.1:8545";

const DEPLOYER = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266";

const artifactPath = new URL(
    "../artifacts/contracts/KephriRegistry.sol/KephriRegistry.json",
    import.meta.url
);

const artifact = JSON.parse(
    readFileSync(artifactPath, "utf8")
);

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

    const result = await response.json();

    if (result.error) {
        throw new Error(result.error.message);
    }

    return result.result;
}

async function main() {
    console.log("KEPHRI SMART CONTRACT DEPLOYMENT");
    console.log("--------------------------------");

    const chainId = await rpc("eth_chainId");

    console.log("Connected Chain ID:", parseInt(chainId, 16));
    console.log("Deployer:", DEPLOYER);

    console.log("\nDeploying KephriRegistry...");

    const transactionHash = await rpc("eth_sendTransaction", [{
        from: DEPLOYER,
        data: artifact.bytecode,
        gas: "0x2dc6c0"
    }]);

    console.log("Transaction Hash:", transactionHash);

    const receipt = await rpc(
        "eth_getTransactionReceipt",
        [transactionHash]
    );

    if (!receipt) {
        throw new Error("Deployment receipt not available.");
    }

    if (receipt.status !== "0x1") {
        throw new Error("Smart contract deployment failed.");
    }

    console.log("\nDEPLOYMENT SUCCESSFUL");
    console.log("---------------------");
    console.log("Contract Address:", receipt.contractAddress);
    console.log("Block Number:", parseInt(receipt.blockNumber, 16));
    console.log("Gas Used:", parseInt(receipt.gasUsed, 16));
}

main().catch((error) => {
    console.error("\nDEPLOYMENT ERROR:", error.message);
    process.exitCode = 1;
});
