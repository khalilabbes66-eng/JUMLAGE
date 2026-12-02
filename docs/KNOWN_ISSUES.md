# Known production issues

Evidence collected on 2 December 2026 is recorded in [Production stabilization](PRODUCTION_STABILIZATION.md).

| Issue | Status | Verified finding |
| --- | --- | --- |
| ISSUE-001 · S3 uploads | FAIL | Authenticated Render health identified `SignatureDoesNotMatch` in its storage check. A private synthetic PNG upload returned 503 `SERVICE_UNAVAILABLE`. The fixture lookup confirmed zero remaining records. |
| ISSUE-002 · Hidden UUIDs | PASS | The isolated Studio and migration checks cover generated article and translation IDs and required database fields. |
| ISSUE-003 · Missing approved articles | FAIL | The hosted database reports one eligible article translation. The French and English frontend requests returned 503. |
| ISSUE-004 · Delivery endpoint | FAIL | Both extension packages are enabled. Both protected routes returned the authentication guard’s plain-text 404 and private cache header with the available token. A nonexistent route returned a JSON 404. |
| ISSUE-005 · Editorial policy and readiness | FAIL | Hosted PostgreSQL reports zero `JUMLAGE Editor` roles and the pre-V1.9 schema. The isolated V1.9 guard and policy passed. |
| ISSUE-006 · Frontend HTTP 503 | FAIL | Both frontends returned 503. The French response retained `private, no-store` and `Retry-After: 30`. Runtime diagnostics are included in the feature branch. |
