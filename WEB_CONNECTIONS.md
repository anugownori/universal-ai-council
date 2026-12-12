# Council web connections

Connected AIs supports API-key discovery and individual model selection. OpenRouter supports the official PKCE headless authorization flow. Keys are held in tab memory, not saved in history or local storage; reauthorize after reload or sign-out. The same-origin relay contacts fixed provider domains. Consumer subscriptions are not API entitlements. Cloud calls may incur charges and require confirmation; Private mode excludes cloud models. Perplexity can be accessed through OpenRouter if available. Copilot links are not inference connectors.

Council Account is an encrypted device-local workspace (PBKDF2 SHA-256 and AES-GCM). It is not cloud sync or server authentication. Guest data remains separate; no password reset. Export before clearing site data. Tests mock provider responses; real inference requires user credentials.
