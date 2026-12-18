# Flux provider setup

This document records the configuration names for Flux image generation through
Hugging Face.

## Configuration

Set these non-secret values in the runtime environment:

```env
FLUX_PROVIDER=huggingface
FLUX_GENERATION_ENABLED=true
```

Add these values as **Replit Secrets**. Do not commit them to GitHub, place them
in this document, or paste them into chat:

- `HF_TOKEN` — a Hugging Face access token authorized to use the inference
  endpoint and model selected by the application.
- `FLUX_GENERATION_ACCESS_CODE` — the private access code required by the
  application before it allows Flux generation.

Configure each variable in the Replit Secrets panel for every environment where
the feature should run. Keep the access code private and rotate it if it is
shared unintentionally.

## Verify the setup

1. Confirm `FLUX_PROVIDER` is exactly `huggingface`.
2. Confirm `FLUX_GENERATION_ENABLED` is exactly `true`.
3. Confirm both secrets are set and contain no surrounding quotes or whitespace.
4. Restart the application after changing its environment.
5. Use the application's generation flow to check that the token has access to
   the requested Hugging Face model.

## Current repository status

These variable names are not currently read by the application code in this
repository. Adding them to Replit Secrets alone does not enable image generation;
the provider integration must also be implemented in the application.
