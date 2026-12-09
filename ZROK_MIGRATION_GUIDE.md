# 📱 Station Hub — Mobile Remote Tunnel (Native Zrok) Migration Guide

This guide walks you through transferring your existing Zrok credentials from the legacy Docker Compose setup into Station Hub's new native UI, enabling instant, lightweight mobile access to your Kanban board without Docker Desktop.

---

## ⚡ Quick Summary: What Changed?

| Feature | Legacy Setup (Docker Compose) | New Setup (Native Zrok) |
| :--- | :--- | :--- |
| **Orchestration** | Docker Desktop + WSL2 VM | Native standalone `zrok.exe` |
| **RAM Footprint** | ~2,500 MB – 4,000 MB | **~25 MB** (99% reduction) |
| **Reverse Proxy** | Nginx Proxy Manager container | Zrok Native Edge Basic Auth |
| **Public Domain** | `https://bongangubo.share.zrok.io` | **`https://bongangubo.share.zrok.io`** (Preserved!) |
| **Multi-Port Targets** | Hardcoded internal Docker IP | **Dynamic UI Multi-Service Manager** |
| **Management** | Manual `.bat` files & terminal | **Integrated UI Tab in Workspace Configurations** |

---

## 🛠️ Step-by-Step Migration via the UI

### Step 1: Open the Configurations Modal
1. Open Station Hub in your browser (`http://localhost:3000`).
2. Click the **Configurations / Sync** button in the header (or click **Sync** on the left panel).
3. In the tab navigation bar, select the new **Mobile Tunnel** tab (marked with a pink radio icon).

---

### Step 2: Verify Zrok CLI Binary Status
At the top of the tab, check the **Zrok CLI Binary** status card:
- If it displays **Zrok CLI Binary Ready** (`v0.4.45`), the binary is already in place at `station-hub/bin/zrok.exe`.
- If it displays *Not Installed*, click the green **Install Zrok CLI (1-Click)** button. Station Hub will automatically download and configure the binary for your OS.

---

### Step 3: Fill in Your Credentials
Scroll down to the **Zrok Account & Vanity Credentials** section and enter your values:

| Field | Value to Enter | Explanation |
| :--- | :--- | :--- |
| **Execution Mode** | **Persistent Vanity Mode** *(Selected by default)* | Preserves your custom subdomain across reboots. |
| **Zrok Enable Token** | `noWDIamaRM3R` | Your unique Zrok machine authorization token. |
| **Vanity Subdomain** | `bongangubo` | Sets your public URL to `https://bongangubo.share.zrok.io`. |

---

### Step 4: Configure HTTP Basic Authentication (Security Shield)
The legacy setup used Nginx Proxy Manager for authentication. The new system enforces HTTP Basic Authentication natively at Zrok's cloud edge:
1. Ensure the **Edge HTTP Basic Authentication** toggle is **ON** (green).
2. Set your **Mobile Username** (e.g. `station` or your preferred username).
3. Set your **Mobile Password** (e.g. your private password or PIN).

> [!IMPORTANT]
> When you open `https://bongangubo.share.zrok.io` on your phone, your browser will prompt you for this username and password before loading the board. This prevents web bots and crawlers from accessing your workspace.

---

### Step 5: Select or Add Local Port Targets
In the **Local Port Targets** section:
- **Station Hub UI** is set to port `3000` by default (or click **Auto-Detect Station Hub Port** if running on a custom port).
- The radio button should be selected on **Station Hub UI**.
- *Optional:* You can also click **+ Add Port Target** to add other local services (such as n8n on `5678` or Python APIs on `8000`) to switch between them anytime!

---

### Step 6: Save & Start the Tunnel
1. Click **Save Tunnel Settings** (saved permanently to `.tasks/tunnel.json`).
2. Click the green **Start Mobile Tunnel** button.
3. Within 1–2 seconds, the status badge will turn green: **Tunnel Active & Connected**.
4. You will see:
   - Your public link: `https://bongangubo.share.zrok.io`
   - An instant **QR Code** on screen!

---

## 📲 Connecting from Your Phone

1. Open your phone camera and point it at the QR code on your PC monitor (or type `https://bongangubo.share.zrok.io` into Safari/Chrome).
2. Type your **Mobile Username** and **Password** when prompted.
3. Your Station Hub Kanban board will load with live bidirectional syncing!
4. **Tip for Home Screen App (PWA):**
   - **iOS (Safari):** Tap the Share button (`⎋`) → Select **Add to Home Screen**.
   - **Android (Chrome):** Tap the three dots (`⋮`) → Select **Add to Home screen** (or **Install App**).
   - Now Station Hub opens like a native full-screen app right from your home screen.

---

## 🧹 Retiring the Legacy Docker Stack & Reclaiming RAM

Now that your native tunnel is running, you can safely shut down and retire the legacy Docker containers:

1. Open PowerShell or Command Prompt.
2. Navigate to the legacy tunnel folder:
   ```cmd
   cd /d "C:\Users\nomvu\OneDrive\Desktop\ecomach\global-workspace\.vscode\Tunnel"
   ```
3. Stop and remove the old containers:
   ```cmd
   docker compose down
   ```
4. You can now close or disable Docker Desktop. Your PC will immediately reclaim **2.5GB to 4GB of RAM** and experience cooler temperatures and longer battery life!
