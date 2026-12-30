<p align="center">
  <img width="128" height="128" src="public/icon.png" alt="Re:Backlogs">
</p>

# Re:Backlogs

[![GitHub release](https://img.shields.io/github/release/kaishuu0123/rebacklogs.svg)][releases]
[![Docker Pulls](https://img.shields.io/docker/pulls/kaishuu0123/rebacklogs.svg)][docker]

[releases]: https://github.com/kaishuu0123/rebacklogs/releases
[docker]: https://hub.docker.com/r/kaishuu0123/rebacklogs/

Re:Backlogs is an Open Source project management tool.
It aims to be simple and easy to use Backlogs.

[Japanese:README.ja.md](https://github.com/kaishuu0123/rebacklogs/blob/main/README.ja.md)

## Screenshot

| Backlogs | Kanban |
|---|---|
| ![Backlogs](https://raw.githubusercontent.com/kaishuu0123/rebacklogs/main/screenshots/backlogs.png) | ![Kanban](https://raw.githubusercontent.com/kaishuu0123/rebacklogs/main/screenshots/kanban.png) |

## Theming

Re:Backlogs supports preset themes. You can choose a color scheme from the application settings.
When running with `DEMO_MODE=true`, a theme picker is also available directly in the header.

| Clean Slate | Solar Dusk |
|---|---|
| ![Clean Slate](https://raw.githubusercontent.com/kaishuu0123/rebacklogs/main/screenshots/theme_clean_slate.png) | ![Solar Dusk](https://raw.githubusercontent.com/kaishuu0123/rebacklogs/main/screenshots/theme_solar_dusk.png) |

## Demo

Try Re:Backlogs without any setup: **https://rebacklogs.saino.me/**

> This is a demo site. Data may be reset without notice — for testing purposes only.

## About this project
### Similar Project or Software
* [backlogs/redmine_backlogs](https://github.com/backlogs/redmine_backlogs)
* [YouTrack by JetBrains](https://www.jetbrains.com/youtrack/)

### What is Backlog(s)

The basic philosophy is based on redmine_backlogs.
There are several terms related to Backlogs.

* Backlogs
    * A place to accumulate stories
    * Stories can be added freely, independent of any existing Sprint.
* Sprints
    * The basic unit for completing stories within a fixed period. Typically two weeks long.
    * Move stories from Backlogs into a Sprint to plan your work.
* Story
    * Represents a specific unit of work toward achieving a goal.
    * In software development, stories are typically written in the form of “can do” (e.g. user capabilities).
    * For example, when adding a login feature and a comment feature to a web application, you might create:
        * Users can log in to the application
        * Logged-in users can add comments
* Task
    * Create multiple items within a Story.
    * Represents the concrete steps needed to complete a Story.
    * For example, the following tasks can be considered to complete the above-mentioned story of “Login to application”.
        * Implementation
        * Code Review & Feedback
        * Testing

### “Re:” Meaning

“Re:” originally means “reply” in email. It also carries the meaning of “again” from the prefix re-.
I hope to see Backlogs-style project management become widely used once again.

## Install

### Use docker-compose.yml

```bash
git clone https://github.com/kaishuu0123/rebacklogs
cd rebacklogs

# Run this once. The app does not start without it
echo "SECRET_KEY_BASE=$(openssl rand -hex 64)" >> .env

docker compose up -d
```

`SECRET_KEY_BASE` signs logins and encrypts the secrets entered in the application settings. Keep the `.env` file with your backups, and do not change the value. You can also write it in `docker-compose.override.yml` (`- SECRET_KEY_BASE=...` under `services.app.environment`), or directly in `docker-compose.yml`; take care not to publish that file.

Once started, open http://localhost:3000 in your browser.

### nginx reverse proxy (WebSocket support)

When placing nginx in front of Re:Backlogs, add a dedicated `/cable` location to enable WebSocket upgrades for real-time notifications:

```nginx
server {
    # ... your SSL settings ...

    location /cable {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

Without this, ActionCable will fail to upgrade the connection and real-time sync will not work.

## API and MCP

Scripts and AI tools can use Re:Backlogs with a **personal access token**. Create one from the user menu → *Access tokens*. A token never goes beyond your own permissions, and you choose its abilities, projects and expiry.

### REST API

```bash
curl -H "Authorization: Bearer <token>" https://rebacklogs.example.com/api/v1/projects
```

| Method and path | What it does | Ability |
|---|---|---|
| `GET /api/v1/projects` | List projects | `projects:read` |
| `GET /api/v1/projects/:prefix` | Statuses, categories, members, open sprints | `projects:read` |
| `GET /api/v1/projects/:prefix/sprints` | Sprints, newest first (`?closed=false` for open ones, `?closed=true` for closed ones) | `projects:read` |
| `GET /api/v1/sprints/:id` | Stories and progress of a sprint | `projects:read` `tickets:read` |
| `GET /api/v1/projects/:prefix/velocity` | Finished points of each closed sprint, and the average of the last 5 | `projects:read` `tickets:read` |
| `GET /api/v1/tickets` | Search tickets | `tickets:read` |
| `GET /api/v1/tickets/:number` | Description, comments, tasks | `tickets:read` |
| `GET /api/v1/tickets/:number/history` | Who changed what | `tickets:read` |
| `POST /api/v1/tickets` | Create a story (with tasks) or a task | `tickets:write` |
| `PATCH /api/v1/tickets/:number` | Change, move to a sprint, reorder | `tickets:write` |
| `POST /api/v1/tickets/:number/comments` | Comment | `comments:write` |

- Search results are newest first
- Search parameters: `project` `type` `state` (`all` by default, `open`, `done`) `status` `category` `assignee` (`me`, `none`, a username) `sprint` (`backlog` for none) `tag` `q` `page`
- Send `generation_number` (returned when you read a ticket) with a `PATCH`. If someone else changed the ticket since, the API saves nothing and returns `409` with the changes
- Errors say what to do next, such as the values you can choose from

### MCP

```bash
claude mcp add --transport http rebacklogs https://rebacklogs.example.com/mcp \
  --header "Authorization: Bearer <token>"
```

Reading tools: `list_projects` `get_project` `search_tickets` `get_ticket` `get_sprint` `get_ticket_history` `get_velocity`. Writing tools: `create_ticket` `update_ticket` `add_comment`. There are no tools to delete, to change tickets in bulk, to close sprints, or to manage users and settings.

Custom fields are read and written as `custom_fields`, `{"name": "value"}` (`null` clears one). Search tickets by them with `?custom_fields[name]=value`.

### Behind Basic authentication

If a proxy in front of Re:Backlogs asks for Basic authentication, the `Authorization` header is taken by it. Send the token in `X-Rebacklogs-Token` instead:

```bash
claude mcp add --transport http rebacklogs https://rebacklogs.example.com/mcp \
  --header "Authorization: Basic $(printf '%s' 'user:password' | base64)" \
  --header "X-Rebacklogs-Token: <token>"

curl -u user:password -H "X-Rebacklogs-Token: <token>" https://rebacklogs.example.com/api/v1/projects
```

## Attachments

Files are kept on the server’s disk by default. Administrators can switch to S3 (or compatible storage) or Google Cloud Storage under “File storage” in the application settings.

Deleting a file can occasionally be missed, for example when the server restarts. To delete files that are no longer attached to anything and are older than 2 days, run:

```bash
docker compose exec app bundle exec rails attachments:purge_unattached
```

## Upgrading

### From 5.0.0 to 5.0.1

The new `docker-compose.yml` reads `SECRET_KEY_BASE` from a `.env` file. If you wrote the value in `docker-compose.yml` yourself, move **the same value** to `.env` (`SECRET_KEY_BASE=...`) when you take the new file. A new value logs everyone out and makes the saved secrets unreadable.

### From 4.x to 5.0

1. **Back up the database.** 5.0 changes the database schema. To go back to 4.x, restore the backup.
   ```sh
   docker compose exec db pg_dump -U postgres rebacklogs > backup.sql
   ```
2. **Add a volume for uploaded files** if your `docker-compose.yml` does not have it. Without it, attachments and icons are lost when the container is recreated.
   ```yaml
   services:
     app:
       volumes:
         - app-storage:/opt/rebacklogs/storage

   volumes:
     app-storage:
   ```
3. Pull the new image and start it. The database is migrated on start.
   ```sh
   docker compose pull && docker compose up -d
   ```

What changes for your users:

- Groups and projects now have roles. So that nobody loses access on upgrade, **every existing group member becomes a group admin, and every group on a project becomes a project admin.** These roles apply only to that group or project; no one new becomes a system administrator. Lower the roles where needed.
- Public projects are read-only for people who are not members. They can no longer comment.
- Groups are visible only to their members, and a personal group cannot be edited.

Keep `SECRET_KEY_BASE` unchanged. Secrets entered in the application settings (external login, file storage) are encrypted with a key derived from it.

### PostgreSQL major version upgrade

When the `postgres` image version in `docker-compose.yml` jumps to a new
**major** version (e.g. 16 → 18), the existing data volume is **not**
compatible and must be migrated manually before restarting.

**Steps (production / docker-compose):**

```sh
# 1. Dump the database from the running container
docker compose exec db pg_dump -U postgres rebacklogs > backup.sql

# 2. Stop the app, then remove the old DB container and volume
docker compose stop app
docker compose stop db && docker compose rm -f db
docker volume rm rebacklogs_postgres-data   # adjust name if needed

# 3. Start the new DB container and restore
docker compose up -d db
# wait a few seconds for postgres to be ready
docker compose exec -T db psql -U postgres -d rebacklogs < backup.sql

# 4. Restart the app
docker compose up -d app
```

Keep `backup.sql` somewhere safe until you have verified the upgraded
instance is working correctly.

> **Note:** If you accidentally started the new PostgreSQL version without
> migrating, don't panic — PostgreSQL refuses to start with an incompatible
> data directory and leaves it untouched. Simply revert `docker-compose.yml`
> to the previous version and your data will be accessible again. Then follow
> the steps above.

## Development instructions

See [docs/bin.md](docs/bin.md) for a list of project-specific scripts in `bin/`.

The recommended setup is **[VSCode](https://code.visualstudio.com/) + [devcontainer](https://code.visualstudio.com/docs/devcontainers/tutorial)**.

### Setup

After the devcontainer is up:

```bash
bundle install
yarn install

bundle exec rails db:create db:migrate
```

### Run Re:Backlogs

```bash
# terminal 1: Vite dev server (React pages)
bin/vite dev

# terminal 2: Rails server
bin/rails s
```

Open http://localhost:3000 in your browser.

## Development motivation
There are several.

* Of course I want to create easy-to-use Backlogs
* Aim to provide comprehensive OSS including document sites
* I want to make my portfolio
    * To reflect the know-how accumulated so far in Re:Backlogs
* Build a not-SPA service using vite_rails + turbo-mount + React
    * Use an existing session mechanism that does not use JWT, and prepare an environment for developing modern front ends.

## Contribute

Issues and PRs are welcome in either English or Japanese.
(Note: Japanese may lead to smoother communication.)

If you want to add a large feature, please open an issue first to discuss it.
Large PRs submitted without prior discussion may be rejected at the concept stage.

## License

This software is based on the MIT License with an additional restriction:
you may not use this software to provide commercial services to third parties
(e.g. SaaS, hosted services) where the primary value derives from this software.

Personal use and internal business use are explicitly permitted.

See [LICENSE](./LICENSE) for details.
