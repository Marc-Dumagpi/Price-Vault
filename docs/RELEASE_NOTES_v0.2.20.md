## Price Vault v0.2.20: first public release

An independently developed browser-extension prototype that searches Shopee, Lazada, Carousell and Facebook Marketplace at once, compares the listings, and tracks the prices of products you save.

### Download
Download **Price Vault.zip** from the Assets list below (GitHub may display it as `Price.Vault.zip`). Do not use the automatic "Source code" downloads.

### Highlights
- Search four marketplaces at once, with relevance and model matching
- Cross-platform price comparison, and side-by-side comparison of up to three listings
- Vault with custom folders, price history, target prices and price-drop notifications
- Automatic checks every 6 hours, plus manual checks
- Filters for platform, condition, price, rating and sold count, with accessory filtering
- Dark and light themes, search cancellation, and remembered settings

### Install (Brave)
1. Extract `Price Vault.zip` into a permanent folder.
2. Open `brave://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.
4. Pin Price Vault, sign in to your marketplace accounts normally, and search.

To update: replace the files in your existing folder with the new ones and click **Reload** on `brave://extensions`.

### Brave setup for Shopee (please read)
On the Windows + Brave development setup, Shopee sometimes failed to load when its window was covered or unfocused. Adding the launch flag `--disable-backgrounding-occluded-windows` to the Brave shortcut fixed it. This is a confirmed workaround on that environment, not a universal requirement. Full steps are in the README under **Important Browser Setup: Shopee Background Loading**.

### Known limitations
- Unofficial prototype. Marketplace layout changes, login or verification checks can affect results.
- Prices may be starting prices or variants. Shipping, vouchers and checkout prices can differ.
- Product matching and condition detection are not perfect, and some thumbnails may be missing.
- Confirmed on Brave for Windows only. Other Chromium browsers are untested.
- TikTok Shop is not part of the active search in this version.
- Always confirm details and the final price on the marketplace before purchasing.
