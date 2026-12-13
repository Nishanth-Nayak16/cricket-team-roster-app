# Team Squad & Jersey Portal

A companion React + TypeScript + Vite web app where team owners and icon players can view their squads, restore an auction backup JSON, edit player jersey & contact details, and export team or master jersey sheets to CSV.

## Run locally
1. Install Node.js 20 or newer.
2. Extract this folder.
3. Run:
   ```bash
   npm install
   npm run dev
   ```

## Features
- **Restore Auction Backup (`JSON`)**: Upload `cricket-auction-backup.json` directly (and comes preloaded with your latest auction squads so it works immediately on first open).
- **Locked Auction Fields**: Player **Name** and **Category** stay locked to the restored auction JSON.
- **Editable Team & Jersey Details**:
  - **Team Owner** & **Team Icon** (editable per team, with Icon Player included as Slot 1 in the squad roster so their jersey & contact details can also be filled in)
  - **Phone Number**, **Name on Jersey**, and **Number on Jersey** for every squad member (Team Icon + all bought players)
- **Add / Move Squad Members (Optional)**: Supports assigning any unsold player (such as `p51` Raghavendra) or adding a walk-in player if needed.
- **CSV & JSON Export**: Export a clean jersey-printing & contact CSV per team or for all teams combined, plus full JSON backup/restore.
