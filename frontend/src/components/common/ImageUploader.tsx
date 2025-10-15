import { useState } from 'react';
import { getUploadUrl, uploadToS3 } from '../../api/images';

interface ImageUploaderProps {
  images: string[];
  onImagesChange: (images: string[]) => void;
  maxImages?: number;
  maxSizeInMB?: number;
}

interface ImagePreview {
  s3_key: string;
  preview_url: string;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onImagesChange,
  maxImages = 5,
  maxSizeInMB = 5
}) => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<ImagePreview[]>([]);

  const validateFile = (file: File): string | null => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      return 'JPEG、PNG、GIFのみアップロード可能です';
    }

    const maxSize = maxSizeInMB * 1024 * 1024;
    if (file.size > maxSize) {
      return `ファイルサイズは${maxSizeInMB}MB以下にしてください`;
    }

    return null;
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    if (images.length + files.length > maxImages) {
      setError(`画像は最大${maxImages}枚まで添付できます`);
      return;
    }

    setError(null);

    for (const file of Array.from(files)) {
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
        continue;
      }

      await uploadImage(file);
    }

    e.target.value = '';
  };

  const uploadImage = async (file: File) => {
    setUploading(true);
    setProgress(0);

    try {
      const preview_url = URL.createObjectURL(file);
      const { upload_url, s3_key } = await getUploadUrl(file.name, file.type);
      await uploadToS3(upload_url, file, setProgress);
      
      const newImages = [...images, s3_key];
      onImagesChange(newImages);
      setPreviews([...previews, { s3_key, preview_url }]);
    } catch (err) {
      setError('アップロードに失敗しました');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleRemove = (index: number) => {
    const newImages = images.filter((_, i) => i !== index);
    onImagesChange(newImages);
    
    const preview = previews[index];
    if (preview?.preview_url) {
      URL.revokeObjectURL(preview.preview_url);
    }
    setPreviews(previews.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          画像添付（最大{maxImages}枚、{maxSizeInMB}MB以下）
        </label>
        <input
          type="file"
          accept="image/jpeg,image/png,image/gif"
          multiple
          onChange={handleFileSelect}
          disabled={uploading || images.length >= maxImages}
          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50"
        />
      </div>

      {error && (
        <div className="bg-red-100 text-red-700 p-3 rounded text-sm">
          {error}
        </div>
      )}

      {uploading && (
        <div className="space-y-2">
          <div className="w-full bg-gray-200 rounded-full h-2.5">
            <div
              className="bg-blue-600 h-2.5 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-sm text-gray-600">{progress}% アップロード中...</p>
        </div>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {images.map((s3_key, index) => {
            const preview = previews.find(p => p.s3_key === s3_key);
            const displayUrl = preview?.preview_url || s3_key;
            
            return (
              <div key={index} className="relative group">
                <img
                  src={displayUrl}
                  alt={`添付画像 ${index + 1}`}
                  className="w-full h-32 object-cover rounded border"
                  loading="lazy"
                />
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ImageUploader;
