# Changelog

All notable changes to Price Vault are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.2.21] - 2026-12-13

- Match the price-check worker window to the user's normal browser size, with the existing safe fallback.
- Give Lazada searches a bounded extra wait for late thumbnail URLs and keep images that arrive after the first listing read.
- Shorten the README while keeping the installation and Brave setup instructions.
- Automated mocked regression checks passed; live marketplace testing on Windows is still needed.

## [0.2.20] - 2026-12-13

First public release. Earlier development builds were not published.

### Included
- Simultaneous search across Shopee, Lazada, Carousell and Facebook Marketplace.
- Relevance and model matching, cross-platform price comparison, and side-by-side comparison of up to three listings.
- Lazy-loaded product thumbnails (image URLs only are stored).
- Vault with custom folders, saved-product indicators and duplicate prevention.
- Automatic (every 6 hours) and manual price checking, price history, target prices and price-drop notifications.
- Platform, condition, price sort, rating and sold-count filters; accessory filter; optional partial matches; persistent filter preferences; reset filters.
- Search cancellation, dark and light themes, and remembered popup tab.
- Temporary unfocused browser windows for marketplace work, with automatic cleanup.
- Lazada search-page handling for both catalog and tag URLs, with a clearer message for Lazada's slider check.

### Notes
- TikTok Shop is not part of the active marketplace search in this version.
- Confirmed development environment: Brave on Windows.
