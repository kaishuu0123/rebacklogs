<p align="center">
  <img width="128" height="128" src="public/icon.png" alt="Re:Backlogs">
</p>

# Re:Backlogs

Re:Backlogs は、Open Source なプロジェクト管理ツールです。
シンプルで使いやすい Backlogs を目指しています。

[English:README.ja.md](https://github.com/kaishuu0123/rebacklogs/blob/main/README.md)

## スクリーンショット

| Backlogs | Kanban |
|---|---|
| ![Backlogs](https://raw.githubusercontent.com/kaishuu0123/rebacklogs/main/screenshots/backlogs.png) | ![Kanban](https://raw.githubusercontent.com/kaishuu0123/rebacklogs/main/screenshots/kanban.png) |

## テーマ

Re:Backlogs はプリセットテーマに対応しています。Application Settings からテーマを選択できます。
`DEMO_MODE=true` で起動している場合は、ヘッダーのテーマピッカーからも切り替えられます。

| Clean Slate | Solar Dusk |
|---|---|
| ![Clean Slate](https://raw.githubusercontent.com/kaishuu0123/rebacklogs/main/screenshots/theme_clean_slate.png) | ![Solar Dusk](https://raw.githubusercontent.com/kaishuu0123/rebacklogs/main/screenshots/theme_solar_dusk.png) |

## デモ

セットアップ不要ですぐ試せます: **https://rebacklogs.saino.me/**

> デモサイトのため、予告なくデータがリセットされることがあります。お試し用としてご利用ください。

## このプロジェクトについて
### 似たようなプロジェクトやソフトウェア
* [backlogs/redmine_backlogs](https://github.com/backlogs/redmine_backlogs)
* [YouTrack by JetBrains](https://www.jetbrains.com/youtrack/)

### Backlogs とは

基本的なフローは redmine_backlogs をベースにしています。
Backlogs にはいくつかの用語があります。

* Backlogs
    * ストーリーを溜めて置く場所です
    * 既存のスプリントに縛られず、ストーリーを追加していきます。
* スプリント
    * 定められた期間内にストーリーを消化する基本単位です。大体は 2週間で区切られます。
    * Backlogs からストーリーをスプリントに追加して、計画を立てます
* ストーリー
    * 何かを成し遂げるための具体的な粒度を表します
    * ソフトウェア開発に利用するときには「〜できる」という形式で書くのが基本です
    * 例えば、Web アプリケーションにログイン機能を追加し、コメントを追加できる機能を実装する場合、下記のようなストーリーを作成します
        * アプリケーションにログインできる
        * ログインしたユーザでコメントが追加できる
* タスク
    * 1 ストーリー内に複数作成します。
    * ここではストーリーを完了するための具体的なタスクを表します
    * 例えば、上記の「アプリケーションにログインできる」というストーリーを完遂するには以下のようなタスクが考えられます
        * 実装
        * コードレビュー & フィードバック
        * 動作確認

### Re: に込めた意味

Re: の本来の意味は Email における「返信」を意味しますが、
接頭辞の re- の意味でもある again という意味も含んでいます。
もう一度 Backlogs を用いたプロジェクト管理が普及するように願いを込めています。

## インストール

### docker-compose.yml を使う例

```bash
git clone https://github.com/kaishuu0123/rebacklogs
cd rebacklogs

# 最初に 1 回だけ実行します。これがないと起動しません
echo "SECRET_KEY_BASE=$(openssl rand -hex 64)" >> .env

docker compose up -d
```

`SECRET_KEY_BASE` は、ログインの署名と、アプリケーション設定に入力した秘密の値の暗号化に使います。`.env` はバックアップと一緒に保管し、値は変えないでください。`docker-compose.override.yml`（`services.app.environment` に `- SECRET_KEY_BASE=値`）や、`docker-compose.yml` に直接書いてもかまいません。その場合は、ファイルを公開しないように注意してください。

起動後、ブラウザで http://localhost:3000 を開いてください。

### nginx リバースプロキシ（WebSocket 対応）

nginx をリバースプロキシとして使う場合、リアルタイム同期機能（ActionCable）が動作するよう `/cable` 専用のロケーションを追加してください。

```nginx
server {
    # ... SSL 設定など ...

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

この設定がないと WebSocket への接続アップグレードが失敗し、リアルタイム同期が動作しません。

## API と MCP

スクリプトや AI ツールから、**アクセストークン**で Re:Backlogs を使えます。トークンは、ユーザーメニューの「アクセストークン」で作ります。できることは自分の権限を超えません。アビリティ、使えるプロジェクト、期限を選べます。

### REST API

```bash
curl -H "Authorization: Bearer <トークン>" https://rebacklogs.example.com/api/v1/projects
```

| メソッドとパス | すること | アビリティ |
|---|---|---|
| `GET /api/v1/projects` | プロジェクトの一覧 | `projects:read` |
| `GET /api/v1/projects/:prefix` | ステータス、カテゴリ、メンバー、進行中のスプリント | `projects:read` |
| `GET /api/v1/projects/:prefix/sprints` | スプリントの一覧、新しい順（`?closed=false` で進行中、`?closed=true` でクローズしたものだけ） | `projects:read` |
| `GET /api/v1/sprints/:id` | スプリントのストーリーと進み具合 | `projects:read` `tickets:read` |
| `GET /api/v1/projects/:prefix/velocity` | クローズしたスプリントの完了ポイントと、直近 5 本の平均 | `projects:read` `tickets:read` |
| `GET /api/v1/tickets` | チケットを探す | `tickets:read` |
| `GET /api/v1/tickets/:number` | 説明、コメント、タスク | `tickets:read` |
| `GET /api/v1/tickets/:number/history` | 変更履歴 | `tickets:read` |
| `POST /api/v1/tickets` | ストーリー（タスクも一緒に）またはタスクを作る | `tickets:write` |
| `PATCH /api/v1/tickets/:number` | 変更する、スプリントに移動する、並べ替える | `tickets:write` |
| `POST /api/v1/tickets/:number/comments` | コメントする | `comments:write` |

- 検索結果は新しい順です
- 探すときの条件: `project` `type` `state`（指定がなければ `all`。ほかに `open` `done`） `status` `category` `assignee`（`me`、`none`、ユーザー名） `sprint`（どれにも入っていないものは `backlog`） `tag` `q` `page`
- `PATCH` には、チケットを読んだときの `generation_number` を付けてください。そのあとに別の人が変更していた場合は、保存せず、変更された内容と一緒に `409` を返します
- エラーには、次に何をすればよいか（選択肢など）が入ります

### MCP

```bash
claude mcp add --transport http rebacklogs https://rebacklogs.example.com/mcp \
  --header "Authorization: Bearer <トークン>"
```

読み取りのツールは `list_projects` `get_project` `search_tickets` `get_ticket` `get_sprint` `get_ticket_history` `get_velocity`、書き込みのツールは `create_ticket` `update_ticket` `add_comment` です。消す、まとめて変更する、スプリントをクローズする、ユーザーや設定を管理するツールはありません。

カスタムフィールドは、`custom_fields` に `{"名前": "値"}` の形で読み書きします（`null` で消します）。チケットの検索では `?custom_fields[名前]=値` で絞れます。

### Basic 認証の裏で使う

前段のプロキシで Basic 認証をかけていると、`Authorization` ヘッダーはそちらで使われます。トークンは `X-Rebacklogs-Token` で送ってください。

```bash
claude mcp add --transport http rebacklogs https://rebacklogs.example.com/mcp \
  --header "Authorization: Basic $(printf '%s' 'ユーザー:パスワード' | base64)" \
  --header "X-Rebacklogs-Token: <トークン>"

curl -u ユーザー:パスワード -H "X-Rebacklogs-Token: <トークン>" https://rebacklogs.example.com/api/v1/projects
```

## 添付ファイル

ファイルは、はじめはサーバーのディスクに置きます。管理者は、アプリケーション設定の「ファイルの保存先」で S3（互換ストレージを含む）か Google Cloud Storage に切り替えられます。

サーバーの再起動などで、ファイルが消し残ることがあります。どこにも付いていない、2 日以上前のファイルは、次のコマンドで消せます。

```bash
docker compose exec app bundle exec rails attachments:purge_unattached
```

## アップグレード

### 5.0.0 から 5.0.1 へ

新しい `docker-compose.yml` は、`SECRET_KEY_BASE` を `.env` ファイルから読みます。`docker-compose.yml` に値を直接書いていた場合は、新しいファイルに入れ替えるときに、**同じ値**を `.env` に移してください（`SECRET_KEY_BASE=...`）。値を変えると、全員がログアウトされ、保存した秘密の値が読めなくなります。

### 4.x から 5.0 へ

1. **データベースのバックアップを取ります。** 5.0 はデータベースの構造が変わります。4.x に戻すときは、バックアップから復元してください。
   ```sh
   docker compose exec db pg_dump -U postgres rebacklogs > backup.sql
   ```
2. `docker-compose.yml` に、**アップロードしたファイルのボリュームがなければ追加します。** ないと、コンテナを作り直したときに、添付ファイルとアイコンが消えます。
   ```yaml
   services:
     app:
       volumes:
         - app-storage:/opt/rebacklogs/storage

   volumes:
     app-storage:
   ```
3. 新しいイメージを取得して起動します。データベースは起動時に移行されます。
   ```sh
   docker compose pull && docker compose up -d
   ```

利用者から見て変わること:

- グループとプロジェクトに役割が付きます。上げた直後に権限が減らないように、**いまのグループのメンバーは全員グループの管理者に、プロジェクトに付いているグループはすべてプロジェクトの管理者になります。** この役割が効くのは、そのグループとプロジェクトの中だけです。システム管理者は増えません。必要に応じて役割を下げてください。
- 公開プロジェクトは、メンバー以外は読むだけになります。コメントはできなくなります。
- グループは、メンバーだけに表示されます。個人グループは編集できません。

`SECRET_KEY_BASE` は変えないでください。アプリケーション設定に入力した秘密の値（外部ログイン、ファイルの保存先）は、この値から作った鍵で暗号化しています。

### PostgreSQL メジャーバージョンアップ

`docker-compose.yml` の `postgres` イメージが**メジャーバージョン**をまたいで更新された場合（例: 16 → 18）、既存のデータボリュームには互換性がないため、再起動前に手動でデータ移行が必要です。

**手順（本番環境 / docker-compose）:**

```sh
# 1. 起動中のコンテナからデータベースをダンプ
docker compose exec db pg_dump -U postgres rebacklogs > backup.sql

# 2. アプリを停止し、古い DB コンテナとボリュームを削除
docker compose stop app
docker compose stop db && docker compose rm -f db
docker volume rm rebacklogs_postgres-data   # volume 名は環境に合わせて確認

# 3. 新しい DB コンテナを起動してリストア
docker compose up -d db
# 数秒待って postgres が起動してから
docker compose exec -T db psql -U postgres -d rebacklogs < backup.sql

# 4. アプリを再起動
docker compose up -d app
```

アップグレード後の動作確認が取れるまで `backup.sql` は安全な場所に保管しておいてください。

> **誤って新しいバージョンを起動してしまった場合:** PostgreSQL はバージョン不一致のデータディレクトリを検出すると起動を拒否し、データには一切手を加えません。`docker-compose.yml` を元のバージョンに戻せばデータにアクセスできる状態に戻ります。その後、上記の手順でマイグレーションを実施してください。

## 開発環境構築手順

`bin/` 配下のプロジェクト独自スクリプトの説明は [docs/bin.md](docs/bin.md) を参照してください。

**[VSCode](https://code.visualstudio.com/) + [devcontainer](https://code.visualstudio.com/docs/devcontainers/tutorial)** での開発を推奨します。

### セットアップ

devcontainer が起動したら：

```bash
bundle install
yarn install

bundle exec rails db:create db:migrate
```

### Re:Backlogs を起動する

```bash
# ターミナル 1: Vite 開発サーバー（React ページ）
bin/vite dev

# ターミナル 2: Rails サーバー
bin/rails s
```

起動後、ブラウザで http://localhost:3000 を開いてください。

## 開発モチベーション
いくつかあります。

* もちろん、使いやすい Backlogs を作りたい
* ドキュメントサイトも含めた包括的な OSS の提供を目指したい
* 自分のポートフォリオとしたい
    * 今まで蓄積したノウハウを Re:Backlogs に反映したい
* vite_rails + turbo-mount + React を利用した not SPA なサービスを作りたい
    * JWT を利用しない、既存の session の仕組みを使って、今風なフロントエンドを開発できる環境を整えること

## Contribute (Issue 起票について)

英語でも日本語でも受け付けます。
(英語だと意思疎通がうまく行かない可能性もあります)

大幅な機能追加などをしたい場合には、まず Issue を立ててから相談してもらえるとスムーズです。
いきなり大きな PR を投げられても、コンセプト段階で却下する可能性もあります。

## ライセンス

MIT ライセンスをベースに、追加制限があります：
第三者に対してこのソフトウェアの機能を主たる価値とする商業的なサービス（SaaS・ホスティングサービス等）を提供することは禁止しています。

個人利用および組織内の業務利用は明示的に許可しています。

詳細は [LICENSE](./LICENSE) を参照してください。
