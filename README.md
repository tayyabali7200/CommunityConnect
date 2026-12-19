# CommunityConnect
community platform application 


## Getting started

### Prerequisites
- Node.js LTS (see `.nvmrc`) and npm
- Expo Go installed on your Android or iOS device
- A Supabase project (free tier)

### Setup
1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Supabase project values:
   ```powershell
   Copy-Item .env.example .env
   ```
3. Start the Expo development server:
   ```powershell
   npx expo start
   ```
   Scan the QR code with Expo Go on your phone (add `--tunnel` if your phone cannot reach your PC over LAN).
