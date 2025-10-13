# バックエンド連携設定

## 概要
フロントエンドがAWS API Gatewayと連携するための設定が完了しました。

## 設定内容

### 1. 環境変数設定
`.env`ファイルに実際のAPI Gateway URLを設定:
```
REACT_APP_API_URL=https://eztek846tc.execute-api.ap-northeast-1.amazonaws.com/dev
```

### 2. APIクライアント修正
- `src/api/incidents.ts`: バックエンドのレスポンス構造に対応
- モックモードと本番モードの自動切り替え（環境変数で制御）

### 3. ページコンポーネント修正
以下のページでバックエンドAPIのレスポンス構造に対応:
- `IncidentListPage.tsx`: 一覧取得
- `IncidentDetailPage.tsx`: 詳細取得
- `IncidentEditPage.tsx`: 更新・削除
- `IncidentCreatePage.tsx`: 新規作成

## 動作確認

### 開発サーバー起動
```bash
cd frontend
npm start
```

### モックモードとの切り替え
- `.env`ファイルが存在する場合: 実際のバックエンドAPIを使用
- `.env`ファイルを削除または`REACT_APP_API_URL`を空にする: モックデータを使用

## API エンドポイント

| メソッド | パス | 説明 |
|---------|------|------|
| GET | /incidents | インシデント一覧取得 |
| GET | /incidents/{id} | インシデント詳細取得 |
| POST | /incidents | インシデント新規作成 |
| PUT | /incidents/{id} | インシデント更新 |
| DELETE | /incidents/{id} | インシデント削除 |

## レスポンス形式

### 成功時
```json
{
  "statusCode": 200,
  "data": {
    // データ本体
  }
}
```

### エラー時
```json
{
  "statusCode": 400,
  "error": {
    "code": "ERROR_CODE",
    "message": "エラーメッセージ"
  }
}
```
