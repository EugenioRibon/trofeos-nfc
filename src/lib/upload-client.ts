"use client";

export interface UploadTargetDto {
  url: string;
  method: "PUT";
  headers: Record<string, string>;
}

/** Sube un archivo directamente al almacenamiento con progreso (XHR). */
export function uploadWithProgress(
  target: UploadTargetDto,
  file: File,
  onProgress: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(target.method, target.url, true);
    for (const [k, v] of Object.entries(target.headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Subida rechazada (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Error de red durante la subida"));
    xhr.onabort = () => reject(new Error("Subida cancelada"));
    xhr.send(file);
  });
}
