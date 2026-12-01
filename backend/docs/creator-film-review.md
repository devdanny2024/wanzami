# Creator films: onboarding, Film KYC and release

Creator authentication remains separate from viewer and staff sessions. Active creators acknowledge the submission and rights-review process during onboarding. Each film is saved as a draft; an account is not a film approval.

A submission needs a synopsis, language, genre, artwork, completed master upload, named rights declaration, and copyright/distribution evidence. An identity document alone does not establish rights. Multipart keys alone do not count as completed uploads; completion verifies the object and records a timestamp. Submitted records and evidence cannot be edited through draft endpoints.

Staff with `creators:manage` can review films and download evidence. Approval also requires `movies:manage`, an explicit rights-review acknowledgement, and valid nonempty languages, genres and collections from Discover. Named indigenous languages roll up into Indigenous. Reviewer ID and review timestamps are retained. Approval locks the submission row to prevent two reviewers creating duplicate titles.

Approval creates a hidden catalogue movie, copies reviewed metadata, creates rendition assets and a processing job, and queues the existing transcoder. Pricing stays a separate catalogue decision; a creator's suggested PPV price is not automatically applied. Queue failures are visible as failed processing jobs and can be retried in Admin Processes. Approval does not automatically publish a film.

Staff publish after processing. Both the explicit publish endpoint and catalogue updates that would expose a creator film enforce rights review, valid categories and completed video processing. Non-creator catalogue workflows retain their existing behavior. Previously approved records are not silently marked as reviewed; they need review data before a new publication action can pass. Ordinary metadata edits to older, already-live manually linked films remain available. That compatibility exception cannot expose a hidden film. Public creator profiles exclude pending-review titles.

New Film KYC documents are encrypted with AES-256-GCM before entering object storage. `CREATOR_DOCUMENT_KEY` must be a persistent base64-encoded 32-byte key in the backend environment, backed up securely. Losing/changing it makes stored evidence unreadable. The public media URL contains ciphertext, not usable documents. Downloads require staff authorization, return attachment bytes, and use `private, no-store` and `nosniff`. Public document URLs are not included in review responses. No identity verification provider or automated legal determination is implied by Film KYC: the content team reviews distribution evidence for each film.

Validation includes schema/encryption tests, an isolated Postgres integration test covering concurrent approval and publication gates, and fixture-based browser checks. Integration tests refuse to use a database whose URL does not contain `creator_review_test`.
