# インシデント管理システム - フロントエンド

## セットアップ

```bash
# 依存パッケージのインストール
npm install

# 環境変数の設定
cp .env.example .env
# .envファイルを編集してAPI URLを設定

# 開発サーバー起動
npm start

# ビルド
npm run build
```

## 環境変数

- `REACT_APP_API_URL`: バックエンドAPIのURL

## 画面一覧

- `/incidents` - インシデント一覧
- `/incidents/new` - インシデント登録
- `/incidents/:id` - インシデント詳細
- `/incidents/:id/edit` - インシデント編集
