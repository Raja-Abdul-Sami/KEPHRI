# KEPHRI
### Blockchain-Based Digital Document Integrity and Verification System

KEPHRI is an academic software project that combines cryptographic document fingerprinting, blockchain-backed integrity proofs, and advanced database management features.

## Technology Stack

- Frontend: React, Vite, Tailwind CSS
- Backend: Python, FastAPI
- Database: PostgreSQL 18
- Blockchain: Solidity, Hardhat
- Document Fingerprinting: SHA-256
- Blockchain Integration: Web3.py

## Core Features

1. Secure authentication and role-based access control
2. Document registration and SHA-256 fingerprinting
3. Blockchain-backed document integrity proofs
4. Independent document verification
5. QR-based document verification
6. Document revocation
7. Verification and audit history
8. Advanced PostgreSQL database functionality

## Architecture

React Frontend
      |
      v
FastAPI Backend
      |
      +---- PostgreSQL Database
      |
      +---- Solidity Smart Contract
                    |
                    v
             Local Blockchain

## Project Status

Development environment initialized.
Application implementation in progress.

## Security Principle

Original documents and sensitive information remain off-chain.
Only cryptographic fingerprints and necessary proof metadata are
recorded on the blockchain.
