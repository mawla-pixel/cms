# Almamoura Festival News CMS

The CMS is a static web application backed by the existing Supabase project.

## Files

- `index.html`, `styles.css`, `app.js`: public news pages and admin editor
- `Dockerfile`, `nginx.conf`: production container
- `../almamoura_app/supabase/migrations/20261208000000_create_festival_news_cms.sql`: database and image-storage setup

## Supabase setup

Apply the migration through Supabase CLI or the Supabase SQL editor.

Create or reuse a Supabase Auth account for the CMS administrator, then set:

```json
{
  "role": "festival_admin"
}
```

as the user's `app_metadata.role`. Set `app_metadata`, not `user_metadata`, because the CMS and database policies trust app metadata.

Enable Email/Password authentication in Supabase Auth. Add `https://news.almamourafestival.com` to the allowed authentication redirect/origin settings if it is required by the deployed hosting provider.

## Build and run locally

```bash
cd cms
docker build -t almamoura-news-cms .
docker run --rm -p 8080:80 almamoura-news-cms
```

Open `http://localhost:8080`. The admin editor is at `http://localhost:8080/#admin`.

## Deploy

Deploy the container to the selected host, then configure the host to serve it at `https://news.almamourafestival.com/`. Point the DNS subdomain to the hosting provider and configure HTTPS. The mobile and web app already opens this URL in the News tab.
