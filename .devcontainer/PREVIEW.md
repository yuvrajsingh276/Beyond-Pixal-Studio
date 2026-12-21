# Beyond Pixels Studio — private mobile preview

This branch includes all Phase 1–5 changes and the temporary Codespaces launcher. It does **not** deploy to Vercel or change the main branch.

## Start
1. Open the `preview/mobile-testing` branch on GitHub, choose **Code → Codespaces → Create codespace on preview/mobile-testing**. Choose the smallest available machine and check remaining included usage before starting.
2. Wait for dependency setup and the local server to start. A browser preview should open automatically. If not, select **Ports → 3000 → Open in Browser** in the Codespace.
3. Keep port 3000 **Private**. Never make this port public.

## Preview-only test login
- User: **Yuvraj**, **Shuvashish**, or **Advit**
- Password: **BPS-Preview-Only-2026**

These are disposable demo credentials, NOT production credentials. Supabase, YouTube and AI integration secrets are intentionally not loaded. Create dummy stories and test workflows; data is browser-local. Do not enter personal or production data.

## Stop
Go to https://github.com/codespaces and stop the preview Codespace when done. Delete it after testing if no longer needed to release its storage. Codespaces has its own compute/storage quota, independent of Vercel.

Phase 5 production build and automated browser tests already passed in GitHub Actions: https://github.com/yuvrajsingh276/Beyond-Pixal-Studio/actions/runs/50841677214

This Codespace is for interactive review only. Do not merge the preview branch into main.
