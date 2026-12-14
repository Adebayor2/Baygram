export interface CloudinaryUploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  resourceType: string;
  uploadUrl: string;
}

interface CloudinaryUploadResponse {
  public_id?: unknown;
  error?: { message?: unknown };
}

export function uploadToCloudinary(
  signature: CloudinaryUploadSignature,
  file: File,
  onProgress: (progress: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", signature.apiKey);
    form.append("timestamp", String(signature.timestamp));
    form.append("folder", signature.folder);
    form.append("signature", signature.signature);

    const request = new XMLHttpRequest();
    request.open("POST", signature.uploadUrl);
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    request.addEventListener("error", () => {
      reject(
        new Error("The image could not be uploaded. Check your connection."),
      );
    });
    request.addEventListener("load", () => {
      let payload: CloudinaryUploadResponse;
      try {
        payload = JSON.parse(request.responseText) as CloudinaryUploadResponse;
      } catch {
        reject(new Error("Cloudinary returned an invalid upload response."));
        return;
      }
      if (request.status < 200 || request.status >= 300) {
        const message =
          typeof payload.error?.message === "string"
            ? payload.error.message
            : "Cloudinary rejected the image upload.";
        reject(new Error(message));
        return;
      }
      if (typeof payload.public_id !== "string" || !payload.public_id) {
        reject(new Error("Cloudinary did not return an image identifier."));
        return;
      }
      onProgress(100);
      resolve(payload.public_id);
    });
    request.send(form);
  });
}
