# Internal CMS

Fastify + PostgreSQL backend and a Next.js (App Router) admin, all plain JavaScript.

## Run it

```bash
# 1. Database
createdb cms

# 2. Backend (port 1338)
cd backend
cp .env.example .env     # set DATABASE_URL, JWT_SECRET, admin email/password
npm install
npm run seed             # creates tables and the first admin user
npm run dev

# 3. Admin (port 3001)
cd ../admin
cp .env.example .env.local
npm install
npm run dev              # open http://localhost:3001
```

## How it works

- **Content types** are stored as JSON field definitions in `content_types`. Entries live in one `entries` table as JSONB, so changing a content type never needs a database migration.
- **Field types:** string, text, richtext, email, number, boolean, date, datetime, enumeration, media (URL), json, relation (one or many).
- **Media** is a URL plus alt text. Set `MEDIA_ALLOWED_HOSTS=digitaloceanspaces.com` to only accept your Spaces URLs.
- **Draft and publish:** the public API only returns published entries. Admins publish or unpublish in the UI.
- **Roles:** `admin` (everything) and `editor` (content only).

## Public API (Strapi-like)

Send `Authorization: Bearer <token>` (create tokens in the admin), or set `PUBLIC_READ=true` for open reads.

```
GET    /api/articles
GET    /api/articles?filters[title][$containsi]=news&filters[views][$gte]=10
GET    /api/articles?sort=publishedAt:desc&pagination[page]=2&pagination[pageSize]=10
GET    /api/articles?populate=*              # or populate=author,tags
GET    /api/articles/12
POST   /api/articles       { "data": { "title": "Hi" } }     # full-access token, draft
PUT    /api/articles/12    { "data": { "title": "New" } }    # add ?status=published to publish
DELETE /api/articles/12
GET    /api/homepage                         # single types use the singular name
```

Filter operators: `$eq $ne $gt $gte $lt $lte $in $notIn $null $contains $containsi $notContains $notContainsi $startsWith $endsWith`, combined with `$and`, `$or`, `$not`.

Responses look like `{ "data": [...], "meta": { "pagination": { page, pageSize, pageCount, total } } }`. Entries are flat: `{ id, title, ..., createdAt, updatedAt, publishedAt }`.

## Next.js frontend example

```js
const res = await fetch(`${process.env.CMS_URL}/api/articles?populate=*`, {
  headers: { Authorization: `Bearer ${process.env.CMS_TOKEN}` },
  next: { revalidate: 60 },
});
const { data } = await res.json();
```

## Not built yet

Webhooks (to revalidate Next.js on publish), versioning and audit log, per-content-type permissions, i18n, components and dynamic zones, rate limiting on login, tests.
