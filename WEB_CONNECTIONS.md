# Council web connections

Connected AIs supports API-key discovery and individual model selection. OpenRouter supports the official PKCE headless authorization flow. Keys are held in tab memory, not saved in history or local storage; reauthorize after reload or sign-out. The same-origin relay contacts fixed provider domains. Consumer subscriptions are not API entitlements. Cloud calls may incur charges and require confirmation; Private mode excludes cloud models. Perplexity can be accessed through OpenRouter if available. Copilot links are not inference connectors.

Council Account is an encrypted device-local workspace (PBKDF2 SHA-256 and AES-GCM). It is not cloud sync or server authentication. Guest data remains separate; no password reset. Export before clearing site data. Tests mock provider responses; real inference requires user credentials.

## Add a custom AI

Connected AIs → Add custom AI accepts a display name, optional official app link, HTTPS OpenAI-compatible API base URL, optional bearer API key and model ID. Discover models if supported or enter a model ID manually. Test & connect sends a small actual chat request with explicit consent and enables the model only if a valid chat response arrives. Custom definitions persist in the current workspace, keys remain tab-only. Reconnect after reload; disable, disconnect, edit, or remove any custom AI. Custom requests go directly from the browser, never through the Vercel relay; the API must support browser CORS. No generic server-side URL forwarding is allowed. Consumer-only sites, incompatible protocols and APIs without CORS are not supported. Private mode excludes custom models. Provider charges may apply.
