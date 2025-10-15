# フロントエンド画像機能 詳細設計

## 1. コンポーネント設計

### 1.1 ImageUploader コンポーネント

**ファイル**: `src/components/common/ImageUploader.tsx`

**Props**:
```typescript
interface ImageUploaderProps {
  images: string[];
  onImagesChange: (images: string[]) => void;
  maxImages?: number;
  maxSizeInMB?: number;
}
```

**機能**:
- ファイル選択（複数可）
- ドラッグ&ドロップ対応
- プレビュー表示
- 削除機能
- バリデーション（形式・サイズ・枚数）
- アップロード進捗表示

**実装例**:
```tsx
const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onImagesChange,
  maxImages = 5,
  maxSizeInMB = 5
}) => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFileSelect = async (files: FileList) => {
    // バリデーション
    if (images.length + files.length > maxImages) {
      alert(`画像は最大${maxImages}枚まで添付できます`);
      return;
    }

    for (const file of Array.from(files)) {
      if (!validateFile(file)) continue;
      await uploadImage(file);
    }
  };

  const validateFile = (file: File) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      alert('JPEG、PNG、GIFのみアップロード可能です');
      return false;
    }

    const maxSize = maxSizeInMB * 1024 * 1024;
    if (file.size > maxSize) {
      alert(`ファイルサイズは${maxSizeInMB}MB以下にしてください`);
      return false;
    }

    return true;
  };

  const uploadImage = async (file: File) => {
    setUploading(true);
    try {
      // 署名付きURL取得
      const { upload_url, image_url } = await getUploadUrl(
        file.name,
        file.type
      );

      // S3にアップロード
      await uploadToS3(upload_url, file, (progress) => {
        setProgress(progress);
      });

      // 画像URL追加
      onImagesChange([...images, image_url]);
    } catch (error) {
      alert('アップロードに失敗しました');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div>
      <input
        type="file"
        accept="image/jpeg,image/png,image/gif"
        multiple
        onChange={(e) => e.target.files && handleFileSelect(e.target.files)}
      />
      {uploading && <ProgressBar progress={progress} />}
      <ImagePreviewList images={images} onRemove={handleRemove} />
    </div>
  );
};
```

### 1.2 ImagePreview コンポーネント

**ファイル**: `src/components/common/ImagePreview.tsx`

**Props**:
```typescript
interface ImagePreviewProps {
  imageUrl: string;
  onRemove?: () => void;
  size?: 'small' | 'medium' | 'large';
}
```

**実装例**:
```tsx
const ImagePreview: React.FC<ImagePreviewProps> = ({
  imageUrl,
  onRemove,
  size = 'medium'
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <div className={`relative ${sizeClasses[size]}`}>
        <img
          src={imageUrl}
          alt="preview"
          className="w-full h-full object-cover cursor-pointer"
          onClick={() => setIsModalOpen(true)}
          loading="lazy"
        />
        {onRemove && (
          <button
            onClick={onRemove}
            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1"
          >
            ×
          </button>
        )}
      </div>
      {isModalOpen && (
        <ImageModal imageUrl={imageUrl} onClose={() => setIsModalOpen(false)} />
      )}
    </>
  );
};
```

### 1.3 ImageModal コンポーネント

**ファイル**: `src/components/common/ImageModal.tsx`

**機能**:
- 画像拡大表示
- ズーム機能
- 閉じるボタン

---

## 2. API連携設計

### 2.1 画像アップロードAPI

**ファイル**: `src/api/images.ts`

```typescript
export const getUploadUrl = async (
  fileName: string,
  contentType: string
): Promise<{ upload_url: string; image_url: string; expires_in: number }> => {
  const response = await apiClient.post('/incidents/upload-url', {
    file_name: fileName,
    content_type: contentType
  });
  return response.data.data;
};

export const uploadToS3 = async (
  uploadUrl: string,
  file: File,
  onProgress?: (progress: number) => void
): Promise<void> => {
  await axios.put(uploadUrl, file, {
    headers: {
      'Content-Type': file.type
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const progress = Math.round(
          (progressEvent.loaded * 100) / progressEvent.total
        );
        onProgress(progress);
      }
    }
  });
};
```

### 2.2 インシデントAPI更新

**ファイル**: `src/api/incidents.ts`

```typescript
export interface IncidentFormData {
  title: string;
  assignee: string;
  due_date: string;
  content: string;
  status?: string;
  completed_date?: string;
  image_urls?: string[];  // 追加
}

export const createIncident = (data: IncidentFormData) => {
  return apiClient.post('/incidents', data);
};

export const updateIncident = (id: string, data: IncidentFormData) => {
  return apiClient.put(`/incidents/${id}`, data);
};
```

---

## 3. 型定義更新

**ファイル**: `src/types/incident.ts`

```typescript
export interface Incident {
  incident_id: string;
  title: string;
  assignee: string;
  due_date: string;
  content: string;
  status: 'open' | 'closed';
  completed_date?: string;
  image_urls: string[];  // 追加
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface IncidentFormData {
  title: string;
  assignee: string;
  due_date: string;
  content: string;
  status?: 'open' | 'closed';
  completed_date?: string;
  image_urls?: string[];  // 追加
}
```

---

## 4. ページコンポーネント更新

### 4.1 IncidentCreatePage 更新

```tsx
const IncidentCreatePage = () => {
  const [formData, setFormData] = useState<IncidentFormData>({
    title: '',
    assignee: '',
    due_date: '',
    content: '',
    image_urls: []  // 追加
  });

  const handleImagesChange = (images: string[]) => {
    setFormData({ ...formData, image_urls: images });
  };

  return (
    <div>
      <h1>インシデント登録</h1>
      <IncidentForm
        formData={formData}
        onChange={handleChange}
        onSubmit={handleSubmit}
      />
      <ImageUploader
        images={formData.image_urls || []}
        onImagesChange={handleImagesChange}
      />
    </div>
  );
};
```

### 4.2 IncidentEditPage 更新

```tsx
const IncidentEditPage = () => {
  const { id } = useParams();
  const [formData, setFormData] = useState<IncidentFormData>({
    title: '',
    assignee: '',
    due_date: '',
    content: '',
    status: 'open',
    image_urls: []  // 追加
  });

  useEffect(() => {
    fetchIncident();
  }, [id]);

  const fetchIncident = async () => {
    const response = await getIncident(id!);
    const incident = response.data.data || response.data;
    setFormData({
      title: incident.title,
      assignee: incident.assignee,
      due_date: incident.due_date,
      content: incident.content,
      status: incident.status,
      completed_date: incident.completed_date || '',
      image_urls: incident.image_urls || []  // 追加
    });
  };

  return (
    <div>
      <h1>インシデント編集</h1>
      <IncidentForm
        formData={formData}
        onChange={handleChange}
        onSubmit={handleSubmit}
      />
      <ImageUploader
        images={formData.image_urls || []}
        onImagesChange={handleImagesChange}
      />
    </div>
  );
};
```

### 4.3 IncidentDetailPage 更新

```tsx
const IncidentDetailPage = () => {
  const { id } = useParams();
  const [incident, setIncident] = useState<Incident | null>(null);

  return (
    <div>
      <h1>インシデント詳細</h1>
      <IncidentDetail incident={incident} />
      
      {incident?.image_urls && incident.image_urls.length > 0 && (
        <div className="mt-6">
          <h2 className="text-xl font-bold mb-3">添付画像</h2>
          <div className="grid grid-cols-3 gap-4">
            {incident.image_urls.map((url, index) => (
              <ImagePreview key={index} imageUrl={url} size="medium" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
```

---

## 5. バリデーション設計

### 5.1 クライアント側バリデーション

```typescript
export const validateImageFile = (file: File): string | null => {
  // ファイル形式チェック
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif'];
  if (!allowedTypes.includes(file.type)) {
    return 'JPEG、PNG、GIFのみアップロード可能です';
  }

  // ファイルサイズチェック（5MB）
  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    return 'ファイルサイズは5MB以下にしてください';
  }

  return null;
};

export const validateImageUrls = (urls: string[]): string | null => {
  // 最大枚数チェック
  if (urls.length > 5) {
    return '画像は最大5枚まで添付できます';
  }

  return null;
};
```

---

## 6. エラーハンドリング

### 6.1 エラーメッセージ表示

```tsx
const [uploadError, setUploadError] = useState<string | null>(null);

const handleUploadError = (error: any) => {
  if (error.response?.data?.error?.code === 'INVALID_FILE_TYPE') {
    setUploadError('サポートされていないファイル形式です');
  } else if (error.response?.data?.error?.code === 'FILE_TOO_LARGE') {
    setUploadError('ファイルサイズが大きすぎます');
  } else {
    setUploadError('アップロードに失敗しました');
  }
};

return (
  <div>
    {uploadError && (
      <div className="bg-red-100 text-red-700 p-3 rounded mb-4">
        {uploadError}
      </div>
    )}
    <ImageUploader ... />
  </div>
);
```

---

## 7. UI/UX設計

### 7.1 アップロード中の表示

```tsx
const ProgressBar: React.FC<{ progress: number }> = ({ progress }) => (
  <div className="w-full bg-gray-200 rounded-full h-2.5 mb-4">
    <div
      className="bg-blue-600 h-2.5 rounded-full transition-all"
      style={{ width: `${progress}%` }}
    />
    <p className="text-sm text-gray-600 mt-1">{progress}% アップロード中...</p>
  </div>
);
```

### 7.2 ドラッグ&ドロップエリア

```tsx
const [isDragging, setIsDragging] = useState(false);

const handleDragOver = (e: React.DragEvent) => {
  e.preventDefault();
  setIsDragging(true);
};

const handleDrop = (e: React.DragEvent) => {
  e.preventDefault();
  setIsDragging(false);
  if (e.dataTransfer.files) {
    handleFileSelect(e.dataTransfer.files);
  }
};

return (
  <div
    onDragOver={handleDragOver}
    onDragLeave={() => setIsDragging(false)}
    onDrop={handleDrop}
    className={`border-2 border-dashed p-8 text-center ${
      isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
    }`}
  >
    <p>ここに画像をドラッグ&ドロップ</p>
    <p className="text-sm text-gray-500">または</p>
    <button>ファイルを選択</button>
  </div>
);
```

### 7.3 画像プレビューグリッド

```tsx
<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
  {images.map((url, index) => (
    <ImagePreview
      key={index}
      imageUrl={url}
      onRemove={() => handleRemove(index)}
      size="small"
    />
  ))}
</div>
```

---

## 8. パフォーマンス最適化

### 8.1 遅延読み込み

```tsx
<img
  src={imageUrl}
  loading="lazy"
  alt="incident image"
/>
```

### 8.2 画像圧縮（オプション）

```typescript
import imageCompression from 'browser-image-compression';

const compressImage = async (file: File): Promise<File> => {
  const options = {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: true
  };
  return await imageCompression(file, options);
};
```

---

## 9. テスト設計

### 9.1 単体テスト

```typescript
describe('ImageUploader', () => {
  it('ファイル形式バリデーション', () => {
    const file = new File([''], 'test.pdf', { type: 'application/pdf' });
    const error = validateImageFile(file);
    expect(error).toBe('JPEG、PNG、GIFのみアップロード可能です');
  });

  it('ファイルサイズバリデーション', () => {
    const largeFile = new File(['x'.repeat(6 * 1024 * 1024)], 'test.jpg', {
      type: 'image/jpeg'
    });
    const error = validateImageFile(largeFile);
    expect(error).toBe('ファイルサイズは5MB以下にしてください');
  });
});
```

---

## 10. アクセシビリティ

### 10.1 代替テキスト

```tsx
<img
  src={imageUrl}
  alt={`インシデント画像 ${index + 1}`}
  loading="lazy"
/>
```

### 10.2 キーボード操作

```tsx
<button
  onClick={handleRemove}
  onKeyDown={(e) => e.key === 'Enter' && handleRemove()}
  aria-label="画像を削除"
>
  削除
</button>
```
