import axios from 'axios';
import { apiClient } from './client';

export interface UploadUrlResponse {
  upload_url: string;
  s3_key: string;
  expires_in: number;
}

export const getUploadUrl = async (
  fileName: string,
  contentType: string
): Promise<UploadUrlResponse> => {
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
