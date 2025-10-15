# 画像添付機能 実装完了

## 実装内容

### 1. 新規ファイル

#### `src/api/images.ts`
- `getUploadUrl()`: 署名付きURL取得
- `uploadToS3()`: S3への直接アップロード

#### `src/components/common/ImageUploader.tsx`
- 画像選択・アップロード
- プログレスバー表示
- バリデーション（形式・サイズ・枚数）
- プレビュー表示
- 削除機能

### 2. 更新ファイル

#### `src/pages/IncidentCreatePage.tsx`
- ImageUploaderコンポーネント追加
- image_urlsフィールド対応

#### `src/pages/IncidentEditPage.tsx`
- ImageUploaderコンポーネント追加
- 既存画像の読み込み・編集対応

#### `src/pages/IncidentDetailPage.tsx`
- 画像ギャラリー表示
- クリックで拡大表示（新しいタブ）

#### `src/types/incident.ts`
- Incidentインターフェースにimage_urls追加
- IncidentFormDataインターフェースにimage_urls追加

## 機能仕様

### バリデーション
- **ファイル形式**: JPEG, PNG, GIF
- **ファイルサイズ**: 最大5MB
- **添付枚数**: 最大5枚

### アップロードフロー
1. ファイル選択
2. クライアント側バリデーション
3. 署名付きURL取得（POST /incidents/upload-url）
4. S3へ直接アップロード（PUT）
5. 画像URLを保持
6. インシデント登録/更新時にimage_urlsを送信

### UI/UX
- ドラッグ&ドロップ非対応（シンプル実装）
- アップロード進捗表示
- サムネイルプレビュー
- ホバー時に削除ボタン表示
- 遅延読み込み（lazy loading）

## 使用方法

### 開発サーバー起動
```bash
cd frontend
npm start
```

### 画像アップロードテスト
1. インシデント登録画面を開く
2. 「ファイルを選択」ボタンをクリック
3. 画像ファイルを選択（複数選択可）
4. アップロード完了後、プレビューが表示される
5. インシデントを登録
6. 詳細画面で画像が表示されることを確認

## 技術詳細

### S3署名付きURL
- 有効期限: 5分
- アクション: PutObject
- Content-Type固定

### エラーハンドリング
- ファイル形式エラー
- ファイルサイズエラー
- 添付枚数超過エラー
- アップロード失敗エラー

### セキュリティ
- S3バケットはプライベート
- 署名付きURLで一時的なアップロード権限のみ付与
- Content-Type検証
- ファイルサイズ制限

## 今後の拡張

### Phase 2（オプション）
- ドラッグ&ドロップ対応
- 画像圧縮（クライアント側）
- 画像編集機能（トリミング、回転）
- モーダルでの拡大表示
- サムネイル自動生成（サーバー側）

### Phase 3（将来）
- 動画ファイル対応
- PDFファイル対応
- 画像OCR（テキスト抽出）
- 画像検索機能
