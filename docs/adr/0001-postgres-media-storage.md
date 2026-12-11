# ADR 0001: Store Uploaded Product Images in PostgreSQL

## Context

The platform runs on Render's free Web Service plan, which uses an ephemeral local filesystem that resets on restarts, sleeps, or redeploys. Admins must be able to upload product images directly from the independent dashboard using only free-tier infrastructure (Render, Neon, GitHub).

## Decision

Store uploaded product images (validated image types, bounded size) as binary payloads in a `media_assets` table in Neon PostgreSQL and serve them from `/api/media/:id` with immutable HTTP cache headers.

## Alternatives Considered

- Local `uploads/` folder on disk: rejected because files are lost whenever the Render free instance restarts.
- External object storage (S3, Cloudinary, R2): rejected to avoid extra paid/credentialed third-party accounts beyond Render, Neon, and GitHub.

## Consequences

- Zero extra external services or credentials required.
- Uploaded images are immediately backed up with the Neon database and work across deploys.
- Upload payload size is capped at 2 MB per image (with client-side compression in the admin dashboard) to respect Neon free-tier storage limits.
