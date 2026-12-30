# bin/ スクリプト一覧

Rails 標準コマンド（`rails`, `rake`, `bundle` 等）を除いた、プロジェクト独自スクリプトの説明。

## bin/bump_version

アプリバージョンを一括更新する。ふだんは手で実行しなくてよい（下の「リリースの流れ」）。

```bash
bin/bump_version <version>
# 例: bin/bump_version 4.2.0
```

以下の2ファイルを同時に書き換える：
- `config/initializers/version.rb`
- `package.json`

## bin/next_version

次のリリースのバージョンを表示する。

```bash
bin/next_version 5.0.3         # => 5.0.4
bin/next_version 5.0.3 minor   # => 5.1.0
bin/next_version 5.0.3 major   # => 6.0.0
```

## リリースの流れ

1. PR を `main` にマージすると、workflow が `stable` の次のバージョンを `main` にコミットし、リリース PR（`main` → `stable`）を作成・更新する。
2. 既定はパッチ。マイナーやメジャーにするときは、リリース PR に `release:minor` / `release:major` のラベルを付ける。
3. リリース PR をマージすると、タグ `vX.Y.Z` が打たれ、Docker イメージが公開される。
4. GitHub のリリースページは手で作る。

## bin/generate_screenshots

README 用スクリーンショットを生成する。

```bash
bin/generate_screenshots
# APP_URL を指定する場合:
APP_URL=http://localhost:3000 bin/generate_screenshots
```

事前に `DEMO_MODE=true` でサーバーが起動している必要がある。
生成されるファイル: `screenshots/backlogs.png`, `screenshots/kanban.png`, `screenshots/theme_clean_slate.png`, `screenshots/theme_solar_dusk.png`

## bin/setup

開発環境の初期セットアップ。

```bash
bin/setup
```

## bin/dev

Rails サーバーを起動する（`bin/rails s` のショートカット）。

```bash
bin/dev
```
