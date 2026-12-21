# Changelog

## 0.4.2 (2026-12-21)

- Published from GitHub Actions with an npm provenance statement (required for n8n verified community nodes). No behaviour change.

## 0.4.0 (2026-11-27)

- Removed the "Find Local Business Leads" operation, all its fields and the call to the retired Google Maps Actor. No request to that Actor can be built any more.
- A workflow saved with the old operation now fails with a NodeOperationError: "This operation was retired on 2026-11-27; use Find Company Website then Website Contact Details".
- Removed Google Maps wording from the package description, keywords, node description and README, and removed the two Maps templates.
- Reason: the Actor was retired for legal reasons (Google Maps Additional Terms s.2).

## 0.3.2

README only: link to an optional paid setup service.

## 0.3.0

Added Find Company Website and Find Team Members.
